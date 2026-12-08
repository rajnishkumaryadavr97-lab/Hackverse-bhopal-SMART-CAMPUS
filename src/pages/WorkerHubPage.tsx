import { useEffect, useState, type FormEvent } from 'react';
import { CheckCircle2, ClipboardCheck, Plus, ShieldAlert, Siren, Wrench } from 'lucide-react';
import { api, extractApiError } from '../lib/api';
import { getSocket } from '../lib/socket';
import { useAuth } from '../context/AuthContext';
import { AppLayout } from '../components/AppLayout';
import type { ComplaintItem, EmergencyAlertItem, WorkerTaskItem } from '../types';

export function WorkerHubPage() {
  const { user } = useAuth();
  const [tasks, setTasks] = useState<WorkerTaskItem[]>([]);
  const [maintenanceRequests, setMaintenanceRequests] = useState<ComplaintItem[]>([]);
  const [emergencyAlerts, setEmergencyAlerts] = useState<EmergencyAlertItem[]>([]);
  const [statusFilter, setStatusFilter] = useState<'All' | 'Pending' | 'In Progress' | 'Completed'>('All');

  // New task form
  const [taskTitle, setTaskTitle] = useState('');
  const [taskDesc, setTaskDesc] = useState('');
  const [taskArea, setTaskArea] = useState('');
  const [taskPriority, setTaskPriority] = useState<'Low' | 'Medium' | 'High'>('Medium');
  const [taskDue, setTaskDue] = useState('04:30 PM');

  // Notes per task/complaint
  const [taskNotes, setTaskNotes] = useState<Record<string, string>>({});
  const [complaintNotes, setComplaintNotes] = useState<Record<string, string>>({});

  // Emergency Alert form
  const [alertTitle, setAlertTitle] = useState('');
  const [alertLocation, setAlertLocation] = useState('');
  const [alertSeverity, setAlertSeverity] = useState<'High' | 'Critical'>('High');
  const [alertMessage, setAlertMessage] = useState('');

  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  const canWork = (user?.role === 'worker' || user?.role === 'admin') && user?.verificationStatus === 'verified';

  const loadHub = async () => {
    setError('');
    try {
      const res = await api.get<{
        tasks: WorkerTaskItem[];
        maintenanceRequests: ComplaintItem[];
        emergencyAlerts: EmergencyAlertItem[];
      }>('/worker/tasks');
      setTasks(res.data.tasks || []);
      setMaintenanceRequests(res.data.maintenanceRequests || []);
      setEmergencyAlerts(res.data.emergencyAlerts || []);
    } catch (err) {
      setError(extractApiError(err));
    }
  };

  useEffect(() => {
    if (!canWork) return;
    void loadHub();
    const sock = getSocket();
    if (sock) {
      const refresh = () => void loadHub();
      sock.on('worker:task_updated', refresh);
      sock.on('complaint:updated', refresh);
      sock.on('emergency:alert', refresh);
      return () => {
        sock.off('worker:task_updated', refresh);
        sock.off('complaint:updated', refresh);
        sock.off('emergency:alert', refresh);
      };
    }
  }, [canWork]);

  const handleCreateTask = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setFeedback('');
    try {
      await api.post('/worker/tasks', {
        title: taskTitle,
        description: taskDesc,
        area: taskArea,
        priority: taskPriority,
        dueTime: taskDue,
      });
      setTaskTitle('');
      setTaskDesc('');
      setTaskArea('');
      setFeedback('Daily task logged.');
      await loadHub();
    } catch (err) {
      setError(extractApiError(err));
    }
  };

  const handleUpdateTaskStatus = async (taskId: string, status: 'Pending' | 'In Progress' | 'Completed') => {
    setError('');
    try {
      await api.patch(`/worker/tasks/${taskId}/status`, {
        status,
        notes: taskNotes[taskId] || '',
      });
      setTaskNotes((prev) => ({ ...prev, [taskId]: '' }));
      await loadHub();
    } catch (err) {
      setError(extractApiError(err));
    }
  };

  const handleUpdateMaintenanceStatus = async (complaintId: string, status: 'In Progress' | 'Resolved') => {
    setError('');
    try {
      await api.patch(`/complaints/${complaintId}/status`, {
        status,
        resolutionNotes: complaintNotes[complaintId] || '',
      });
      setComplaintNotes((prev) => ({ ...prev, [complaintId]: '' }));
      await loadHub();
    } catch (err) {
      setError(extractApiError(err));
    }
  };

  const handleCreateAlert = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setFeedback('');
    try {
      await api.post('/worker/emergency-alerts', {
        title: alertTitle,
        location: alertLocation,
        severity: alertSeverity,
        message: alertMessage,
      });
      setAlertTitle('');
      setAlertLocation('');
      setAlertMessage('');
      setFeedback('Emergency campus alert broadcast in real time.');
      await loadHub();
    } catch (err) {
      setError(extractApiError(err));
    }
  };

  const handleResolveAlert = async (alertId: string) => {
    try {
      await api.patch(`/worker/emergency-alerts/${alertId}/resolve`);
      await loadHub();
    } catch (err) {
      setError(extractApiError(err));
    }
  };

  const pendingCount = tasks.filter((t) => t.status === 'Pending').length;
  const inProgressCount = tasks.filter((t) => t.status === 'In Progress').length;
  const completedCount = tasks.filter((t) => t.status === 'Completed').length;
  const filteredTasks = statusFilter === 'All' ? tasks : tasks.filter((t) => t.status === statusFilter);
  const openMaintenance = maintenanceRequests.filter((c) => c.status !== 'Resolved' && c.status !== 'Rejected');

  return (
    <AppLayout title="Worker Operations Hub">
      <div className="space-y-8">
        {!canWork && (
          <div className="p-4 rounded-xl border border-amber-300 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/30 text-xs text-amber-900 dark:text-amber-200">
            Your worker account must be verified by an administrator to manage daily operations, maintenance tickets, and campus alerts.
          </div>
        )}

        {/* Task Status Overview */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: 'Pending Tasks', val: pendingCount, filter: 'Pending' as const },
            { label: 'In Progress', val: inProgressCount, filter: 'In Progress' as const },
            { label: 'Completed Today', val: completedCount, filter: 'Completed' as const },
            { label: 'Repair Requests', val: openMaintenance.length, filter: 'All' as const },
          ].map((stat) => (
            <button
              key={stat.label}
              type="button"
              onClick={() => setStatusFilter(stat.filter)}
              className="text-left p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-cyan-500 transition-colors"
            >
              <p className="text-xs text-slate-500">{stat.label}</p>
              <p className="font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-white mt-1.5">
                {stat.val}
              </p>
            </button>
          ))}
        </div>

        {feedback && <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">{feedback}</p>}
        {error && <p className="text-xs font-medium text-red-600">{error}</p>}

        {/* Section 1: Daily Tasks & Task Status Workflow */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleCreateTask}
            className="lg:col-span-4 p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3"
          >
            <h2 className="font-display font-bold text-base flex items-center gap-2">
              <Plus className="w-4 h-4 text-cyan-600" />
              <span>Add Daily Task</span>
            </h2>
            <input
              required
              placeholder="Task Title (e.g. Lab AC Filter Check)"
              value={taskTitle}
              onChange={(e) => setTaskTitle(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            />
            <input
              required
              placeholder="Assigned Area (e.g. Turing Block Floor 3)"
              value={taskArea}
              onChange={(e) => setTaskArea(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            />
            <div className="grid grid-cols-2 gap-3">
              <select
                value={taskPriority}
                onChange={(e) => setTaskPriority(e.target.value as 'Low' | 'Medium' | 'High')}
                className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
              >
                <option>Low</option>
                <option>Medium</option>
                <option>High</option>
              </select>
              <input
                required
                placeholder="Due Time"
                value={taskDue}
                onChange={(e) => setTaskDue(e.target.value)}
                className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
              />
            </div>
            <textarea
              required
              rows={2}
              placeholder="Checklist or work notes..."
              value={taskDesc}
              onChange={(e) => setTaskDesc(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            />
            <button
              type="submit"
              disabled={!canWork}
              className="w-full py-2.5 rounded-lg bg-slate-900 dark:bg-cyan-600 text-white text-xs font-semibold disabled:opacity-60"
            >
              Add to Daily Queue
            </button>
          </form>

          <div className="lg:col-span-8 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-display font-bold text-lg flex items-center gap-2">
                <ClipboardCheck className="w-4 h-4 text-cyan-600" />
                <span>Daily Assigned Tasks</span>
              </h2>
              <div className="flex gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
                {(['All', 'Pending', 'In Progress', 'Completed'] as const).map((tab) => (
                  <button
                    key={tab}
                    onClick={() => setStatusFilter(tab)}
                    className={`px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap ${
                      statusFilter === tab ? 'bg-white dark:bg-slate-950 shadow-sm' : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {tab}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-3">
              {filteredTasks.map((task) => (
                <div
                  key={task.id}
                  className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                    <span>
                      {task.area} · Priority: {task.priority} · Due {task.dueTime}
                    </span>
                    <span
                      className={`font-mono font-semibold uppercase ${
                        task.status === 'Completed'
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : task.status === 'In Progress'
                            ? 'text-cyan-700 dark:text-cyan-400'
                            : 'text-amber-700 dark:text-amber-400'
                      }`}
                    >
                      {task.status}
                    </span>
                  </div>
                  <h3 className="font-display font-bold text-base text-slate-900 dark:text-white">{task.title}</h3>
                  <p className="text-sm text-slate-600 dark:text-slate-300">{task.description}</p>
                  {task.notes && <p className="text-xs text-slate-500">Note: {task.notes}</p>}

                  {canWork && (
                    <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center gap-2">
                      <input
                        placeholder="Add progress note..."
                        value={taskNotes[task.id] || ''}
                        onChange={(e) => setTaskNotes((prev) => ({ ...prev, [task.id]: e.target.value }))}
                        className="flex-1 min-w-[160px] px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                      />
                      {(['Pending', 'In Progress', 'Completed'] as const).map((st) => (
                        <button
                          key={st}
                          type="button"
                          disabled={task.status === st}
                          onClick={() => void handleUpdateTaskStatus(task.id, st)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap ${
                            task.status === st
                              ? 'bg-slate-200 dark:bg-slate-800 text-slate-400 cursor-default'
                              : st === 'Completed'
                                ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                                : 'border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                          }`}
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
        </section>

        {/* Section 2: Maintenance / Repair Requests */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display font-bold text-lg flex items-center gap-2">
              <Wrench className="w-4 h-4 text-amber-600" />
              <span>Maintenance & Repair Requests</span>
            </h2>
            <span className="text-xs font-mono text-slate-500 tabular-nums">{openMaintenance.length} open tickets</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {maintenanceRequests.map((cmp) => (
              <div
                key={cmp.id}
                className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3"
              >
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span className="font-mono">
                    {cmp.complaintCode} · {cmp.category} · {cmp.priority}
                  </span>
                  <span className="font-mono font-semibold uppercase text-cyan-700 dark:text-cyan-400">{cmp.status}</span>
                </div>
                <h3 className="font-display font-bold text-base text-slate-900 dark:text-white">{cmp.title}</h3>
                <p className="text-xs text-slate-500">Location: {cmp.location}</p>
                <p className="text-sm text-slate-600 dark:text-slate-300">{cmp.description}</p>
                {cmp.resolutionNotes && <p className="text-xs text-emerald-700 dark:text-emerald-400">Update: {cmp.resolutionNotes}</p>}

                {canWork && cmp.status !== 'Resolved' && cmp.status !== 'Rejected' && (
                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center gap-2">
                    <input
                      placeholder="Repair update or parts used..."
                      value={complaintNotes[cmp.id] || ''}
                      onChange={(e) => setComplaintNotes((prev) => ({ ...prev, [cmp.id]: e.target.value }))}
                      className="flex-1 min-w-[150px] px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => void handleUpdateMaintenanceStatus(cmp.id, 'In Progress')}
                      className="px-3 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-semibold whitespace-nowrap"
                    >
                      In Progress
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleUpdateMaintenanceStatus(cmp.id, 'Resolved')}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold whitespace-nowrap"
                    >
                      Mark Resolved
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>

        {/* Section 3: Campus Emergency Alert System */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleCreateAlert}
            className="lg:col-span-5 p-6 rounded-xl border border-red-200 dark:border-red-900/60 bg-white dark:bg-slate-900 space-y-3"
          >
            <h2 className="font-display font-bold text-base flex items-center gap-2 text-red-700 dark:text-red-400">
              <Siren className="w-4 h-4" />
              <span>Issue Urgent Emergency Alert</span>
            </h2>
            <p className="text-xs text-slate-500">
              Broadcast immediate safety, utility outage, or hazard warnings to all students, teachers, and staff.
            </p>
            <input
              required
              placeholder="Alert Headline (e.g. Main Transformer Maintenance Outage)"
              value={alertTitle}
              onChange={(e) => setAlertTitle(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            />
            <div className="grid grid-cols-2 gap-3">
              <input
                required
                placeholder="Affected Building / Zone"
                value={alertLocation}
                onChange={(e) => setAlertLocation(e.target.value)}
                className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
              />
              <select
                value={alertSeverity}
                onChange={(e) => setAlertSeverity(e.target.value as 'High' | 'Critical')}
                className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
              >
                <option value="High">High Priority Alert</option>
                <option value="Critical">Critical Emergency</option>
              </select>
            </div>
            <textarea
              required
              rows={3}
              placeholder="Clear instructions and safety guidance..."
              value={alertMessage}
              onChange={(e) => setAlertMessage(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            />
            <button
              type="submit"
              disabled={!canWork}
              className="w-full py-2.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold disabled:opacity-60"
            >
              Broadcast Emergency Alert
            </button>
          </form>

          <div className="lg:col-span-7 space-y-3">
            <h2 className="font-display font-bold text-lg flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-red-600" />
              <span>Campus Emergency Alerts</span>
            </h2>
            {emergencyAlerts.map((alert) => (
              <div
                key={alert.id}
                className={`p-5 rounded-xl border space-y-2 ${
                  alert.active
                    ? 'border-red-300 dark:border-red-900 bg-red-50/60 dark:bg-red-950/30'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 opacity-75'
                }`}
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-mono uppercase text-red-700 dark:text-red-300">
                    {alert.severity} · {alert.location}
                  </span>
                  <span className="font-mono uppercase">{alert.active ? 'ACTIVE' : 'RESOLVED'}</span>
                </div>
                <h3 className="font-display font-bold text-base text-slate-900 dark:text-white">{alert.title}</h3>
                <p className="text-sm text-slate-700 dark:text-slate-300">{alert.message}</p>
                <div className="flex items-center justify-between pt-2 text-xs text-slate-500">
                  <span>Issued by {alert.reportedByName}</span>
                  {canWork && alert.active && (
                    <button
                      type="button"
                      onClick={() => void handleResolveAlert(alert.id)}
                      className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Clear Alert</span>
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </AppLayout>
  );
}
