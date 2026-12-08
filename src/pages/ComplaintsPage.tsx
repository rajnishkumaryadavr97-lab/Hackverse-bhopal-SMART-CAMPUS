import { useEffect, useState, type FormEvent } from 'react';
import { AlertTriangle, Upload } from 'lucide-react';
import { api, extractApiError } from '../lib/api';
import { getSocket } from '../lib/socket';
import { useAuth } from '../context/AuthContext';
import { AppLayout } from '../components/AppLayout';
import type { ComplaintItem } from '../types';

interface WorkerOption {
  id: string;
  fullName: string;
  workCategory: string;
  assignedArea: string;
}

export function ComplaintsPage() {
  const { user } = useAuth();
  const [complaints, setComplaints] = useState<ComplaintItem[]>([]);
  const [workers, setWorkers] = useState<WorkerOption[]>([]);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('');
  const [location, setLocation] = useState('');
  const [photo, setPhoto] = useState<File | null>(null);
  const [resolutionNotes, setResolutionNotes] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  const load = async () => {
    try {
      const res = await api.get<{ complaints: ComplaintItem[]; workers: WorkerOption[] }>('/complaints');
      setComplaints(res.data.complaints);
      setWorkers(res.data.workers);
    } catch (err) {
      setError(extractApiError(err));
    }
  };

  useEffect(() => {
    void load();
    const sock = getSocket();
    if (sock) {
      const refresh = () => void load();
      sock.on('complaint:updated', refresh);
      return () => {
        sock.off('complaint:updated', refresh);
      };
    }
  }, []);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setFeedback('');
    setSubmitting(true);
    try {
      const form = new FormData();
      form.append('title', title);
      form.append('description', description);
      form.append('location', location);
      if (category) form.append('category', category);
      if (photo) form.append('photo', photo);

      const res = await api.post<{ complaint: ComplaintItem; aiPowered: boolean }>('/complaints', form);
      setTitle('');
      setDescription('');
      setLocation('');
      setPhoto(null);
      setFeedback(
        `Complaint ${res.data.complaint.complaintCode} submitted · Classified as ${res.data.complaint.category} (${res.data.complaint.priority} priority).`
      );
      await load();
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const assignWorker = async (complaintId: string, workerId: string) => {
    if (!workerId) return;
    try {
      await api.patch(`/complaints/${complaintId}/assign`, { workerId });
      await load();
    } catch (err) {
      setError(extractApiError(err));
    }
  };

  const updateStatus = async (complaintId: string, status: ComplaintItem['status']) => {
    try {
      await api.patch(`/complaints/${complaintId}/status`, {
        status,
        resolutionNotes: resolutionNotes[complaintId] || '',
      });
      await load();
    } catch (err) {
      setError(extractApiError(err));
    }
  };

  const canManage = user?.role === 'admin' || user?.role === 'worker';

  return (
    <AppLayout title="Smart Complaints">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-4 p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3"
        >
          <h2 className="font-display font-bold text-base flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-600" />
            <span>Report Campus Issue</span>
          </h2>
          <p className="text-xs text-slate-500">
            Leave category on Auto-Detect to let Gemini classify issue type and priority automatically.
          </p>
          <input
            required
            placeholder="Issue Summary (e.g. Broken classroom fan)"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
          />
          <input
            required
            placeholder="Location (e.g. Turing Block T-204)"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
          />
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
          >
            <option value="">Auto-Detect Category (Gemini AI)</option>
            <option>Electricity</option>
            <option>Water</option>
            <option>Classroom maintenance</option>
            <option>Cleanliness</option>
            <option>Internet connectivity</option>
            <option>Furniture</option>
            <option>Other campus issues</option>
          </select>
          <textarea
            required
            rows={3}
            placeholder="Describe what happened..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
          />
          <label className="flex items-center justify-center gap-2 px-3 py-2 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 text-xs cursor-pointer">
            <Upload className="w-4 h-4" />
            <span>{photo ? photo.name : 'Attach Photo (Optional)'}</span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => setPhoto(e.target.files?.[0] || null)}
            />
          </label>
          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 rounded-lg bg-slate-900 dark:bg-cyan-600 text-white text-sm font-semibold disabled:opacity-60"
          >
            {submitting ? 'Classifying & Submitting...' : 'Submit Complaint'}
          </button>
          {feedback && <p className="text-xs text-emerald-700 dark:text-emerald-400">{feedback}</p>}
          {error && <p className="text-xs text-red-600">{error}</p>}
        </form>

        <div className="lg:col-span-8 space-y-4">
          {complaints.map((cmp) => (
            <div
              key={cmp.id}
              className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                <span className="font-mono font-bold text-slate-900 dark:text-white">
                  {cmp.complaintCode} · {cmp.category} · {cmp.priority} Priority
                </span>
                <span className="font-semibold text-cyan-700 dark:text-cyan-400">{cmp.status}</span>
              </div>
              <h3 className="font-display font-bold text-base">{cmp.title}</h3>
              <p className="text-sm text-slate-600 dark:text-slate-300">{cmp.description}</p>
              <p className="text-xs text-slate-500">
                Location: {cmp.location} · Reported by {cmp.reporterName}
                {cmp.assignedWorkerName ? ` · Assigned to ${cmp.assignedWorkerName}` : ''}
              </p>

              {cmp.aiClassificationNote && (
                <p className="text-xs text-slate-500 italic">{cmp.aiClassificationNote}</p>
              )}
              {cmp.resolutionNotes && (
                <p className="text-xs p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                  Resolution Note: {cmp.resolutionNotes}
                </p>
              )}

              {cmp.imageUrl && (
                <img
                  src={cmp.imageUrl}
                  alt={cmp.title}
                  referrerPolicy="no-referrer"
                  className="w-48 h-32 object-cover rounded-lg border border-slate-200 dark:border-slate-800"
                />
              )}

              {canManage && (
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center gap-2">
                  {user?.role === 'admin' && workers.length > 0 && (
                    <select
                      defaultValue=""
                      onChange={(e) => void assignWorker(cmp.id, e.target.value)}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                    >
                      <option value="" disabled>
                        Assign Staff...
                      </option>
                      {workers.map((w) => (
                        <option key={w.id} value={w.id}>
                          {w.fullName} ({w.workCategory})
                        </option>
                      ))}
                    </select>
                  )}

                  <input
                    value={resolutionNotes[cmp.id] || ''}
                    onChange={(e) => setResolutionNotes((p) => ({ ...p, [cmp.id]: e.target.value }))}
                    placeholder="Add resolution note..."
                    className="flex-1 min-w-[160px] px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                  />

                  {(['In Progress', 'Resolved', 'Rejected'] as const).map((st) => (
                    <button
                      key={st}
                      onClick={() => void updateStatus(cmp.id, st)}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
                    >
                      {st}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </AppLayout>
  );
}
