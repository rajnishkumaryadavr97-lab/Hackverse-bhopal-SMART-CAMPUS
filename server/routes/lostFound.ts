import { Router } from 'express';
import { getDb, makeId, withDbLock } from '../config/store.ts';
import { requireAuth, requireRole, requireVerified, type AuthenticatedRequest } from '../middleware/auth.ts';
import { imageUpload, storeUploadedImage } from '../middleware/upload.ts';
import { analyzeLostFoundReport } from '../services/geminiService.ts';
import { notifyUser } from '../services/emailService.ts';

const router = Router();

router.get('/', requireAuth, (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const typeFilter = req.query.type;
  const items = db.lostFoundItems
    .filter((i) => i.status !== 'archived' || req.user!.role === 'admin')
    .filter((i) => (!typeFilter || typeFilter === 'all' ? true : i.reportType === typeFilter));

  res.json({ items });
});

router.post('/', requireAuth, requireVerified, imageUpload.single('photo'), async (req: AuthenticatedRequest, res, next) => {
  try {
    const reportType = req.body?.reportType === 'found' ? 'found' : 'lost';
    const title = String(req.body?.title || '').trim();
    const description = String(req.body?.description || '').trim();
    const category = String(req.body?.category || 'Other').trim();
    const location = String(req.body?.location || '').trim();

    if (title.length < 3 || description.length < 6 || !location) {
      res.status(400).json({ error: 'Title, detailed description, and location are required.' });
      return;
    }

    let imageUrl = '';
    let base64: string | undefined;
    let mimeType: string | undefined;

    if (req.file) {
      const stored = await storeUploadedImage(req.file);
      imageUrl = stored.url;
      base64 = stored.base64;
      mimeType = stored.mimeType;
    }

    const db = getDb();
    const oppositeType = reportType === 'lost' ? 'found' : 'lost';
    const candidates = db.lostFoundItems.filter((i) => i.reportType === oppositeType && i.status === 'open');

    const aiAnalysis = await analyzeLostFoundReport({
      reportType,
      title,
      description,
      category,
      imageBase64: base64,
      imageMimeType: mimeType,
      candidates,
    });

    const item = await withDbLock((store) => {
      const created = {
        id: makeId('lf'),
        reportType: reportType as 'lost' | 'found',
        title,
        description,
        category,
        location,
        imageUrl,
        reporterId: req.user!.id,
        reporterName: req.user!.fullName,
        aiAnalysis: {
          summary: aiAnalysis.summary,
          tags: aiAnalysis.tags,
          primaryColors: aiAnalysis.primaryColors,
          suggestedMatches: aiAnalysis.suggestedMatches,
        },
        status: 'open' as const,
        matchedItemId: null,
        messages: [],
        createdAt: new Date().toISOString(),
      };
      store.lostFoundItems.unshift(created);
      return created;
    });

    res.status(201).json({ item, aiPowered: aiAnalysis.aiPowered });
  } catch (err) {
    next(err);
  }
});

// Protected in-app relay messaging (never exposes personal email/phone)
router.post('/:itemId/messages', requireAuth, requireVerified, async (req: AuthenticatedRequest, res, next) => {
  try {
    const body = String(req.body?.message || '').trim();
    if (body.length < 2 || body.length > 500) {
      res.status(400).json({ error: 'Message must be between 2 and 500 characters.' });
      return;
    }

    const updated = await withDbLock((db) => {
      const item = db.lostFoundItems.find((i) => i.id === req.params.itemId);
      if (!item) throw Object.assign(new Error('Report not found.'), { statusCode: 404 });

      const firstName = req.user!.fullName.split(' ')[0];
      item.messages.push({
        id: makeId('msg'),
        senderId: req.user!.id,
        senderAlias: `${firstName} (${req.user!.role})`,
        body,
        createdAt: new Date().toISOString(),
      });
      return item;
    });

    if (updated.reporterId !== req.user!.id) {
      await notifyUser({
        userId: updated.reporterId,
        title: `New Message on "${updated.title}"`,
        message: 'A campus member sent a protected message regarding your Lost & Found report.',
        type: 'marketplace',
        link: '/lost-found',
      });
    }

    res.json({ item: updated });
  } catch (err) {
    next(err);
  }
});

// Confirm match / resolve (only reporter or admin)
router.patch('/:itemId/resolve', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const matchedItemId = req.body?.matchedItemId ? String(req.body.matchedItemId) : null;
    const status = req.body?.status === 'match_pending' ? 'match_pending' : 'resolved';

    const updated = await withDbLock((db) => {
      const item = db.lostFoundItems.find((i) => i.id === req.params.itemId);
      if (!item) throw Object.assign(new Error('Report not found.'), { statusCode: 404 });
      if (item.reporterId !== req.user!.id && req.user!.role !== 'admin') {
        throw Object.assign(new Error('Only the original reporter or an administrator can confirm resolution.'), {
          statusCode: 403,
        });
      }
      item.status = status;
      item.matchedItemId = matchedItemId;
      return item;
    });

    res.json({ item: updated });
  } catch (err) {
    next(err);
  }
});

// Admin moderation archive
router.delete('/:itemId', requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    await withDbLock((db) => {
      const item = db.lostFoundItems.find((i) => i.id === req.params.itemId);
      if (!item) throw Object.assign(new Error('Report not found.'), { statusCode: 404 });
      item.status = 'archived';
    });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

export default router;
