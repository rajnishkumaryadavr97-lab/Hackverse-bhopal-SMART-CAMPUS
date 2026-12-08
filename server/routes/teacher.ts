import { Router } from 'express';
import { z } from 'zod';
import { getDb, makeId, withDbLock } from '../config/store.ts';
import { requireAuth, requireRole, type AuthenticatedRequest } from '../middleware/auth.ts';
import { generateLectureNotesWithAI, generateQuizWithAI } from '../services/geminiService.ts';
import { emitGlobal } from '../sockets/index.ts';

const router = Router();

const lectureNotesSchema = z.object({
  subject: z.string().trim().min(2, 'Subject is required').max(120),
  topic: z.string().trim().min(2, 'Topic is required').max(160),
  level: z.string().trim().min(2).max(60).default('Undergraduate'),
  durationMinutes: z.coerce.number().int().min(15).max(180).default(50),
});

const quizSchema = z.object({
  subject: z.string().trim().min(2, 'Subject is required').max(120),
  topic: z.string().trim().min(2, 'Topic is required').max(160),
  difficulty: z.enum(['Easy', 'Medium', 'Hard']).default('Medium'),
  questionCount: z.coerce.number().int().min(2).max(10).default(5),
});

const scheduleUpdateSchema = z.object({
  courseCode: z.string().trim().min(2, 'Course code is required').max(24),
  courseName: z.string().trim().min(2, 'Course name is required').max(120),
  department: z.string().trim().min(2).max(100).default('All Departments'),
  changeType: z.enum(['Cancelled', 'Rescheduled', 'Room Changed']),
  originalSlot: z.string().trim().min(2, 'Original slot is required').max(80),
  updatedSlot: z.string().trim().max(80).default('Cancelled'),
  room: z.string().trim().min(2, 'Room or venue is required').max(80),
  reason: z.string().trim().min(4, 'Reason is required').max(300),
});

router.post('/lecture-notes', requireAuth, requireRole('teacher', 'admin'), async (req, res, next) => {
  try {
    const parsed = lectureNotesSchema.parse(req.body);
    const notes = await generateLectureNotesWithAI(parsed);
    res.json({ notes });
  } catch (err) {
    next(err);
  }
});

router.post('/quiz', requireAuth, requireRole('teacher', 'admin'), async (req, res, next) => {
  try {
    const parsed = quizSchema.parse(req.body);
    const quiz = await generateQuizWithAI(parsed);
    res.json({ quiz });
  } catch (err) {
    next(err);
  }
});

router.get('/schedule-updates', requireAuth, (_req, res) => {
  const db = getDb();
  res.json({ scheduleUpdates: db.scheduleUpdates });
});

router.post('/schedule-updates', requireAuth, requireRole('teacher', 'admin'), async (req: AuthenticatedRequest, res, next) => {
  try {
    const parsed = scheduleUpdateSchema.parse(req.body);
    const update = await withDbLock((db) => {
      const now = new Date().toISOString();
      const created = {
        id: makeId('sch'),
        courseCode: parsed.courseCode.toUpperCase(),
        courseName: parsed.courseName,
        department: parsed.department,
        changeType: parsed.changeType,
        originalSlot: parsed.originalSlot,
        updatedSlot: parsed.changeType === 'Cancelled' ? 'Class Cancelled' : parsed.updatedSlot,
        room: parsed.room,
        reason: parsed.reason,
        teacherId: req.user!.id,
        teacherName: req.user!.fullName,
        createdAt: now,
      };
      db.scheduleUpdates.unshift(created);

      // Push live notifications to students
      for (const u of db.users) {
        if (u.role === 'student') {
          db.notifications.unshift({
            id: makeId('ntf'),
            userId: u.id,
            title: `${created.changeType}: ${created.courseCode} ${created.courseName}`,
            message: `${created.originalSlot} -> ${created.updatedSlot} (${created.room}). ${created.reason}`,
            type: 'announcement',
            link: '/notifications',
            read: false,
            createdAt: now,
          });
        }
      }

      return created;
    });

    emitGlobal('schedule:updated', update);
    res.status(201).json({ scheduleUpdate: update });
  } catch (err) {
    next(err);
  }
});

export default router;
