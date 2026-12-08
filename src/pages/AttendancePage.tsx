import { useEffect, useState, type FormEvent } from 'react';
import { BarChart3, CheckCircle2, Plus, XCircle } from 'lucide-react';
import { api, extractApiError } from '../lib/api';
import { getSocket } from '../lib/socket';
import { useAuth } from '../context/AuthContext';
import { AppLayout } from '../components/AppLayout';
import type { AttendanceItem, AttendanceSummary, StudentDirectoryEntry } from '../types';

export function AttendancePage() {
  const { user } = useAuth();
  const [records, setRecords] = useState<AttendanceItem[]>([]);
  const [summary, setSummary] = useState<AttendanceSummary>({
    totalAttended: 0,
    totalClasses: 0,
    percentage: 0,
    status: 'Safe',
  });
  const [students, setStudents] = useState<StudentDirectoryEntry[]>([]);
  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [subjectCode, setSubjectCode] = useState('');
  const [subjectName, setSubjectName] = useState('');
  const [markStatus, setMarkStatus] = useState<'present' | 'absent'>('present');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  const isFacultyOrAdmin = user?.role === 'teacher' || user?.role === 'admin';
  const canMark = isFacultyOrAdmin && user?.verificationStatus === 'verified';

  const loadAttendance = async (studentIdOverride?: string) => {
    setError('');
    try {
      const targetId = studentIdOverride ?? selectedStudentId;
      const query = targetId ? `?studentUserId=${encodeURIComponent(targetId)}` : '';
      const res = await api.get<{
        records: AttendanceItem[];
        summary: AttendanceSummary;
        students: StudentDirectoryEntry[];
        selectedStudentId?: string;
      }>(`/attendance${query}`);
      setRecords(res.data.records);
      setSummary(res.data.summary);
      setStudents(res.data.students || []);
      if (!targetId && res.data.selectedStudentId) {
        setSelectedStudentId(res.data.selectedStudentId);
      }
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAttendance();
    const sock = getSocket();
    if (sock) {
      const onUpdate = () => void loadAttendance();
      sock.on('attendance:updated', onUpdate);
      return () => {
        sock.off('attendance:updated', onUpdate);
      };
    }
  }, []);

  const handleQuickMark = async (code: string, name: string, status: 'present' | 'absent') => {
    if (!selectedStudentId) return;
    setSaving(true);
    setError('');
    setFeedback('');
    try {
      const res = await api.post<{ records: AttendanceItem[]; summary: AttendanceSummary }>('/attendance/mark', {
        studentUserId: selectedStudentId,
        subjectCode: code,
        subjectName: name,
        status,
      });
      setRecords(res.data.records);
      setSummary(res.data.summary);
      setFeedback(`Marked ${status.toUpperCase()} for ${code}.`);
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setSaving(false);
    }
  };

  const handleAddAndMark = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedStudentId) {
      setError('Select a registered student first.');
      return;
    }
    await handleQuickMark(subjectCode, subjectName || subjectCode, markStatus);
    setSubjectCode('');
    setSubjectName('');
  };

  const getAttendanceGuidance = (attended: number, total: number) => {
    if (total === 0) return 'No classes recorded yet';
    const pct = (attended / total) * 100;
    if (pct >= 75) {
      const canMiss = Math.floor(attended / 0.75 - total);
      return canMiss > 0 ? `On track · Can miss ${canMiss} more class${canMiss === 1 ? '' : 'es'}` : 'On track · Exactly at 75% threshold';
    }
    const needed = Math.ceil((0.75 * total - attended) / 0.25);
    return `Action needed · Attend next ${Math.max(1, needed)} consecutive class${needed === 1 ? '' : 'es'} for 75%`;
  };

  return (
    <AppLayout title="Attendance Tracker">
      <div className="space-y-6">
        {/* Overall Percentage Summary */}
        <div className="p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-medium text-cyan-700 dark:text-cyan-400">
              <BarChart3 className="w-4 h-4" />
              <span>Overall Semester Attendance</span>
            </div>
            <div className="flex items-baseline gap-3">
              <span className="font-mono text-4xl font-bold tabular-nums text-slate-900 dark:text-white">
                {loading ? '—' : `${summary.percentage}%`}
              </span>
              <span
                className={`text-xs font-semibold ${
                  summary.status === 'Safe' ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-700 dark:text-amber-400'
                }`}
              >
                {summary.status === 'Safe' ? 'Eligible (>= 75% required)' : 'Below 75% threshold'}
              </span>
            </div>
            <p className="text-xs text-slate-500 font-mono tabular-nums">
              {summary.totalAttended} attended out of {summary.totalClasses} total sessions
            </p>
          </div>

          <div className="w-full md:w-80 space-y-2">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>Progress toward 75% requirement</span>
              <span className="font-mono tabular-nums">{summary.percentage}%</span>
            </div>
            <div className="h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all ${
                  summary.percentage >= 75 ? 'bg-emerald-600' : 'bg-amber-500'
                }`}
                style={{ width: `${Math.min(100, summary.percentage)}%` }}
              />
            </div>
          </div>
        </div>

        {/* Teacher / Admin Attendance Marking Controls */}
        {isFacultyOrAdmin && (
          <div className="p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="font-display font-bold text-base">Faculty Attendance Console</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Select a registered student to inspect or mark subject-wise attendance.
                </p>
              </div>
              <select
                value={selectedStudentId}
                onChange={(e) => {
                  setSelectedStudentId(e.target.value);
                  void loadAttendance(e.target.value);
                }}
                className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm min-w-[240px]"
              >
                {students.length === 0 ? (
                  <option value="template_default">Baseline Curriculum Preview (No Students Yet)</option>
                ) : (
                  students.map((st) => (
                    <option key={st.id} value={st.id}>
                      {st.fullName} ({st.enrollmentNumber || st.department})
                    </option>
                  ))
                )}
              </select>
            </div>

            {canMark && students.length > 0 && (
              <form onSubmit={handleAddAndMark} className="grid grid-cols-1 sm:grid-cols-4 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                <input
                  required
                  placeholder="Subject Code (e.g. CS-402)"
                  value={subjectCode}
                  onChange={(e) => setSubjectCode(e.target.value)}
                  className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                />
                <input
                  required
                  placeholder="Subject Name"
                  value={subjectName}
                  onChange={(e) => setSubjectName(e.target.value)}
                  className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                />
                <select
                  value={markStatus}
                  onChange={(e) => setMarkStatus(e.target.value as 'present' | 'absent')}
                  className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                >
                  <option value="present">Mark Present</option>
                  <option value="absent">Mark Absent</option>
                </select>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 dark:bg-cyan-600 text-white text-xs font-semibold whitespace-nowrap disabled:opacity-60"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Record Session</span>
                </button>
              </form>
            )}
          </div>
        )}

        {feedback && <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">{feedback}</p>}
        {error && <p className="text-xs font-medium text-red-600">{error}</p>}

        {/* Subject-Wise Breakdown */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {records.map((rec) => {
            const pct = rec.totalClasses > 0 ? Math.round((rec.attendedClasses / rec.totalClasses) * 1000) / 10 : 0;
            const safe = pct >= 75;
            return (
              <div
                key={rec.id}
                className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-mono text-slate-500">
                      {rec.subjectCode} · {rec.facultyName}
                    </p>
                    <h3 className="font-display font-bold text-base text-slate-900 dark:text-white mt-0.5">
                      {rec.subjectName}
                    </h3>
                  </div>
                  <span
                    className={`font-mono text-xl font-bold tabular-nums ${
                      safe ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-700 dark:text-amber-400'
                    }`}
                  >
                    {pct}%
                  </span>
                </div>

                <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${safe ? 'bg-emerald-600' : 'bg-amber-500'}`}
                    style={{ width: `${Math.min(100, pct)}%` }}
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                  <span className="font-mono tabular-nums">
                    {rec.attendedClasses} / {rec.totalClasses} classes
                  </span>
                  <span>{getAttendanceGuidance(rec.attendedClasses, rec.totalClasses)}</span>
                </div>

                {canMark && students.length > 0 && (
                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center gap-2">
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void handleQuickMark(rec.subjectCode, rec.subjectName, 'present')}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold whitespace-nowrap"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Present</span>
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void handleQuickMark(rec.subjectCode, rec.subjectName, 'absent')}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold whitespace-nowrap"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      <span>Absent</span>
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </AppLayout>
  );
}
