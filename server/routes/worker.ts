import { Router } from 'express';
import { z } from 'zod';
import { getDb, makeId, withDbLock } from '../config/store.ts';
import { requireAuth, requireRole, type AuthenticatedRequest } from '../middleware/auth.ts';
import { emitGlobal } from '../sockets/index.ts';

const router = Router();

const createTaskSchema = z.object({
  title: z.string().trim().min(4, 'Task title is required').max(140),
  description: z.string().trim().min(4, 'Task description is required').max(500),
  area: z.string().trim().min(2, 'Campus area is required').max(100),
  category: z.string().trim().min(2).max(50).default('maintenance'),
  priority: z.enum(['Low', 'Medium', 'High']).default('Medium'),
  dueTime: z.string().trim().min(2).max(40).default('05:00 PM'),
});

const updateTaskStatusSchema = z.object({
  status: z.enum(['Pending', 'In Progress', 'Completed']),
  notes: z.string().trim().max(300).optional(),
});

const createAlertSchema = z.object({
  title: z.string().trim().min(4, 'Alert title is required').max(140),
  message: z.string().trim().min(8, 'Alert message is required').max(600),
  severity: z.enum(['High', 'Critical']).default('High'),
  location: z.string().trim().min(2, 'Affected location is required').max(120),
});

router.get('/tasks', requireAuth, requireRole('worker', 'admin'), (_req, res) => {
  const db = getDb();
  res.json({
    tasks: db.workerTasks,
    maintenanceRequests: db.complaints,
    emergencyAlerts: db.emergencyAlerts,
  });
});

router.post('/tasks', requireAuth, requireRole('worker', 'admin'), async (req: AuthenticatedRequest, res, next) => {
  try {
    const parsed = createTaskSchema.parse(req.body);
    const task = await withDbLock((db) => {
      const now = new Date().toISOString();
      const created = {
        id: makeId('tsk'),
        title: parsed.title,
        description: parsed.description,
        area: parsed.area,
        category: parsed.category,
        priority: parsed.priority,
        dueTime: parsed.dueTime,
        status: 'Pending' as const,
        assignedToId: req.user!.role === 'worker' ? req.user!.id : null,
        assignedToName: req.user!.fullName,
        notes: '',
        createdAt: now,
        updatedAt: now,
      };
      db.workerTasks.unshift(created);
      return created;
    });

    emitGlobal('worker:task_updated', task);
    res.status(201).json({ task });
  } catch (err) {
    next(err);
  }
});

router.patch('/tasks/:taskId/status', requireAuth, requireRole('worker', 'admin'), async (req: AuthenticatedRequest, res, next) => {
  try {
    const parsed = updateTaskStatusSchema.parse(req.body);
    const updated = await withDbLock((db) => {
      const task = db.workerTasks.find((t) => t.id === req.params.taskId);
      if (!task) {
        throw Object.assign(new Error('Task not found.'), { statusCode: 404 });
      }
      task.status = parsed.status;
      if (parsed.notes !== undefined && parsed.notes.length > 0) {
        task.notes = parsed.notes;
      }
      if (!task.assignedToId && req.user!.role === 'worker') {
        task.assignedToId = req.user!.id;
        task.assignedToName = req.user!.fullName;
      }
      task.updatedAt = new Date().toISOString();
      return task;
    });

    emitGlobal('worker:task_updated', updated);
    res.json({ task: updated });
  } catch (err) {
    next(err);
  }
});

// Campus-wide emergency alerts feed (visible to all authenticated campus users)
router.get('/emergency-alerts', requireAuth, (_req, res) => {
  const db = getDb();
  res.json({ alerts: db.emergencyAlerts });
});

router.post('/emergency-alerts', requireAuth, requireRole('worker', 'admin'), async (req: AuthenticatedRequest, res, next) => {
  try {
    const parsed = createAlertSchema.parse(req.body);
    const alert = await withDbLock((db) => {
      const now = new Date().toISOString();
      const created = {
        id: makeId('emg'),
        title: parsed.title,
        message: parsed.message,
        severity: parsed.severity,
        location: parsed.location,
        reportedById: req.user!.id,
        reportedByName: req.user!.fullName,
        reportedByRole: req.user!.role,
        active: true,
        createdAt: now,
      };
      db.emergencyAlerts.unshift(created);

      for (const u of db.users) {
        db.notifications.unshift({
          id: makeId('ntf'),
          userId: u.id,
          title: `EMERGENCY ALERT (${created.severity}): ${created.title}`,
          message: `${created.location} — ${created.message}`,
          type: 'announcement',
          link: '/notifications',
          read: false,
          createdAt: now,
        });
      }
      return created;
    });

    emitGlobal('emergency:alert', alert);
    res.status(201).json({ alert });
  } catch (err) {
    next(err);
  }
});

router.patch('/emergency-alerts/:alertId/resolve', requireAuth, requireRole('worker', 'admin'), async (req, res, next) => {
  try {
    const updated = await withDbLock((db) => {
      const alert = db.emergencyAlerts.find((a) => a.id === req.params.alertId);
      if (!alert) {
        throw Object.assign(new Error('Emergency alert not found.'), { statusCode: 404 });
      }
      alert.active = false;
      return alert;
    });

    emitGlobal('emergency:alert', updated);
    res.json({ alert: updated });
  } catch (err) {
    next(err);
  }
});

export default router;
