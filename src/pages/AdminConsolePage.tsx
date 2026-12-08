import { useEffect, useState, type FormEvent } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Check, RefreshCw, Upload, XCircle } from 'lucide-react';
import { api, extractApiError } from '../lib/api';
import { AppLayout } from '../components/AppLayout';
import type { User } from '../types';

interface AdminOverviewData {
  stats: Record<string, number>;
  users: User[];
  departments: Array<{ id: string; code: string; name: string; headOfDepartment: string; building: string }>;
  collegeRecords: Array<{
    id: string;
    recordType: string;
    identifier: string;
    secondaryIdentifier: string;
    fullName: string;
    email: string;
    department: string;
  }>;
  complaintsByCategory: Array<{ category: string; count: number }>;
}

export function AdminConsolePage() {
  const [data, setData] = useState<AdminOverviewData | null>(null);
  const [tab, setTab] = useState<'users' | 'records' | 'departments' | 'analytics'>('users');
  const [csvText, setCsvText] = useState(
    'record_type,identifier,secondary_identifier,full_name,email,department,extra_info\nstudent,CS2026099,26CS199,Kabir Mehta,kabir.mehta@campusone.edu,Computer Science & Engineering,Section B · 2nd Year'
  );
  const [deptCode, setDeptCode] = useState('');
  const [deptName, setDeptName] = useState('');
  const [deptHod, setDeptHod] = useState('');
  const [deptBldg, setDeptBldg] = useState('');
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  const load = async () => {
    try {
      const res = await api.get<AdminOverviewData>('/admin/overview');
      setData(res.data);
    } catch (err) {
      setError(extractApiError(err, 'Failed to load admin overview.'));
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const updateUserStatus = async (userId: string, status: 'verified' | 'rejected' | 'suspended') => {
    setError('');
    setFeedback('');
    try {
      await api.patch(`/admin/users/${userId}/status`, { status });
      setFeedback(`Updated user status to ${status}.`);
      await load();
    } catch (err) {
      setError(extractApiError(err));
    }
  };

  const handleImportCsv = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setFeedback('');
    try {
      const res = await api.post<{ message: string }>('/admin/college-records/import', { csvText });
      setFeedback(res.data.message);
      await load();
    } catch (err) {
      setError(extractApiError(err));
    }
  };

  const handleFileUpload = async (file: File | undefined) => {
    if (!file) return;
    setError('');
    setFeedback('');
    try {
      const form = new FormData();
      form.append('file', file);
      const res = await api.post<{ message: string }>('/admin/college-records/import', form);
      setFeedback(res.data.message);
      await load();
    } catch (err) {
      setError(extractApiError(err));
    }
  };

  const handleCreateDept = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      await api.post('/admin/departments', {
        code: deptCode,
        name: deptName,
        headOfDepartment: deptHod,
        building: deptBldg,
      });
      setDeptCode('');
      setDeptName('');
      setDeptHod('');
      setDeptBldg('');
      setFeedback('Department created.');
      await load();
    } catch (err) {
      setError(extractApiError(err));
    }
  };

  const handleResetDemo = async () => {
    setError('');
    try {
      const res = await api.post<{ message: string }>('/admin/reset-demo-data');
      setFeedback(res.data.message);
      await load();
    } catch (err) {
      setError(extractApiError(err));
    }
  };

  return (
    <AppLayout title="Admin Console">
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">Campus Administration</h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Approve accounts, import official college CSV registries, manage departments, and review campus analytics.
            </p>
          </div>
          <button
            onClick={handleResetDemo}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Restore Demo Catalog</span>
          </button>
        </div>

        {feedback && (
          <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-xs text-emerald-800 dark:text-emerald-200">
            {feedback}
          </div>
        )}
        {error && (
          <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
            {error}
          </div>
        )}

        {/* Tabs */}
        <div className="flex flex-wrap gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800 w-fit">
          {(
            [
              { id: 'users', label: 'User Approvals' },
              { id: 'records', label: 'Official CSV Registry' },
              { id: 'departments', label: 'Departments' },
              { id: 'analytics', label: 'Campus Analytics' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`px-3.5 py-2 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                tab === t.id
                  ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {tab === 'users' && data && (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500">
                <tr>
                  <th className="py-3 px-4">User</th>
                  <th className="py-3 px-4">Role</th>
                  <th className="py-3 px-4">Identifier</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {data.users.map((u) => {
                  const identifier =
                    u.studentProfile?.enrollmentNumber ||
                    u.teacherProfile?.employeeId ||
                    u.workerProfile?.workerId ||
                    'ADMIN';
                  return (
                    <tr key={u.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="py-3 px-4">
                        <p className="font-medium text-slate-900 dark:text-white">{u.fullName}</p>
                        <p className="text-xs text-slate-500">{u.email}</p>
                      </td>
                      <td className="py-3 px-4 capitalize">{u.role}</td>
                      <td className="py-3 px-4 font-mono text-xs">{identifier}</td>
                      <td className="py-3 px-4 capitalize font-medium">{u.verificationStatus}</td>
                      <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                        {u.role !== 'admin' && (
                          <>
                            <button
                              onClick={() => void updateUserStatus(u.id, 'verified')}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-medium bg-emerald-600 hover:bg-emerald-700 text-white"
                            >
                              <Check className="w-3 h-3" />
                              <span>Approve</span>
                            </button>
                            <button
                              onClick={() => void updateUserStatus(u.id, 'rejected')}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-medium border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                            >
                              <XCircle className="w-3 h-3" />
                              <span>Reject</span>
                            </button>
                          </>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'records' && data && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <form
              onSubmit={handleImportCsv}
              className="lg:col-span-5 p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4"
            >
              <h3 className="font-display font-bold text-base">Import Official College Records (CSV)</h3>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Upload a `.csv` file or paste CSV rows below. Students & teachers matching these records verify automatically on registration.
              </p>
              <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800">
                <Upload className="w-3.5 h-3.5" />
                <span>Upload CSV File</span>
                <input
                  type="file"
                  accept=".csv,text/csv"
                  className="hidden"
                  onChange={(e) => void handleFileUpload(e.target.files?.[0])}
                />
              </label>
              <textarea
                rows={5}
                value={csvText}
                onChange={(e) => setCsvText(e.target.value)}
                className="w-full p-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-xs"
              />
              <button
                type="submit"
                className="w-full py-2.5 px-4 rounded-lg bg-cyan-600 hover:bg-cyan-700 text-white text-sm font-semibold"
              >
                Import CSV Rows
              </button>
            </form>

            <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                  <tr>
                    <th className="py-3 px-4">Type</th>
                    <th className="py-3 px-4">ID</th>
                    <th className="py-3 px-4">Name</th>
                    <th className="py-3 px-4">Department</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {data.collegeRecords.map((r) => (
                    <tr key={r.id}>
                      <td className="py-2.5 px-4 capitalize">{r.recordType}</td>
                      <td className="py-2.5 px-4 font-mono">{r.identifier}</td>
                      <td className="py-2.5 px-4 font-medium">{r.fullName}</td>
                      <td className="py-2.5 px-4">{r.department}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === 'departments' && data && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <form
              onSubmit={handleCreateDept}
              className="lg:col-span-4 p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3"
            >
              <h3 className="font-display font-bold text-base">Add Department</h3>
              <input
                required
                placeholder="Code (e.g. AI)"
                value={deptCode}
                onChange={(e) => setDeptCode(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono"
              />
              <input
                required
                placeholder="Department Name"
                value={deptName}
                onChange={(e) => setDeptName(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              />
              <input
                placeholder="Head of Department"
                value={deptHod}
                onChange={(e) => setDeptHod(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              />
              <input
                placeholder="Building"
                value={deptBldg}
                onChange={(e) => setDeptBldg(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              />
              <button type="submit" className="w-full py-2.5 rounded-lg bg-slate-900 dark:bg-cyan-600 text-white text-sm font-semibold">
                Save Department
              </button>
            </form>

            <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-4">
              {data.departments.map((d) => (
                <div key={d.id} className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
                  <p className="font-mono text-xs text-cyan-700 dark:text-cyan-400">{d.code}</p>
                  <h4 className="font-display font-bold text-slate-900 dark:text-white mt-1">{d.name}</h4>
                  <p className="text-xs text-slate-500 mt-2">
                    HOD: {d.headOfDepartment || 'Assigned'} · {d.building || 'Main Campus'}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'analytics' && data && (
          <div className="p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4">
            <h3 className="font-display font-bold text-base">Complaints Breakdown by Category</h3>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.complaintsByCategory}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.2} />
                  <XAxis dataKey="category" tick={{ fontSize: 12 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#0891b2" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  );
}
