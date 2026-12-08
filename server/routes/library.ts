import { Router } from 'express';
import { env } from '../config/env.ts';
import { getDb, makeId, withDbLock } from '../config/store.ts';
import { requireAuth, requireRole, requireVerified, type AuthenticatedRequest } from '../middleware/auth.ts';
import { notifyUser } from '../services/emailService.ts';
import { generateQrDataUrl } from '../services/qrService.ts';
import { emitGlobal } from '../sockets/index.ts';

const router = Router();

export async function expireAbandonedReservations(): Promise<number> {
  const nowMs = Date.now();
  const expiredEvents: Array<{ userId: string; seatNumber: string }> = [];

  await withDbLock((db) => {
    for (const seat of db.librarySeats) {
      if (seat.status === 'reserved' && seat.reservedUntil && new Date(seat.reservedUntil).getTime() <= nowMs) {
        if (seat.currentUserId) {
          expiredEvents.push({ userId: seat.currentUserId, seatNumber: seat.seatNumber });
        }
        const resv = db.libraryReservations.find(
          (r) => r.seatId === seat.id && r.status === 'active'
        );
        if (resv) resv.status = 'expired';
        seat.status = 'available';
        seat.currentUserId = null;
        seat.currentUserName = null;
        seat.reservedUntil = null;
        seat.updatedAt = new Date().toISOString();
      }
    }
  });

  if (expiredEvents.length > 0) {
    for (const ev of expiredEvents) {
      await notifyUser({
        userId: ev.userId,
        title: 'Library Reservation Expired',
        message: `Your temporary reservation for seat ${ev.seatNumber} expired automatically after inactivity.`,
        type: 'library',
        link: '/library',
      });
    }
    emitGlobal('library:occupancy_updated', buildLibrarySnapshot());
  }

  return expiredEvents.length;
}

export function buildLibrarySnapshot() {
  const db = getDb();
  const totalSeats = db.librarySeats.length;
  const availableSeats = db.librarySeats.filter((s) => s.status === 'available').length;
  const occupiedSeats = db.librarySeats.filter((s) => s.status === 'occupied').length;
  const reservedSeats = db.librarySeats.filter((s) => s.status === 'reserved').length;
  const occupancyPercent = totalSeats > 0 ? Math.round(((occupiedSeats + reservedSeats) / totalSeats) * 100) : 0;

  return {
    library: db.libraries[0] || null,
    stats: {
      totalSeats,
      availableSeats,
      occupiedSeats,
      reservedSeats,
      occupancyPercent,
      activeSessionsCount: db.librarySessions.filter((s) => s.active).length,
    },
    seats: db.librarySeats,
    activeSessions: db.librarySessions.filter((s) => s.active),
  };
}

// Live library status (seats, stats, entrance QR)
router.get('/status', requireAuth, async (req: AuthenticatedRequest, res) => {
  await expireAbandonedReservations();
  const snapshot = buildLibrarySnapshot();
  const entryQrDataUrl = snapshot.library ? await generateQrDataUrl(snapshot.library.entryQrCode) : '';
  const mySession = snapshot.activeSessions.find((s) => s.userId === req.user!.id) || null;
  res.json({ ...snapshot, entryQrDataUrl, mySession });
});

// Generate QR code image for a specific seat
router.get('/seats/:seatId/qr', requireAuth, async (req, res) => {
  const db = getDb();
  const seat = db.librarySeats.find((s) => s.id === req.params.seatId || s.seatNumber === req.params.seatId);
  if (!seat) {
    res.status(404).json({ error: 'Library seat not found.' });
    return;
  }
  const qrDataUrl = await generateQrDataUrl(seat.qrCodeValue);
  res.json({ seatNumber: seat.seatNumber, qrCodeValue: seat.qrCodeValue, qrDataUrl });
});

// Scan library entrance QR -> records library entry session
router.post('/check-in', requireAuth, requireVerified, async (req: AuthenticatedRequest, res, next) => {
  try {
    const code = String(req.body?.qrCode || '').trim();
    const db = getDb();
    const lib = db.libraries[0];
    if (code && lib && code !== lib.entryQrCode && !code.startsWith('CAMPUSONE-SEAT-')) {
      res.status(400).json({ error: 'Unrecognized library QR code.' });
      return;
    }

    const session = await withDbLock((store) => {
      const existing = store.librarySessions.find((s) => s.userId === req.user!.id && s.active);
      if (existing) return existing;

      const created = {
        id: makeId('libses'),
        userId: req.user!.id,
        userName: req.user!.fullName,
        seatId: null,
        seatNumber: null,
        entryMethod: (code.startsWith('CAMPUSONE-SEAT-') ? 'seat_qr' : 'entrance_qr') as 'entrance_qr' | 'seat_qr',
        checkedInAt: new Date().toISOString(),
        checkedOutAt: null,
        active: true,
      };
      store.librarySessions.unshift(created);
      return created;
    });

    emitGlobal('library:occupancy_updated', buildLibrarySnapshot());
    res.json({ session, message: 'Library entry recorded.' });
  } catch (err) {
    next(err);
  }
});

// Atomic seat occupation or reservation (prevents double seat booking)
router.post('/seats/:seatId/claim', requireAuth, requireVerified, async (req: AuthenticatedRequest, res, next) => {
  try {
    await expireAbandonedReservations();
    const mode = req.body?.mode === 'reserve' ? 'reserve' : 'occupy';
    const userId = req.user!.id;
    const userName = req.user!.fullName;
    const timeoutMinutes = env.libraryReservationMinutes;

    const updatedSeat = await withDbLock((db) => {
      const target = db.librarySeats.find(
        (s) => s.id === req.params.seatId || s.seatNumber === req.params.seatId || s.qrCodeValue === req.params.seatId
      );
      if (!target) {
        throw Object.assign(new Error('Seat not found.'), { statusCode: 404 });
      }
      if (target.status === 'maintenance') {
        throw Object.assign(new Error('This seat is currently under maintenance.'), { statusCode: 409 });
      }
      if (target.currentUserId && target.currentUserId !== userId && (target.status === 'occupied' || target.status === 'reserved')) {
        throw Object.assign(new Error(`Seat ${target.seatNumber} is already ${target.status} by another student.`), {
          statusCode: 409,
        });
      }

      // Release any previous seat held by this user
      for (const s of db.librarySeats) {
        if (s.currentUserId === userId && s.id !== target.id) {
          s.status = 'available';
          s.currentUserId = null;
          s.currentUserName = null;
          s.reservedUntil = null;
          s.updatedAt = new Date().toISOString();
        }
      }

      const now = new Date();
      target.status = mode === 'reserve' ? 'reserved' : 'occupied';
      target.currentUserId = userId;
      target.currentUserName = userName;
      target.reservedUntil =
        mode === 'reserve' ? new Date(now.getTime() + timeoutMinutes * 60 * 1000).toISOString() : null;
      target.updatedAt = now.toISOString();

      if (mode === 'reserve') {
        db.libraryReservations.unshift({
          id: makeId('res'),
          userId,
          seatId: target.id,
          seatNumber: target.seatNumber,
          expiresAt: target.reservedUntil!,
          status: 'active',
          createdAt: now.toISOString(),
        });
      } else {
        // Ensure active library session tracks this seat
        let activeSession = db.librarySessions.find((ses) => ses.userId === userId && ses.active);
        if (!activeSession) {
          activeSession = {
            id: makeId('libses'),
            userId,
            userName,
            seatId: target.id,
            seatNumber: target.seatNumber,
            entryMethod: 'seat_qr',
            checkedInAt: now.toISOString(),
            checkedOutAt: null,
            active: true,
          };
          db.librarySessions.unshift(activeSession);
        } else {
          activeSession.seatId = target.id;
          activeSession.seatNumber = target.seatNumber;
        }
      }

      return target;
    });

    emitGlobal('library:occupancy_updated', buildLibrarySnapshot());
    res.json({ seat: updatedSeat });
  } catch (err) {
    next(err);
  }
});

// Checkout from library & release seat
router.post('/checkout', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const userId = req.user!.id;
    await withDbLock((db) => {
      const now = new Date().toISOString();
      for (const seat of db.librarySeats) {
        if (seat.currentUserId === userId) {
          seat.status = 'available';
          seat.currentUserId = null;
          seat.currentUserName = null;
          seat.reservedUntil = null;
          seat.updatedAt = now;
        }
      }
      for (const session of db.librarySessions) {
        if (session.userId === userId && session.active) {
          session.active = false;
          session.checkedOutAt = now;
        }
      }
      for (const resv of db.libraryReservations) {
        if (resv.userId === userId && resv.status === 'active') {
          resv.status = 'fulfilled';
        }
      }
    });

    emitGlobal('library:occupancy_updated', buildLibrarySnapshot());
    res.json({ ok: true, message: 'Checked out and released library seat.' });
  } catch (err) {
    next(err);
  }
});

// Admin or library worker: add/manage seats or force release
router.post('/seats', requireAuth, requireRole('admin', 'worker'), async (req, res, next) => {
  try {
    const seatNumber = String(req.body?.seatNumber || '').trim().toUpperCase();
    const floor = Number(req.body?.floor || 1);
    const section = String(req.body?.section || 'Quiet Study East').trim();
    const hasPowerOutlet = Boolean(req.body?.hasPowerOutlet ?? true);

    if (!seatNumber) {
      res.status(400).json({ error: 'Seat number is required.' });
      return;
    }

    const seat = await withDbLock((db) => {
      if (db.librarySeats.some((s) => s.seatNumber === seatNumber)) {
        throw Object.assign(new Error(`Seat ${seatNumber} already exists.`), { statusCode: 409 });
      }
      const created = {
        id: makeId('seat'),
        libraryId: db.libraries[0]?.id || 'lib_central_01',
        seatNumber,
        floor,
        section,
        hasPowerOutlet,
        status: 'available' as const,
        currentUserId: null,
        currentUserName: null,
        reservedUntil: null,
        qrCodeValue: `CAMPUSONE-SEAT-${seatNumber}`,
        updatedAt: new Date().toISOString(),
      };
      db.librarySeats.push(created);
      return created;
    });

    emitGlobal('library:occupancy_updated', buildLibrarySnapshot());
    res.status(201).json({ seat });
  } catch (err) {
    next(err);
  }
});

router.patch('/seats/:seatId/admin-status', requireAuth, requireRole('admin', 'worker'), async (req, res, next) => {
  try {
    const status = req.body?.status;
    if (!['available', 'maintenance'].includes(status)) {
      res.status(400).json({ error: 'Status must be available or maintenance.' });
      return;
    }

    const seat = await withDbLock((db) => {
      const target = db.librarySeats.find((s) => s.id === req.params.seatId);
      if (!target) throw Object.assign(new Error('Seat not found.'), { statusCode: 404 });
      target.status = status;
      target.currentUserId = null;
      target.currentUserName = null;
      target.reservedUntil = null;
      target.updatedAt = new Date().toISOString();
      return target;
    });

    emitGlobal('library:occupancy_updated', buildLibrarySnapshot());
    res.json({ seat });
  } catch (err) {
    next(err);
  }
});

export default router;
