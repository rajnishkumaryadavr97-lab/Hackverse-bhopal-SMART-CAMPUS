import { Router } from 'express';
import { getDb, makeId, withDbLock, type OrderStatus } from '../config/store.ts';
import { requireAuth, requireRole, requireVerified, type AuthenticatedRequest } from '../middleware/auth.ts';
import { createOrderSchema } from '../validators/schemas.ts';
import { notifyUser } from '../services/emailService.ts';
import { explainCanteenRushWithAI } from '../services/geminiService.ts';
import { generateQrDataUrl } from '../services/qrService.ts';
import { emitGlobal, emitToRole } from '../sockets/index.ts';

const router = Router();

const VALID_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  Pending: ['Accepted', 'Cancelled'],
  Accepted: ['Preparing', 'Cancelled'],
  Preparing: ['Ready'],
  Ready: ['Delivered'],
  Delivered: [],
  Cancelled: [],
};

// Public/Authenticated menu + tables
router.get('/menu', requireAuth, async (_req, res) => {
  const db = getDb();
  const tablesWithQr = await Promise.all(
    db.canteenTables.map(async (t) => ({
      ...t,
      qrDataUrl: await generateQrDataUrl(t.qrCodeValue),
    }))
  );
  res.json({ menuItems: db.menuItems, tables: tablesWithQr });
});

// Canteen Rush Predictor (queue + prep time + historical hourly order distribution + Gemini explanation)
router.get('/rush-predictor', requireAuth, async (_req, res) => {
  const db = getDb();
  const activeOrders = db.foodOrders.filter((o) => ['Pending', 'Accepted', 'Preparing'].includes(o.status));
  const preparingCount = activeOrders.filter((o) => o.status === 'Preparing').length;
  const pendingCount = activeOrders.filter((o) => o.status === 'Pending' || o.status === 'Accepted').length;

  const hour = new Date().getHours();
  const isPeakHour = (hour >= 12 && hour <= 14) || (hour >= 16 && hour <= 18);
  const baseWait = isPeakHour ? 8 : 5;
  const queueDelay = pendingCount * 3 + preparingCount * 2;
  const estimatedWaitMinutes = Math.min(45, baseWait + queueDelay);

  let crowdLevel: 'Low' | 'Moderate' | 'Busy' = 'Low';
  if (activeOrders.length >= 6 || estimatedWaitMinutes >= 20) crowdLevel = 'Busy';
  else if (activeOrders.length >= 3 || estimatedWaitMinutes >= 12) crowdLevel = 'Moderate';

  // Hourly historical order distribution across the day
  const hourlyBuckets = Array.from({ length: 12 }, (_, idx) => {
    const h = 8 + idx;
    const count = db.foodOrders.filter((o) => new Date(o.createdAt).getHours() === h).length;
    return {
      hour: `${h > 12 ? h - 12 : h}${h >= 12 ? 'PM' : 'AM'}`,
      orders: count,
    };
  });

  const aiInsight = await explainCanteenRushWithAI({
    activeOrdersCount: activeOrders.length,
    preparingCount,
    estimatedWaitMinutes,
    crowdLevel,
    hourOfDay: hour,
    topMenuItems: db.menuItems.filter((m) => m.available).slice(0, 4).map((m) => m.name),
  });

  res.json({
    activeOrdersCount: activeOrders.length,
    pendingCount,
    preparingCount,
    estimatedWaitMinutes,
    crowdLevel,
    hourlyBuckets,
    explanation: aiInsight.explanation,
    recommendation: aiInsight.recommendation,
    aiPowered: aiInsight.aiPowered,
    methodologyNote: 'Computed from live kitchen order queue and historical order timestamps (no camera sensors).',
  });
});

// Place food order from a table
router.post('/orders', requireAuth, requireVerified, async (req: AuthenticatedRequest, res, next) => {
  try {
    const parsed = createOrderSchema.parse(req.body);
    const user = req.user!;

    const order = await withDbLock((db) => {
      const table = db.canteenTables.find(
        (t) => t.tableNumber.toUpperCase() === parsed.tableNumber.toUpperCase() || t.qrCodeValue === parsed.tableNumber
      );
      if (!table) {
        throw Object.assign(new Error(`Canteen table "${parsed.tableNumber}" not found.`), { statusCode: 404 });
      }

      let totalAmount = 0;
      let maxPrep = 5;
      const lineItems: Array<{ menuItemId: string; name: string; price: number; quantity: number }> = [];

      for (const reqItem of parsed.items) {
        const menu = db.menuItems.find((m) => m.id === reqItem.menuItemId);
        if (!menu || !menu.available) {
          throw Object.assign(new Error('One or more selected menu items are currently unavailable.'), { statusCode: 400 });
        }
        totalAmount += menu.price * reqItem.quantity;
        maxPrep = Math.max(maxPrep, menu.prepMinutes);
        lineItems.push({
          menuItemId: menu.id,
          name: menu.name,
          price: menu.price,
          quantity: reqItem.quantity,
        });
      }

      const activeQueue = db.foodOrders.filter((o) => ['Pending', 'Accepted', 'Preparing'].includes(o.status)).length;
      const orderCode = `ORD-${String(1000 + db.foodOrders.length + 1)}`;
      const now = new Date().toISOString();

      const newOrder = {
        id: makeId('ord'),
        orderCode,
        userId: user.id,
        customerName: user.fullName,
        tableNumber: table.tableNumber,
        seatLabel: parsed.seatLabel || '',
        items: lineItems,
        totalAmount,
        paymentMethod: parsed.paymentMethod,
        status: 'Pending' as const,
        estimatedMinutes: maxPrep + activeQueue * 2,
        notes: parsed.notes || '',
        createdAt: now,
        updatedAt: now,
      };
      db.foodOrders.unshift(newOrder);
      return newOrder;
    });

    emitToRole('worker', 'canteen:order_created', order);
    emitToRole('admin', 'canteen:order_created', order);
    emitGlobal('canteen:queue_updated', { orderId: order.id });

    res.status(201).json({ order });
  } catch (err) {
    next(err);
  }
});

// Get my orders (or all orders for staff/admin)
router.get('/orders', requireAuth, async (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const user = req.user!;
  const isStaffOrAdmin =
    user.role === 'admin' ||
    (user.role === 'worker' &&
      db.workerProfiles.some((w) => w.userId === user.id && (w.workCategory === 'canteen' || w.workCategory === 'general')));

  const orders = isStaffOrAdmin ? db.foodOrders : db.foodOrders.filter((o) => o.userId === user.id);
  res.json({ orders, isStaffView: isStaffOrAdmin });
});

// Update order status (Staff/Admin updates workflow; Student can cancel only if Pending)
router.patch('/orders/:orderId/status', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const nextStatus = String(req.body?.status || '') as OrderStatus;
    const user = req.user!;

    const updated = await withDbLock((db) => {
      const order = db.foodOrders.find((o) => o.id === req.params.orderId);
      if (!order) throw Object.assign(new Error('Order not found.'), { statusCode: 404 });

      const isStaffOrAdmin =
        user.role === 'admin' ||
        (user.role === 'worker' &&
          user.verificationStatus === 'verified' &&
          db.workerProfiles.some((w) => w.userId === user.id && (w.workCategory === 'canteen' || w.workCategory === 'general')));

      if (nextStatus === 'Cancelled' && order.userId === user.id && order.status === 'Pending') {
        // Student allowed to cancel while still Pending
      } else if (!isStaffOrAdmin) {
        throw Object.assign(new Error('Only verified canteen staff or administrators can update kitchen order status.'), {
          statusCode: 403,
        });
      }

      const allowed = VALID_TRANSITIONS[order.status] || [];
      if (!allowed.includes(nextStatus)) {
        throw Object.assign(new Error(`Cannot transition order from ${order.status} to ${nextStatus}.`), {
          statusCode: 400,
        });
      }

      order.status = nextStatus;
      order.updatedAt = new Date().toISOString();
      return order;
    });

    await notifyUser({
      userId: updated.userId,
      title: `Order ${updated.orderCode} is ${updated.status}`,
      message:
        updated.status === 'Ready'
          ? `Your canteen order for Table ${updated.tableNumber} is ready for pickup or table service.`
          : `Kitchen updated your order ${updated.orderCode} status to ${updated.status}.`,
      type: 'order',
      link: '/canteen',
    });

    emitGlobal('canteen:order_updated', updated);
    res.json({ order: updated });
  } catch (err) {
    next(err);
  }
});

// Admin: add/toggle menu items & tables
router.post('/menu', requireAuth, requireRole('admin', 'worker'), async (req, res, next) => {
  try {
    const name = String(req.body?.name || '').trim();
    const description = String(req.body?.description || '').trim();
    const category = String(req.body?.category || 'Meals').trim();
    const price = Number(req.body?.price || 0);
    const prepMinutes = Number(req.body?.prepMinutes || 10);
    const isVeg = Boolean(req.body?.isVeg ?? true);

    if (!name || price <= 0) {
      res.status(400).json({ error: 'Valid item name and positive price are required.' });
      return;
    }

    const item = await withDbLock((db) => {
      const created = {
        id: makeId('menu'),
        name,
        description: description || 'Freshly prepared campus kitchen special.',
        category,
        price,
        prepMinutes,
        imageUrl: '',
        available: true,
        isVeg,
      };
      db.menuItems.push(created);
      return created;
    });

    res.status(201).json({ item });
  } catch (err) {
    next(err);
  }
});

router.patch('/menu/:itemId', requireAuth, requireRole('admin', 'worker'), async (req, res, next) => {
  try {
    const item = await withDbLock((db) => {
      const target = db.menuItems.find((m) => m.id === req.params.itemId);
      if (!target) throw Object.assign(new Error('Menu item not found.'), { statusCode: 404 });
      if (typeof req.body?.available === 'boolean') target.available = req.body.available;
      if (typeof req.body?.price === 'number' && req.body.price > 0) target.price = req.body.price;
      return target;
    });
    res.json({ item });
  } catch (err) {
    next(err);
  }
});

export default router;
