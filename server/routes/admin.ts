import { Router } from 'express';
import { getDb, makeId, resetDemoData, withDbLock, type VerificationStatus } from '../config/store.ts';
import { requireAuth, requireRole } from '../middleware/auth.ts';
import { csvUpload } from '../middleware/upload.ts';
import { parseCsvRows } from '../utils/csvParser.ts';
import { notifyUser } from '../services/emailService.ts';

const router = Router();

router.use(requireAuth, requireRole('admin'));

router.get('/overview', (_req, res) => {
  const db = getDb();

  const users = db.users.map((u) => ({
    id: u.id,
    fullName: u.fullName,
    email: u.email,
    role: u.role,
    verificationStatus: u.verificationStatus,
    department: u.department,
    createdAt: u.createdAt,
    studentProfile: db.studentProfiles.find((s) => s.userId === u.id) || null,
    teacherProfile: db.teacherProfiles.find((t) => t.userId === u.id) || null,
    workerProfile: db.workerProfiles.find((w) => w.userId === u.id) || null,
  }));

  const stats = {
    totalStudents: db.users.filter((u) => u.role === 'student').length,
    totalTeachers: db.users.filter((u) => u.role === 'teacher').length,
    totalWorkers: db.users.filter((u) => u.role === 'worker').length,
    pendingApprovals: db.users.filter((u) => u.verificationStatus === 'pending').length,
    libraryOccupied: db.librarySeats.filter((s) => s.status === 'occupied' || s.status === 'reserved').length,
    libraryTotal: db.librarySeats.length,
    totalOrders: db.foodOrders.length,
    activeOrders: db.foodOrders.filter((o) => ['Pending', 'Accepted', 'Preparing'].includes(o.status)).length,
    activeComplaints: db.complaints.filter((c) => !['Resolved', 'Rejected'].includes(c.status)).length,
    upcomingEvents: db.campusEvents.filter((e) => e.approvalStatus === 'approved').length,
    pendingEvents: db.campusEvents.filter((e) => e.approvalStatus === 'pending').length,
    marketplaceListings: db.marketplaceListings.filter((l) => l.status === 'available' || l.status === 'flagged').length,
    lostFoundReports: db.lostFoundItems.filter((i) => i.status === 'open').length,
  };

  const complaintsByCategory = Object.entries(
    db.complaints.reduce<Record<string, number>>((acc, c) => {
      acc[c.category] = (acc[c.category] || 0) + 1;
      return acc;
    }, {})
  ).map(([category, count]) => ({ category, count }));

  res.json({
    stats,
    users,
    departments: db.departments,
    collegeRecords: db.collegeRecords,
    complaintsByCategory,
  });
});

router.patch('/users/:userId/status', async (req, res, next) => {
  try {
    const status = String(req.body?.status || '') as VerificationStatus;
    if (!['verified', 'rejected', 'suspended', 'pending'].includes(status)) {
      res.status(400).json({ error: 'Invalid verification status.' });
      return;
    }

    const updatedUser = await withDbLock((db) => {
      const user = db.users.find((u) => u.id === req.params.userId);
      if (!user) throw Object.assign(new Error('User not found.'), { statusCode: 404 });
      user.verificationStatus = status;
      if (status === 'verified') user.emailVerified = true;
      user.updatedAt = new Date().toISOString();
      return user;
    });

    await notifyUser({
      userId: updatedUser.id,
      email: updatedUser.email,
      title: `Account Status Updated: ${status.toUpperCase()}`,
      message:
        status === 'verified'
          ? 'Your CampusOne AI account has been approved by campus administration.'
          : `Your account status was updated to ${status}.`,
      type: 'account',
      link: '/dashboard',
      sendEmail: true,
    });

    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

router.post('/departments', async (req, res, next) => {
  try {
    const code = String(req.body?.code || '').trim().toUpperCase();
    const name = String(req.body?.name || '').trim();
    const headOfDepartment = String(req.body?.headOfDepartment || '').trim();
    const building = String(req.body?.building || '').trim();
    if (!code || !name) {
      res.status(400).json({ error: 'Department code and name are required.' });
      return;
    }

    const dept = await withDbLock((db) => {
      if (db.departments.some((d) => d.code === code)) {
        throw Object.assign(new Error(`Department ${code} already exists.`), { statusCode: 409 });
      }
      const created = { id: makeId('dept'), code, name, headOfDepartment, building };
      db.departments.push(created);
      return created;
    });

    res.status(201).json({ department: dept });
  } catch (err) {
    next(err);
  }
});

// Import official college student/teacher records via CSV
router.post('/college-records/import', csvUpload.single('file'), async (req, res, next) => {
  try {
    let csvText = typeof req.body?.csvText === 'string' ? req.body.csvText : '';
    if (req.file) {
      csvText = req.file.buffer.toString('utf8');
    }

    if (!csvText.trim()) {
      res.status(400).json({ error: 'Provide a CSV file or CSV text payload.' });
      return;
    }

    const rows = parseCsvRows(csvText);
    if (rows.length === 0) {
      res.status(400).json({ error: 'CSV must include header columns and at least one record row.' });
      return;
    }

    const imported = await withDbLock((db) => {
      let addedCount = 0;
      for (const row of rows) {
        const recordType = (row.record_type || row.type || 'student').toLowerCase() === 'teacher' ? 'teacher' : 'student';
        const identifier = (row.enrollment_number || row.employee_id || row.identifier || '').trim();
        const secondaryIdentifier = (row.roll_number || row.designation || row.secondary_identifier || '').trim();
        const fullName = (row.full_name || row.name || '').trim();
        const email = (row.email || '').trim().toLowerCase();
        const department = (row.department || 'Computer Science & Engineering').trim();
        const extraInfo = (row.extra_info || row.section || '').trim();

        if (!identifier || !fullName || !email) continue;
        if (db.collegeRecords.some((r) => r.identifier.toLowerCase() === identifier.toLowerCase())) continue;

        db.collegeRecords.push({
          id: makeId('rec'),
          recordType,
          identifier,
          secondaryIdentifier,
          fullName,
          email,
          department,
          extraInfo,
          createdAt: new Date().toISOString(),
        });
        addedCount++;
      }
      return addedCount;
    });

    res.json({ importedCount: imported, message: `Imported ${imported} official college records.` });
  } catch (err) {
    next(err);
  }
});

router.post('/reset-demo-data', async (_req, res, next) => {
  try {
    await resetDemoData();
    res.json({ ok: true, message: 'Campus demo catalog and official registry restored.' });
  } catch (err) {
    next(err);
  }
});

export default router;
