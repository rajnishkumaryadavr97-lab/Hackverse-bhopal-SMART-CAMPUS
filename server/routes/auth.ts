import { Router } from 'express';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { env } from '../config/env.ts';
import { getDb, makeId, withDbLock, type UserRecord } from '../config/store.ts';
import {
  adminProvisionSchema,
  loginSchema,
  studentRegisterSchema,
  teacherRegisterSchema,
  workerRegisterSchema,
} from '../validators/schemas.ts';
import {
  clearSessionCookie,
  requireAuth,
  setSessionCookie,
  signAuthToken,
  type AuthenticatedRequest,
} from '../middleware/auth.ts';
import { notifyUser, sendEmailIfConfigured } from '../services/emailService.ts';
import { generateQrDataUrl } from '../services/qrService.ts';

const router = Router();

function sanitizeUser(user: UserRecord) {
  const db = getDb();
  const studentProfile = user.role === 'student' ? db.studentProfiles.find((s) => s.userId === user.id) || null : null;
  const teacherProfile = user.role === 'teacher' ? db.teacherProfiles.find((t) => t.userId === user.id) || null : null;
  const workerProfile = user.role === 'worker' ? db.workerProfiles.find((w) => w.userId === user.id) || null : null;

  return {
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    role: user.role,
    verificationStatus: user.verificationStatus,
    emailVerified: user.emailVerified,
    department: user.department,
    createdAt: user.createdAt,
    studentProfile,
    teacherProfile,
    workerProfile,
  };
}

// Public status check: tells UI whether first-run admin provisioning is available and shares sample registry IDs (never passwords!)
router.get('/bootstrap-status', (_req, res) => {
  const db = getDb();
  const hasAdmin = db.users.some((u) => u.role === 'admin');
  res.json({
    needsAdminProvision: !hasAdmin,
    requiresPasscode: Boolean(env.adminProvisionPasscode),
    sampleStudentRecords: db.collegeRecords
      .filter((r) => r.recordType === 'student')
      .slice(0, 3)
      .map((r) => ({
        fullName: r.fullName,
        enrollmentNumber: r.identifier,
        rollNumber: r.secondaryIdentifier,
        email: r.email,
        department: r.department,
        extraInfo: r.extraInfo,
      })),
    sampleTeacherRecords: db.collegeRecords
      .filter((r) => r.recordType === 'teacher')
      .slice(0, 2)
      .map((r) => ({
        fullName: r.fullName,
        employeeId: r.identifier,
        designation: r.secondaryIdentifier,
        email: r.email,
        department: r.department,
      })),
  });
});

// Secure First-Run Admin Provisioning (locked once an admin exists unless ADMIN_PROVISION_PASSCODE is verified)
router.post('/admin-provision', async (req, res, next) => {
  try {
    const parsed = adminProvisionSchema.parse(req.body);
    const result = await withDbLock(async (db) => {
      const existingAdmin = db.users.find((u) => u.role === 'admin');
      if (env.adminProvisionPasscode) {
        if (parsed.passcode !== env.adminProvisionPasscode) {
          throw Object.assign(new Error('Invalid administrator provisioning passcode.'), { statusCode: 403 });
        }
      } else if (existingAdmin) {
        throw Object.assign(
          new Error('Initial administrator has already been provisioned. Sign in with an existing administrator account.'),
          { statusCode: 403 }
        );
      }

      if (db.users.some((u) => u.email === parsed.email)) {
        throw Object.assign(new Error('An account with this email already exists.'), { statusCode: 409 });
      }

      const passwordHash = await bcrypt.hash(parsed.password, 10);
      const now = new Date().toISOString();
      const user: UserRecord = {
        id: makeId('usr'),
        fullName: parsed.fullName,
        email: parsed.email,
        passwordHash,
        role: 'admin',
        verificationStatus: 'verified',
        emailVerified: true,
        department: 'Campus Administration',
        createdAt: now,
        updatedAt: now,
      };
      db.users.push(user);
      return user;
    });

    const token = signAuthToken({ userId: result.id, role: result.role, email: result.email });
    setSessionCookie(res, token, req);
    res.status(201).json({ token, user: sanitizeUser(result) });
  } catch (err) {
    next(err);
  }
});

// Student Registration
router.post('/register/student', async (req, res, next) => {
  try {
    const parsed = studentRegisterSchema.parse(req.body);

    const { user, matchedOfficialRecord } = await withDbLock(async (db) => {
      if (db.users.some((u) => u.email === parsed.email)) {
        throw Object.assign(new Error('An account with this college email already exists.'), { statusCode: 409 });
      }
      if (db.studentProfiles.some((s) => s.enrollmentNumber.toLowerCase() === parsed.enrollmentNumber.toLowerCase())) {
        throw Object.assign(new Error('Enrollment number is already registered.'), { statusCode: 409 });
      }
      if (db.studentProfiles.some((s) => s.rollNumber.toLowerCase() === parsed.rollNumber.toLowerCase())) {
        throw Object.assign(new Error('Roll number is already registered.'), { statusCode: 409 });
      }

      // Check against admin-managed official college records
      const officialRecord = db.collegeRecords.find(
        (r) =>
          r.recordType === 'student' &&
          r.identifier.toLowerCase() === parsed.enrollmentNumber.toLowerCase() &&
          r.secondaryIdentifier.toLowerCase() === parsed.rollNumber.toLowerCase()
      );

      const passwordHash = await bcrypt.hash(parsed.password, 10);
      const now = new Date().toISOString();
      const verificationStatus = officialRecord ? 'verified' : 'pending';

      const newUser: UserRecord = {
        id: makeId('usr'),
        fullName: parsed.fullName,
        email: parsed.email,
        passwordHash,
        role: 'student',
        verificationStatus,
        emailVerified: Boolean(officialRecord),
        department: parsed.department,
        createdAt: now,
        updatedAt: now,
      };
      db.users.push(newUser);
      db.studentProfiles.push({
        id: makeId('stu'),
        userId: newUser.id,
        enrollmentNumber: parsed.enrollmentNumber.toUpperCase(),
        rollNumber: parsed.rollNumber.toUpperCase(),
        department: parsed.department,
        section: parsed.section.toUpperCase(),
        academicYear: parsed.academicYear,
        interests: ['AI & Computing', 'Campus Events'],
        createdAt: now,
      });

      return { user: newUser, matchedOfficialRecord: Boolean(officialRecord) };
    });

    await notifyUser({
      userId: user.id,
      email: user.email,
      title: matchedOfficialRecord ? 'Student Account Verified' : 'Student Registration Pending Review',
      message: matchedOfficialRecord
        ? 'Your enrollment details matched official college records. Full CampusOne AI access is active.'
        : 'Your student account was created and is awaiting administrator verification against official college records.',
      type: 'account',
      link: '/dashboard',
      sendEmail: true,
    });

    const token = signAuthToken({ userId: user.id, role: user.role, email: user.email });
    setSessionCookie(res, token, req);
    res.status(201).json({ token, user: sanitizeUser(user), matchedOfficialRecord });
  } catch (err) {
    next(err);
  }
});

// Teacher Registration
router.post('/register/teacher', async (req, res, next) => {
  try {
    const parsed = teacherRegisterSchema.parse(req.body);

    const { user, matchedOfficialRecord } = await withDbLock(async (db) => {
      if (db.users.some((u) => u.email === parsed.email)) {
        throw Object.assign(new Error('An account with this college email already exists.'), { statusCode: 409 });
      }
      if (db.teacherProfiles.some((t) => t.employeeId.toLowerCase() === parsed.employeeId.toLowerCase())) {
        throw Object.assign(new Error('Employee ID is already registered.'), { statusCode: 409 });
      }

      const officialRecord = db.collegeRecords.find(
        (r) =>
          r.recordType === 'teacher' &&
          r.identifier.toLowerCase() === parsed.employeeId.toLowerCase() &&
          r.email.toLowerCase() === parsed.email.toLowerCase()
      );

      const passwordHash = await bcrypt.hash(parsed.password, 10);
      const now = new Date().toISOString();
      // Teachers require official record match OR admin approval before privileged access
      const verificationStatus = officialRecord ? 'verified' : 'pending';

      const newUser: UserRecord = {
        id: makeId('usr'),
        fullName: parsed.fullName,
        email: parsed.email,
        passwordHash,
        role: 'teacher',
        verificationStatus,
        emailVerified: Boolean(officialRecord),
        department: parsed.department,
        createdAt: now,
        updatedAt: now,
      };
      db.users.push(newUser);
      db.teacherProfiles.push({
        id: makeId('tch'),
        userId: newUser.id,
        employeeId: parsed.employeeId.toUpperCase(),
        department: parsed.department,
        designation: parsed.designation,
        officeLocation: officialRecord?.extraInfo || `${parsed.department} Faculty Wing`,
        createdAt: now,
      });

      return { user: newUser, matchedOfficialRecord: Boolean(officialRecord) };
    });

    await notifyUser({
      userId: user.id,
      email: user.email,
      title: matchedOfficialRecord ? 'Faculty Account Verified' : 'Faculty Account Pending Approval',
      message: matchedOfficialRecord
        ? 'Your Employee ID was verified against official faculty records.'
        : 'Your faculty registration is queued for administrator approval before publishing announcements or events.',
      type: 'account',
      link: '/dashboard',
    });

    const token = signAuthToken({ userId: user.id, role: user.role, email: user.email });
    setSessionCookie(res, token, req);
    res.status(201).json({ token, user: sanitizeUser(user), matchedOfficialRecord });
  } catch (err) {
    next(err);
  }
});

// Campus Worker Registration (always requires administrator approval)
router.post('/register/worker', async (req, res, next) => {
  try {
    const parsed = workerRegisterSchema.parse(req.body);

    const user = await withDbLock(async (db) => {
      if (db.users.some((u) => u.email === parsed.email)) {
        throw Object.assign(new Error('An account with this email already exists.'), { statusCode: 409 });
      }
      if (db.workerProfiles.some((w) => w.workerId.toLowerCase() === parsed.workerId.toLowerCase())) {
        throw Object.assign(new Error('Worker ID is already registered.'), { statusCode: 409 });
      }

      const passwordHash = await bcrypt.hash(parsed.password, 10);
      const now = new Date().toISOString();

      const newUser: UserRecord = {
        id: makeId('usr'),
        fullName: parsed.fullName,
        email: parsed.email,
        passwordHash,
        role: 'worker',
        verificationStatus: 'pending',
        emailVerified: false,
        department: parsed.assignedArea,
        createdAt: now,
        updatedAt: now,
      };
      db.users.push(newUser);
      db.workerProfiles.push({
        id: makeId('wrk'),
        userId: newUser.id,
        workerId: parsed.workerId.toUpperCase(),
        assignedArea: parsed.assignedArea,
        workCategory: parsed.workCategory,
        mobileNumber: parsed.mobileNumber,
        createdAt: now,
      });
      return newUser;
    });

    await notifyUser({
      userId: user.id,
      title: 'Staff Registration Submitted',
      message: 'Your campus staff account is pending administrator verification.',
      type: 'account',
      link: '/dashboard',
    });

    const token = signAuthToken({ userId: user.id, role: user.role, email: user.email });
    setSessionCookie(res, token, req);
    res.status(201).json({ token, user: sanitizeUser(user) });
  } catch (err) {
    next(err);
  }
});

// Login
router.post('/login', async (req, res, next) => {
  try {
    const parsed = loginSchema.parse(req.body);
    const db = getDb();
    const user = db.users.find((u) => u.email === parsed.email);
    if (!user) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const ok = await bcrypt.compare(parsed.password, user.passwordHash);
    if (!ok) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    if (user.verificationStatus === 'suspended' || user.verificationStatus === 'rejected') {
      res.status(403).json({ error: `Account is ${user.verificationStatus}. Contact campus administration.` });
      return;
    }

    const token = signAuthToken({ userId: user.id, role: user.role, email: user.email });
    setSessionCookie(res, token, req);
    res.json({ token, user: sanitizeUser(user) });
  } catch (err) {
    next(err);
  }
});

// Hydrate session from HttpOnly cookie or Bearer token
router.get('/me', requireAuth, async (req: AuthenticatedRequest, res) => {
  const user = req.user!;
  const freshToken = signAuthToken({ userId: user.id, role: user.role, email: user.email });
  let digitalIdQr = '';
  if (user.role === 'student') {
    const db = getDb();
    const profile = db.studentProfiles.find((s) => s.userId === user.id);
    digitalIdQr = await generateQrDataUrl(
      JSON.stringify({ type: 'CAMPUSONE_STUDENT_ID', userId: user.id, enrollment: profile?.enrollmentNumber || '' })
    );
  }
  res.json({ token: freshToken, user: sanitizeUser(user), digitalIdQr });
});

router.post('/logout', (req, res) => {
  clearSessionCookie(res, req);
  res.json({ ok: true });
});

// Forgot / Reset Password flow
router.post('/forgot-password', async (req, res, next) => {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    if (!email) {
      res.status(400).json({ error: 'Email is required.' });
      return;
    }

    let resetCodeForEmail = '';
    await withDbLock((db) => {
      const user = db.users.find((u) => u.email === email);
      if (user) {
        const rawCode = crypto.randomInt(100000, 999999).toString();
        resetCodeForEmail = rawCode;
        user.resetTokenHash = crypto.createHash('sha256').update(rawCode).digest('hex');
        user.resetTokenExpiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();
      }
    });

    if (resetCodeForEmail) {
      await sendEmailIfConfigured(
        email,
        '[CampusOne AI] Password Reset Code',
        `Your CampusOne AI password reset verification code is: ${resetCodeForEmail} (expires in 15 minutes).`
      );
    }

    res.json({
      message: 'If an account matches that email, a 6-digit password reset code has been dispatched via configured mail.',
    });
  } catch (err) {
    next(err);
  }
});

router.post('/reset-password', async (req, res, next) => {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const code = String(req.body?.code || '').trim();
    const newPassword = String(req.body?.newPassword || '');
    if (!email || !code || newPassword.length < 8) {
      res.status(400).json({ error: 'Email, reset code, and a new password (min 8 characters) are required.' });
      return;
    }

    const codeHash = crypto.createHash('sha256').update(code).digest('hex');
    await withDbLock(async (db) => {
      const user = db.users.find((u) => u.email === email);
      if (!user || !user.resetTokenHash || !user.resetTokenExpiresAt) {
        throw Object.assign(new Error('Invalid or expired reset code.'), { statusCode: 400 });
      }
      if (user.resetTokenHash !== codeHash || new Date(user.resetTokenExpiresAt).getTime() < Date.now()) {
        throw Object.assign(new Error('Invalid or expired reset code.'), { statusCode: 400 });
      }
      user.passwordHash = await bcrypt.hash(newPassword, 10);
      user.resetTokenHash = null;
      user.resetTokenExpiresAt = null;
      user.updatedAt = new Date().toISOString();
    });

    res.json({ message: 'Password updated successfully. You may now sign in.' });
  } catch (err) {
    next(err);
  }
});

export default router;
