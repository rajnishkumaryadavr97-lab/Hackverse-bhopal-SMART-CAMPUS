import { Router } from 'express';
import { getDb, makeId, withDbLock } from '../config/store.ts';
import { requireAuth, requireRole, requireVerified, type AuthenticatedRequest } from '../middleware/auth.ts';
import { createEventSchema } from '../validators/schemas.ts';
import { recommendEventsWithAI, summarizeNoticeText } from '../services/geminiService.ts';
import { notifyUser } from '../services/emailService.ts';

const router = Router();

router.get('/', requireAuth, (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const user = req.user!;
  const events = db.campusEvents.filter(
    (e) => e.approvalStatus === 'approved' || user.role === 'admin' || e.organizerId === user.id
  );

  const myRegIds = new Set(db.eventRegistrations.filter((r) => r.userId === user.id).map((r) => r.eventId));
  const enriched = events.map((e) => ({
    ...e,
    registeredCount: db.eventRegistrations.filter((r) => r.eventId === e.id).length,
    isRegistered: myRegIds.has(e.id),
  }));

  res.json({ events: enriched });
});

router.get('/recommendations', requireAuth, async (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const user = req.user!;
  const studentProfile = db.studentProfiles.find((s) => s.userId === user.id);
  const approved = db.campusEvents.filter((e) => e.approvalStatus === 'approved');

  const rec = await recommendEventsWithAI({
    department: user.department || 'General Studies',
    interests: studentProfile?.interests || ['Technology', 'Campus Life'],
    events: approved,
  });

  res.json(rec);
});

router.post('/', requireAuth, requireRole('teacher', 'admin'), async (req: AuthenticatedRequest, res, next) => {
  try {
    const parsed = createEventSchema.parse(req.body);
    const aiSummary = await summarizeNoticeText(parsed.title, parsed.description);

    const event = await withDbLock((db) => {
      const created = {
        id: makeId('evt'),
        ...parsed,
        aiSummary,
        organizerId: req.user!.id,
        organizerName: req.user!.fullName,
        bannerUrl: '',
        approvalStatus: (req.user!.role === 'admin' ? 'approved' : 'pending') as 'approved' | 'pending',
        createdAt: new Date().toISOString(),
      };
      db.campusEvents.unshift(created);
      return created;
    });

    res.status(201).json({ event });
  } catch (err) {
    next(err);
  }
});

router.patch('/:eventId/approval', requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    const approvalStatus = req.body?.approvalStatus;
    if (!['approved', 'rejected'].includes(approvalStatus)) {
      res.status(400).json({ error: 'Invalid approval status.' });
      return;
    }

    const event = await withDbLock((db) => {
      const target = db.campusEvents.find((e) => e.id === req.params.eventId);
      if (!target) throw Object.assign(new Error('Event not found.'), { statusCode: 404 });
      target.approvalStatus = approvalStatus;
      return target;
    });

    await notifyUser({
      userId: event.organizerId,
      title: `Event ${approvalStatus === 'approved' ? 'Approved' : 'Rejected'}`,
      message: `Your event "${event.title}" was ${approvalStatus} by administration.`,
      type: 'event',
      link: '/events',
    });

    res.json({ event });
  } catch (err) {
    next(err);
  }
});

router.post('/:eventId/register', requireAuth, requireVerified, async (req: AuthenticatedRequest, res, next) => {
  try {
    const reminderEnabled = Boolean(req.body?.reminderEnabled ?? true);
    const event = await withDbLock((db) => {
      const target = db.campusEvents.find((e) => e.id === req.params.eventId && e.approvalStatus === 'approved');
      if (!target) throw Object.assign(new Error('Approved event not found.'), { statusCode: 404 });

      const existing = db.eventRegistrations.find((r) => r.eventId === target.id && r.userId === req.user!.id);
      if (existing) {
        throw Object.assign(new Error('You are already registered for this event.'), { statusCode: 409 });
      }
      const currentCount = db.eventRegistrations.filter((r) => r.eventId === target.id).length;
      if (currentCount >= target.capacity) {
        throw Object.assign(new Error('Event registration capacity is full.'), { statusCode: 409 });
      }

      db.eventRegistrations.push({
        id: makeId('ereg'),
        eventId: target.id,
        userId: req.user!.id,
        userName: req.user!.fullName,
        reminderEnabled,
        createdAt: new Date().toISOString(),
      });
      return target;
    });

    await notifyUser({
      userId: req.user!.id,
      email: req.user!.email,
      title: `Registered: ${event.title}`,
      message: `Confirmed for ${event.eventDate} (${event.eventTime}) at ${event.venue}.`,
      type: 'event',
      link: '/events',
    });

    res.status(201).json({ ok: true, message: 'Event registration confirmed.' });
  } catch (err) {
    next(err);
  }
});

router.delete('/:eventId/register', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    await withDbLock((db) => {
      db.eventRegistrations = db.eventRegistrations.filter(
        (r) => !(r.eventId === req.params.eventId && r.userId === req.user!.id)
      );
    });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

export default router;
