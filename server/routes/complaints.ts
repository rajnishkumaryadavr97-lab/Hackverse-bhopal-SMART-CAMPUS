import { Router } from 'express';
import { getDb, makeId, withDbLock, type ComplaintStatus } from '../config/store.ts';
import { requireAuth, requireRole, requireVerified, type AuthenticatedRequest } from '../middleware/auth.ts';
import { imageUpload, storeUploadedImage } from '../middleware/upload.ts';
import { categorizeComplaintWithAI } from '../services/geminiService.ts';
import { notifyUser } from '../services/emailService.ts';
import { emitGlobal } from '../sockets/index.ts';

const router = Router();

router.get('/', requireAuth, (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const user = req.user!;
  let list = db.complaints;

  if (user.role === 'student' || user.role === 'teacher') {
    list = db.complaints.filter((c) => c.reporterId === user.id || c.status === 'In Progress' || c.status === 'Resolved');
  } else if (user.role === 'worker') {
    const profile = db.workerProfiles.find((w) => w.userId === user.id);
    list = db.complaints.filter(
      (c) =>
        c.assignedWorkerId === user.id ||
        !c.assignedWorkerId ||
        (profile && c.category.toLowerCase().includes(profile.workCategory))
    );
  }

  const workers = db.users
    .filter((u) => u.role === 'worker' && u.verificationStatus === 'verified')
    .map((u) => {
      const wp = db.workerProfiles.find((w) => w.userId === u.id);
      return { id: u.id, fullName: u.fullName, workCategory: wp?.workCategory || 'general', assignedArea: wp?.assignedArea || '' };
    });

  res.json({ complaints: list, workers });
});

router.post('/', requireAuth, requireVerified, imageUpload.single('photo'), async (req: AuthenticatedRequest, res, next) => {
  try {
    const title = String(req.body?.title || '').trim();
    const description = String(req.body?.description || '').trim();
    const location = String(req.body?.location || '').trim();
    const requestedCategory = req.body?.category ? String(req.body.category).trim() : '';

    if (title.length < 4 || description.length < 8 || location.length < 2) {
      res.status(400).json({ error: 'Title, detailed description, and location are required.' });
      return;
    }

    let imageUrl = '';
    if (req.file) {
      const stored = await storeUploadedImage(req.file);
      imageUrl = stored.url;
    }

    const aiTriage = await categorizeComplaintWithAI({ title, description, location });

    const complaint = await withDbLock((db) => {
      const code = `CMP-${String(1000 + db.complaints.length + 1)}`;
      const now = new Date().toISOString();
      const validCats = [
        'Electricity',
        'Water',
        'Classroom maintenance',
        'Cleanliness',
        'Internet connectivity',
        'Furniture',
        'Other campus issues',
      ];
      const finalCategory = validCats.includes(requestedCategory)
        ? (requestedCategory as typeof aiTriage.category)
        : aiTriage.category;

      const created = {
        id: makeId('cmp'),
        complaintCode: code,
        title,
        description,
        category: finalCategory,
        priority: aiTriage.priority,
        location,
        imageUrl,
        reporterId: req.user!.id,
        reporterName: req.user!.fullName,
        assignedWorkerId: null,
        assignedWorkerName: null,
        status: 'Submitted' as const,
        resolutionNotes: '',
        aiClassificationNote: aiTriage.note,
        createdAt: now,
        updatedAt: now,
      };
      db.complaints.unshift(created);
      return created;
    });

    emitGlobal('complaint:updated', complaint);
    res.status(201).json({ complaint, aiPowered: aiTriage.aiPowered });
  } catch (err) {
    next(err);
  }
});

// Assign worker (Admin only)
router.patch('/:complaintId/assign', requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    const workerId = String(req.body?.workerId || '').trim();
    const updated = await withDbLock((db) => {
      const cmp = db.complaints.find((c) => c.id === req.params.complaintId);
      if (!cmp) throw Object.assign(new Error('Complaint not found.'), { statusCode: 404 });

      const worker = db.users.find((u) => u.id === workerId && u.role === 'worker');
      if (!worker) throw Object.assign(new Error('Selected campus worker not found.'), { statusCode: 404 });

      cmp.assignedWorkerId = worker.id;
      cmp.assignedWorkerName = worker.fullName;
      cmp.status = 'Assigned';
      cmp.updatedAt = new Date().toISOString();
      return cmp;
    });

    if (updated.assignedWorkerId) {
      await notifyUser({
        userId: updated.assignedWorkerId,
        title: `Assigned Task: ${updated.complaintCode}`,
        message: `${updated.title} at ${updated.location} (${updated.priority} priority).`,
        type: 'complaint',
        link: '/complaints',
      });
    }

    await notifyUser({
      userId: updated.reporterId,
      title: `Complaint ${updated.complaintCode} Assigned`,
      message: `Assigned to ${updated.assignedWorkerName} for inspection.`,
      type: 'complaint',
      link: '/complaints',
    });

    emitGlobal('complaint:updated', updated);
    res.json({ complaint: updated });
  } catch (err) {
    next(err);
  }
});

// Update complaint status & resolution notes (Worker or Admin only)
router.patch('/:complaintId/status', requireAuth, requireRole('worker', 'admin'), async (req: AuthenticatedRequest, res, next) => {
  try {
    const status = String(req.body?.status || '') as ComplaintStatus;
    const resolutionNotes = String(req.body?.resolutionNotes || '').trim();
    const valid: ComplaintStatus[] = ['Submitted', 'Assigned', 'In Progress', 'Resolved', 'Rejected'];
    if (!valid.includes(status)) {
      res.status(400).json({ error: 'Invalid complaint status.' });
      return;
    }

    const updated = await withDbLock((db) => {
      const cmp = db.complaints.find((c) => c.id === req.params.complaintId);
      if (!cmp) throw Object.assign(new Error('Complaint not found.'), { statusCode: 404 });

      cmp.status = status;
      if (resolutionNotes) cmp.resolutionNotes = resolutionNotes;
      if (!cmp.assignedWorkerId && req.user!.role === 'worker') {
        cmp.assignedWorkerId = req.user!.id;
        cmp.assignedWorkerName = req.user!.fullName;
      }
      cmp.updatedAt = new Date().toISOString();
      return cmp;
    });

    await notifyUser({
      userId: updated.reporterId,
      title: `Complaint ${updated.complaintCode}: ${updated.status}`,
      message: updated.resolutionNotes || `Status updated to ${updated.status}.`,
      type: 'complaint',
      link: '/complaints',
    });

    emitGlobal('complaint:updated', updated);
    res.json({ complaint: updated });
  } catch (err) {
    next(err);
  }
});

export default router;
