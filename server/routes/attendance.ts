import { Router } from 'express';
import { z } from 'zod';
import { getDb, makeId, withDbLock, type AttendanceRecord } from '../config/store.ts';
import { requireAuth, requireRole, type AuthenticatedRequest } from '../middleware/auth.ts';
import { emitToUser } from '../sockets/index.ts';

const router = Router();

const markAttendanceSchema = z.object({
  studentUserId: z.string().trim().min(1, 'Student selection is required'),
  subjectCode: z.string().trim().min(2, 'Subject code is required').max(20),
  subjectName: z.string().trim().min(2).max(120).optional(),
  facultyName: z.string().trim().min(2).max(100).optional(),
  status: z.enum(['present', 'absent']),
});

function computeSummary(records: AttendanceRecord[]) {
  const totalAttended = records.reduce((acc, r) => acc + r.attendedClasses, 0);
  const totalClasses = records.reduce((acc, r) => acc + r.totalClasses, 0);
  const percentage = totalClasses > 0 ? Math.round((totalAttended / totalClasses) * 1000) / 10 : 0;
  return {
    totalAttended,
    totalClasses,
    percentage,
    status: percentage >= 75 ? ('Safe' as const) : ('Below 75%' as const),
  };
}

function ensureStudentSeeded(records: AttendanceRecord[], studentUserId: string): AttendanceRecord[] {
  const existing = records.filter((r) => r.studentUserId === studentUserId);
  if (existing.length > 0) return existing;

  const templates = records.filter((r) => r.studentUserId === 'template_default');
  const now = new Date().toISOString();
  const cloned = templates.map((tpl) => ({
    ...tpl,
    id: makeId('att'),
    studentUserId,
    lastUpdated: now,
  }));
  records.push(...cloned);
  return cloned;
}

router.get('/', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const user = req.user!;
    const db = getDb();

    if (user.role === 'student') {
      const existing = db.attendanceRecords.filter((r) => r.studentUserId === user.id);
      const records =
        existing.length > 0
          ? existing
          : await withDbLock((lockedDb) => ensureStudentSeeded(lockedDb.attendanceRecords, user.id));

      res.json({
        records,
        summary: computeSummary(records),
        students: [],
      });
      return;
    }

    // Teacher or Admin view
    const requestedStudentId = typeof req.query.studentUserId === 'string' ? req.query.studentUserId.trim() : '';
    const students = db.users
      .filter((u) => u.role === 'student')
      .map((u) => {
        const prof = db.studentProfiles.find((s) => s.userId === u.id);
        return {
          id: u.id,
          fullName: u.fullName,
          email: u.email,
          department: u.department,
          enrollmentNumber: prof?.enrollmentNumber || '',
          rollNumber: prof?.rollNumber || '',
          section: prof?.section || '',
        };
      });

    const targetId = requestedStudentId || students[0]?.id || 'template_default';
    let records = db.attendanceRecords.filter((r) => r.studentUserId === targetId);
    if (records.length === 0 && targetId !== 'template_default') {
      records = await withDbLock((lockedDb) => ensureStudentSeeded(lockedDb.attendanceRecords, targetId));
    }

    res.json({
      records,
      summary: computeSummary(records),
      students,
      selectedStudentId: targetId,
    });
  } catch (err) {
    next(err);
  }
});

router.post('/mark', requireAuth, requireRole('teacher', 'admin'), async (req: AuthenticatedRequest, res, next) => {
  try {
    const parsed = markAttendanceSchema.parse(req.body);
    const result = await withDbLock((db) => {
      const student = db.users.find((u) => u.id === parsed.studentUserId && u.role === 'student');
      if (!student) {
        throw Object.assign(new Error('Selected student account was not found.'), { statusCode: 404 });
      }

      const studentRecords = ensureStudentSeeded(db.attendanceRecords, student.id);
      const now = new Date().toISOString();
      let subjectRec = studentRecords.find(
        (r) => r.subjectCode.toLowerCase() === parsed.subjectCode.toLowerCase()
      );

      if (!subjectRec) {
        subjectRec = {
          id: makeId('att'),
          studentUserId: student.id,
          subjectCode: parsed.subjectCode.toUpperCase(),
          subjectName: parsed.subjectName || parsed.subjectCode.toUpperCase(),
          facultyName: parsed.facultyName || req.user!.fullName,
          attendedClasses: parsed.status === 'present' ? 1 : 0,
          totalClasses: 1,
          lastUpdated: now,
        };
        db.attendanceRecords.push(subjectRec);
      } else {
        subjectRec.totalClasses += 1;
        if (parsed.status === 'present') {
          subjectRec.attendedClasses += 1;
        }
        subjectRec.lastUpdated = now;
      }

      const updatedList = db.attendanceRecords.filter((r) => r.studentUserId === student.id);
      return {
        records: updatedList,
        summary: computeSummary(updatedList),
        updatedSubject: subjectRec,
        studentId: student.id,
      };
    });

    emitToUser(result.studentId, 'attendance:updated', {
      records: result.records,
      summary: result.summary,
    });

    res.json({
      records: result.records,
      summary: result.summary,
      updatedSubject: result.updatedSubject,
    });
  } catch (err) {
    next(err);
  }
});

export default router;
