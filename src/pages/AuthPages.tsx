import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, KeyRound, Moon, ShieldAlert, Sun, UserCheck } from 'lucide-react';
import { api, extractApiError } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { BrandLogo } from '../components/BrandLogo';
import type { User } from '../types';

interface BootstrapStatus {
  needsAdminProvision: boolean;
  requiresPasscode: boolean;
  sampleStudentRecords: Array<{
    fullName: string;
    enrollmentNumber: string;
    rollNumber: string;
    email: string;
    department: string;
    extraInfo: string;
  }>;
  sampleTeacherRecords: Array<{
    fullName: string;
    employeeId: string;
    designation: string;
    email: string;
    department: string;
  }>;
}

export function LoginPage() {
  const { setSession, theme, toggleTheme } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState<'login' | 'forgot' | 'admin_provision'>('login');
  const [bootstrap, setBootstrap] = useState<BootstrapStatus | null>(null);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [adminName, setAdminName] = useState('Campus Administrator');
  const [passcode, setPasscode] = useState('');
  const [resetCode, setResetCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [resetStep, setResetStep] = useState<'request' | 'confirm'>('request');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  useEffect(() => {
    api
      .get<BootstrapStatus>('/auth/bootstrap-status')
      .then((res) => {
        setBootstrap(res.data);
      })
      .catch(() => undefined);
  }, []);

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await api.post<{ token: string; user: User }>('/auth/login', { email, password });
      await setSession(res.data.token, res.data.user);
      navigate('/dashboard');
    } catch (err) {
      setError(extractApiError(err, 'Invalid credentials.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleAdminProvision = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await api.post<{ token: string; user: User }>('/auth/admin-provision', {
        fullName: adminName,
        email,
        password,
        passcode,
      });
      await setSession(res.data.token, res.data.user);
      navigate('/admin');
    } catch (err) {
      setError(extractApiError(err, 'Failed to provision administrator.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');
    setSubmitting(true);
    try {
      if (resetStep === 'request') {
        const res = await api.post<{ message: string }>('/auth/forgot-password', { email });
        setInfo(res.data.message);
        setResetStep('confirm');
      } else {
        const res = await api.post<{ message: string }>('/auth/reset-password', {
          email,
          code: resetCode,
          newPassword,
        });
        setInfo(res.data.message);
        setMode('login');
        setResetStep('request');
      }
    } catch (err) {
      setError(extractApiError(err, 'Unable to process password reset.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col justify-between p-6">
      <div className="max-w-5xl w-full mx-auto flex items-center justify-between gap-4">
        <Link to="/" className="inline-flex items-center gap-3 text-sm font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white">
          <BrandLogo size="sm" />
          <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">|</span>
          <span className="inline-flex items-center gap-1.5">
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Home</span>
          </span>
        </Link>
        <button
          onClick={toggleTheme}
          aria-label="Toggle color theme"
          className="p-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200"
        >
          {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>
      </div>

      <div className="max-w-md w-full mx-auto my-8 space-y-6">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 space-y-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
                {mode === 'login' ? 'Sign in to CampusOne AI' : mode === 'forgot' ? 'Reset Password' : 'First-Run Admin Setup'}
              </h1>
              <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
                {mode === 'login'
                  ? 'Access your role-based campus workspace.'
                  : mode === 'forgot'
                  ? 'Request a 6-digit verification code to reset your password.'
                  : 'Claim the initial administrator account for this CampusOne AI instance.'}
              </p>
            </div>
            <BrandLogo size="lg" showText={false} />
          </div>

          {bootstrap?.needsAdminProvision && mode !== 'admin_provision' && (
            <div className="p-4 rounded-lg bg-cyan-50 dark:bg-cyan-950/40 border border-cyan-200 dark:border-cyan-900 space-y-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-cyan-900 dark:text-cyan-200">
                <ShieldAlert className="w-4 h-4 shrink-0" />
                <span>Initial Administrator Setup Available</span>
              </div>
              <p className="text-xs text-cyan-800 dark:text-cyan-300">
                No administrator has been provisioned yet. Set up the first admin account to approve staff, import CSV records, and manage campus operations.
              </p>
              <button
                type="button"
                onClick={() => {
                  setError('');
                  setMode('admin_provision');
                }}
                className="text-xs font-semibold text-cyan-700 dark:text-cyan-300 underline"
              >
                Provision First Administrator →
              </button>
            </div>
          )}

          {error && (
            <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
              {error}
            </div>
          )}
          {info && (
            <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-xs text-emerald-700 dark:text-emerald-300">
              {info}
            </div>
          )}

          {mode === 'login' && (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">College Email</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@campusone.edu"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Password</label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500"
                />
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 px-4 rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-cyan-600 dark:hover:bg-cyan-500 text-white text-sm font-semibold transition-colors disabled:opacity-60"
              >
                {submitting ? 'Signing in...' : 'Sign In'}
              </button>
              <div className="flex items-center justify-between text-xs pt-2">
                <button type="button" onClick={() => setMode('forgot')} className="text-slate-600 dark:text-slate-400 hover:underline">
                  Forgot password?
                </button>
                <Link to="/register" className="font-semibold text-cyan-700 dark:text-cyan-400 hover:underline">
                  Create an account
                </Link>
              </div>
            </form>
          )}

          {mode === 'admin_provision' && (
            <form onSubmit={handleAdminProvision} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Administrator Name</label>
                <input
                  type="text"
                  required
                  value={adminName}
                  onChange={(e) => setAdminName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Admin Email</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@campusone.edu"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Choose Password (min 8 chars)</label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                />
              </div>
              {bootstrap?.requiresPasscode && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Server Provision Passcode</label>
                  <input
                    type="password"
                    required
                    value={passcode}
                    onChange={(e) => setPasscode(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                  />
                </div>
              )}
              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 px-4 rounded-lg bg-cyan-600 hover:bg-cyan-700 text-white text-sm font-semibold"
              >
                {submitting ? 'Provisioning...' : 'Create Administrator Account'}
              </button>
              <button
                type="button"
                onClick={() => setMode('login')}
                className="w-full text-xs text-slate-600 dark:text-slate-400 hover:underline"
              >
                Back to Sign In
              </button>
            </form>
          )}

          {mode === 'forgot' && (
            <form onSubmit={handleForgotSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Registered Email</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                />
              </div>
              {resetStep === 'confirm' && (
                <>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">6-Digit Code</label>
                    <input
                      type="text"
                      required
                      value={resetCode}
                      onChange={(e) => setResetCode(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">New Password</label>
                    <input
                      type="password"
                      required
                      minLength={8}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                    />
                  </div>
                </>
              )}
              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 px-4 rounded-lg bg-slate-900 dark:bg-cyan-600 text-white text-sm font-semibold inline-flex items-center justify-center gap-2"
              >
                <KeyRound className="w-4 h-4" />
                <span>{resetStep === 'request' ? 'Send Reset Code' : 'Update Password'}</span>
              </button>
              <button
                type="button"
                onClick={() => setMode('login')}
                className="w-full text-xs text-slate-600 dark:text-slate-400 hover:underline"
              >
                Back to Sign In
              </button>
            </form>
          )}
        </div>
      </div>

      <p className="text-center text-xs text-slate-500">CampusOne AI · Role-Verified Campus Access</p>
    </div>
  );
}

export function RegisterPage() {
  const { setSession, theme, toggleTheme } = useAuth();
  const navigate = useNavigate();
  const [roleTab, setRoleTab] = useState<'student' | 'teacher' | 'worker'>('student');
  const [bootstrap, setBootstrap] = useState<BootstrapStatus | null>(null);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Student fields
  const [sName, setSName] = useState('');
  const [enrollmentNumber, setEnrollmentNumber] = useState('');
  const [rollNumber, setRollNumber] = useState('');
  const [sDept, setSDept] = useState('Computer Science & Engineering');
  const [section, setSection] = useState('A');
  const [academicYear, setAcademicYear] = useState('3rd Year');
  const [sEmail, setSEmail] = useState('');
  const [sPass, setSPass] = useState('');
  const [sConfirm, setSConfirm] = useState('');

  // Teacher fields
  const [tName, setTName] = useState('');
  const [employeeId, setEmployeeId] = useState('');
  const [tDept, setTDept] = useState('Computer Science & Engineering');
  const [designation, setDesignation] = useState('Associate Professor');
  const [tEmail, setTEmail] = useState('');
  const [tPass, setTPass] = useState('');
  const [tConfirm, setTConfirm] = useState('');

  // Worker fields
  const [wName, setWName] = useState('');
  const [workerId, setWorkerId] = useState('');
  const [assignedArea, setAssignedArea] = useState('Smart Canteen & Atrium');
  const [workCategory, setWorkCategory] = useState<'canteen' | 'library' | 'maintenance' | 'electricity' | 'water' | 'cleanliness' | 'it' | 'general'>('canteen');
  const [mobileNumber, setMobileNumber] = useState('');
  const [wEmail, setWEmail] = useState('');
  const [wPass, setWPass] = useState('');

  useEffect(() => {
    api
      .get<BootstrapStatus>('/auth/bootstrap-status')
      .then((res) => setBootstrap(res.data))
      .catch(() => undefined);
  }, []);

  const fillSampleStudent = (rec: BootstrapStatus['sampleStudentRecords'][0]) => {
    setSName(rec.fullName);
    setEnrollmentNumber(rec.enrollmentNumber);
    setRollNumber(rec.rollNumber);
    setSDept(rec.department);
    setSEmail(rec.email);
  };

  const fillSampleTeacher = (rec: BootstrapStatus['sampleTeacherRecords'][0]) => {
    setTName(rec.fullName);
    setEmployeeId(rec.employeeId);
    setDesignation(rec.designation);
    setTDept(rec.department);
    setTEmail(rec.email);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      if (roleTab === 'student') {
        const res = await api.post<{ token: string; user: User }>('/auth/register/student', {
          fullName: sName,
          enrollmentNumber,
          rollNumber,
          department: sDept,
          section,
          academicYear,
          email: sEmail,
          password: sPass,
          confirmPassword: sConfirm,
        });
        await setSession(res.data.token, res.data.user);
      } else if (roleTab === 'teacher') {
        const res = await api.post<{ token: string; user: User }>('/auth/register/teacher', {
          fullName: tName,
          employeeId,
          department: tDept,
          designation,
          email: tEmail,
          password: tPass,
          confirmPassword: tConfirm,
        });
        await setSession(res.data.token, res.data.user);
      } else {
        const res = await api.post<{ token: string; user: User }>('/auth/register/worker', {
          fullName: wName,
          workerId,
          assignedArea,
          workCategory,
          mobileNumber,
          email: wEmail,
          password: wPass,
        });
        await setSession(res.data.token, res.data.user);
      }
      navigate('/dashboard');
    } catch (err) {
      setError(extractApiError(err, 'Registration failed.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 p-6">
      <div className="max-w-5xl mx-auto flex items-center justify-between mb-6 gap-4">
        <Link to="/" className="inline-flex items-center gap-3 text-sm font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white">
          <BrandLogo size="sm" />
          <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">|</span>
          <span className="inline-flex items-center gap-1.5">
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Home</span>
          </span>
        </Link>
        <div className="flex items-center gap-3">
          <button
            onClick={toggleTheme}
            aria-label="Toggle color theme"
            className="p-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
          <Link to="/login" className="text-sm font-semibold text-cyan-700 dark:text-cyan-400 hover:underline whitespace-nowrap">
            Already registered? Sign In
          </Link>
        </div>
      </div>

      <div className="max-w-2xl mx-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 space-y-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">Create CampusOne Account</h1>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
              Select your campus role. Student and faculty records matching the official college registry are verified automatically; others await admin approval.
            </p>
          </div>
          <BrandLogo size="lg" showText={false} className="hidden sm:inline-flex" />
        </div>

        {/* Segmented Role Tabs */}
        <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
          {(
            [
              { id: 'student', label: 'Student' },
              { id: 'teacher', label: 'Teacher' },
              { id: 'worker', label: 'Campus Worker' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setRoleTab(t.id);
                setError('');
              }}
              className={`py-2 px-3 rounded-md text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap ${
                roleTab === t.id
                  ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Helper: Sample Official Registry Records for Hackathon Demo */}
        {roleTab === 'student' && bootstrap?.sampleStudentRecords.length ? (
          <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2">
            <p className="text-xs font-medium text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
              <UserCheck className="w-3.5 h-3.5 text-cyan-600" />
              <span>Demo Official Student Registry (click to pre-fill verified details, then set your password):</span>
            </p>
            <div className="flex flex-wrap gap-2">
              {bootstrap.sampleStudentRecords.map((rec) => (
                <button
                  key={rec.enrollmentNumber}
                  type="button"
                  onClick={() => fillSampleStudent(rec)}
                  className="px-2.5 py-1.5 rounded-md text-xs font-mono border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-cyan-500 transition-colors"
                >
                  {rec.fullName} · {rec.enrollmentNumber}
                </button>
              ))}
            </div>
          </div>
        ) : null}

        {roleTab === 'teacher' && bootstrap?.sampleTeacherRecords.length ? (
          <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2">
            <p className="text-xs font-medium text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
              <UserCheck className="w-3.5 h-3.5 text-cyan-600" />
              <span>Demo Official Faculty Registry (click to pre-fill):</span>
            </p>
            <div className="flex flex-wrap gap-2">
              {bootstrap.sampleTeacherRecords.map((rec) => (
                <button
                  key={rec.employeeId}
                  type="button"
                  onClick={() => fillSampleTeacher(rec)}
                  className="px-2.5 py-1.5 rounded-md text-xs font-mono border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-cyan-500 transition-colors"
                >
                  {rec.fullName} · {rec.employeeId}
                </button>
              ))}
            </div>
          </div>
        ) : null}

        {error && (
          <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {roleTab === 'student' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium mb-1">Full Name</label>
                <input
                  required
                  value={sName}
                  onChange={(e) => setSName(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Enrollment Number</label>
                <input
                  required
                  value={enrollmentNumber}
                  onChange={(e) => setEnrollmentNumber(e.target.value)}
                  placeholder="CS2026001"
                  className="w-full px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Roll Number</label>
                <input
                  required
                  value={rollNumber}
                  onChange={(e) => setRollNumber(e.target.value)}
                  placeholder="26CS101"
                  className="w-full px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Department</label>
                <select
                  value={sDept}
                  onChange={(e) => setSDept(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                >
                  <option>Computer Science & Engineering</option>
                  <option>Electronics & Communication</option>
                  <option>Mechanical Engineering</option>
                  <option>Management & Innovation</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium mb-1">Section</label>
                  <input
                    required
                    value={section}
                    onChange={(e) => setSection(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Academic Year</label>
                  <select
                    value={academicYear}
                    onChange={(e) => setAcademicYear(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                  >
                    <option>1st Year</option>
                    <option>2nd Year</option>
                    <option>3rd Year</option>
                    <option>4th Year</option>
                  </select>
                </div>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium mb-1">College Email</label>
                <input
                  type="email"
                  required
                  value={sEmail}
                  onChange={(e) => setSEmail(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Password (min 8 chars)</label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={sPass}
                  onChange={(e) => setSPass(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Confirm Password</label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={sConfirm}
                  onChange={(e) => setSConfirm(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                />
              </div>
            </div>
          )}

          {roleTab === 'teacher' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium mb-1">Full Name</label>
                <input
                  required
                  value={tName}
                  onChange={(e) => setTName(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Employee ID</label>
                <input
                  required
                  value={employeeId}
                  onChange={(e) => setEmployeeId(e.target.value)}
                  placeholder="EMP-CSE-104"
                  className="w-full px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Designation</label>
                <input
                  required
                  value={designation}
                  onChange={(e) => setDesignation(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium mb-1">Department</label>
                <select
                  value={tDept}
                  onChange={(e) => setTDept(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                >
                  <option>Computer Science & Engineering</option>
                  <option>Electronics & Communication</option>
                  <option>Mechanical Engineering</option>
                  <option>Management & Innovation</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium mb-1">College Email</label>
                <input
                  type="email"
                  required
                  value={tEmail}
                  onChange={(e) => setTEmail(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Password</label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={tPass}
                  onChange={(e) => setTPass(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Confirm Password</label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={tConfirm}
                  onChange={(e) => setTConfirm(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                />
              </div>
            </div>
          )}

          {roleTab === 'worker' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium mb-1">Full Name</label>
                <input
                  required
                  value={wName}
                  onChange={(e) => setWName(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Worker ID</label>
                <input
                  required
                  value={workerId}
                  onChange={(e) => setWorkerId(e.target.value)}
                  placeholder="WRK-CAN-07"
                  className="w-full px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Work Category</label>
                <select
                  value={workCategory}
                  onChange={(e) => setWorkCategory(e.target.value as typeof workCategory)}
                  className="w-full px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                >
                  <option value="canteen">Canteen Kitchen Staff</option>
                  <option value="library">Library Operations</option>
                  <option value="maintenance">Classroom Maintenance</option>
                  <option value="electricity">Electrical Services</option>
                  <option value="water">Plumbing & Water</option>
                  <option value="cleanliness">Campus Cleanliness</option>
                  <option value="it">IT & Network Support</option>
                  <option value="general">General Campus Staff</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Department / Assigned Area</label>
                <input
                  required
                  value={assignedArea}
                  onChange={(e) => setAssignedArea(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Mobile Number</label>
                <input
                  required
                  value={mobileNumber}
                  onChange={(e) => setMobileNumber(e.target.value)}
                  placeholder="+1 555-0192"
                  className="w-full px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Email</label>
                <input
                  type="email"
                  required
                  value={wEmail}
                  onChange={(e) => setWEmail(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Password (min 8 chars)</label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={wPass}
                  onChange={(e) => setWPass(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                />
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 px-4 rounded-lg bg-cyan-600 hover:bg-cyan-700 text-white text-sm font-semibold transition-colors disabled:opacity-60"
          >
            {submitting ? 'Creating Account...' : `Register as ${roleTab === 'worker' ? 'Campus Worker' : roleTab.charAt(0).toUpperCase() + roleTab.slice(1)}`}
          </button>
        </form>
      </div>
    </div>
  );
}
