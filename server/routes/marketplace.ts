import { Router } from 'express';
import { getDb, makeId, withDbLock } from '../config/store.ts';
import { requireAuth, requireRole, requireVerified, type AuthenticatedRequest } from '../middleware/auth.ts';
import { createListingSchema } from '../validators/schemas.ts';
import { notifyUser } from '../services/emailService.ts';

const router = Router();

router.get('/', requireAuth, (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const dept = String(req.query.department || '').trim();
  const q = String(req.query.q || '').trim().toLowerCase();

  const listings = db.marketplaceListings
    .filter((l) => l.status !== 'removed' || req.user!.role === 'admin')
    .filter((l) => (!dept || dept === 'All' ? true : l.department === dept))
    .filter((l) =>
      !q ? true : `${l.title} ${l.description} ${l.category} ${l.department}`.toLowerCase().includes(q)
    );

  res.json({ listings });
});

router.post('/', requireAuth, requireVerified, async (req: AuthenticatedRequest, res, next) => {
  try {
    const parsed = createListingSchema.parse(req.body);
    const listing = await withDbLock((db) => {
      const created = {
        id: makeId('mkt'),
        ...parsed,
        sellerId: req.user!.id,
        sellerName: req.user!.fullName,
        status: 'available' as const,
        inquiries: [],
        reportsCount: 0,
        createdAt: new Date().toISOString(),
      };
      db.marketplaceListings.unshift(created);
      return created;
    });
    res.status(201).json({ listing });
  } catch (err) {
    next(err);
  }
});

router.post('/:listingId/inquire', requireAuth, requireVerified, async (req: AuthenticatedRequest, res, next) => {
  try {
    const message = String(req.body?.message || '').trim();
    if (message.length < 2 || message.length > 400) {
      res.status(400).json({ error: 'Inquiry message must be 2 to 400 characters.' });
      return;
    }

    const updated = await withDbLock((db) => {
      const target = db.marketplaceListings.find((l) => l.id === req.params.listingId);
      if (!target) throw Object.assign(new Error('Listing not found.'), { statusCode: 404 });

      const firstName = req.user!.fullName.split(' ')[0];
      target.inquiries.push({
        id: makeId('inq'),
        buyerId: req.user!.id,
        buyerAlias: `${firstName} (${req.user!.department || req.user!.role})`,
        message,
        createdAt: new Date().toISOString(),
      });
      return target;
    });

    if (updated.sellerId !== req.user!.id) {
      await notifyUser({
        userId: updated.sellerId,
        title: `Marketplace Inquiry: ${updated.title}`,
        message: 'A student sent a protected in-app inquiry about your listing.',
        type: 'marketplace',
        link: '/marketplace',
      });
    }

    res.json({ listing: updated });
  } catch (err) {
    next(err);
  }
});

router.patch('/:listingId/status', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const status = req.body?.status;
    if (!['available', 'sold', 'removed'].includes(status)) {
      res.status(400).json({ error: 'Invalid listing status.' });
      return;
    }

    const updated = await withDbLock((db) => {
      const target = db.marketplaceListings.find((l) => l.id === req.params.listingId);
      if (!target) throw Object.assign(new Error('Listing not found.'), { statusCode: 404 });
      if (target.sellerId !== req.user!.id && req.user!.role !== 'admin') {
        throw Object.assign(new Error('Only the seller or an administrator can update this listing.'), { statusCode: 403 });
      }
      target.status = status;
      return target;
    });

    res.json({ listing: updated });
  } catch (err) {
    next(err);
  }
});

router.post('/:listingId/report', requireAuth, async (req, res, next) => {
  try {
    const updated = await withDbLock((db) => {
      const target = db.marketplaceListings.find((l) => l.id === req.params.listingId);
      if (!target) throw Object.assign(new Error('Listing not found.'), { statusCode: 404 });
      target.reportsCount += 1;
      if (target.reportsCount >= 2) target.status = 'flagged';
      return target;
    });
    res.json({ listing: updated, message: 'Listing reported for administrator review.' });
  } catch (err) {
    next(err);
  }
});

router.delete('/:listingId', requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    await withDbLock((db) => {
      const target = db.marketplaceListings.find((l) => l.id === req.params.listingId);
      if (!target) throw Object.assign(new Error('Listing not found.'), { statusCode: 404 });
      target.status = 'removed';
    });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

export default router;
