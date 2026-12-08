import { Router } from 'express';
import { getDb, makeId, withDbLock } from '../config/store.ts';
import { requireAuth, requireRole, type AuthenticatedRequest } from '../middleware/auth.ts';
import { createAnnouncementSchema } from '../validators/schemas.ts';
import { summarizeNoticeText } from '../services/geminiService.ts';
import { emitGlobal } from '../sockets/index.ts';

const router = Router();

router.get('/notifications', requireAuth, (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const list = db.notifications.filter((n) => n.userId === req.user!.id);
  const unreadCount = list.filter((n) => !n.read).length;
  res.json({ notifications: list, unreadCount });
});

router.patch('/notifications/:id/read', requireAuth, async (req: AuthenticatedRequest, res) => {
  await withDbLock((db) => {
    const target = db.notifications.find((n) => n.id === req.params.id && n.userId === req.user!.id);
    if (target) target.read = true;
  });
  res.json({ ok: true });
});

router.post('/notifications/read-all', requireAuth, async (req: AuthenticatedRequest, res) => {
  await withDbLock((db) => {
    for (const n of db.notifications) {
      if (n.userId === req.user!.id) n.read = true;
    }
  });
  res.json({ ok: true });
});

router.get('/announcements', requireAuth, (_req, res) => {
  const db = getDb();
  res.json({ announcements: db.announcements });
});

router.post('/announcements', requireAuth, requireRole('teacher', 'admin'), async (req: AuthenticatedRequest, res, next) => {
  try {
    const parsed = createAnnouncementSchema.parse(req.body);
    const aiSummary = await summarizeNoticeText(parsed.title, parsed.content);

    const announcement = await withDbLock((db) => {
      const created = {
        id: makeId('ann'),
        ...parsed,
        aiSummary,
        authorId: req.user!.id,
        authorName: req.user!.fullName,
        authorRole: req.user!.role,
        createdAt: new Date().toISOString(),
      };
      db.announcements.unshift(created);
      return created;
    });

    emitGlobal('announcement:created', announcement);
    res.status(201).json({ announcement });
  } catch (err) {
    next(err);
  }
});

export default router;
