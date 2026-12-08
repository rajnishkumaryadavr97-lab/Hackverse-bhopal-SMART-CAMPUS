import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Bell, CalendarClock, CheckCheck, Megaphone, ShieldAlert } from 'lucide-react';
import { api, extractApiError } from '../lib/api';
import { getSocket } from '../lib/socket';
import { useAuth } from '../context/AuthContext';
import { AppLayout } from '../components/AppLayout';
import type { AnnouncementItem, EmergencyAlertItem, NotificationItem, ScheduleUpdateItem } from '../types';

export function NotificationsPage() {
  const { user, refreshUnreadCount } = useAuth();
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [announcements, setAnnouncements] = useState<AnnouncementItem[]>([]);
  const [scheduleUpdates, setScheduleUpdates] = useState<ScheduleUpdateItem[]>([]);
  const [emergencyAlerts, setEmergencyAlerts] = useState<EmergencyAlertItem[]>([]);

  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [department, setDepartment] = useState('All Departments');
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  const load = async () => {
    try {
      const [ntfRes, annRes, schRes, emgRes] = await Promise.all([
        api.get<{ notifications: NotificationItem[] }>('/hub/notifications'),
        api.get<{ announcements: AnnouncementItem[] }>('/hub/announcements'),
        api.get<{ scheduleUpdates: ScheduleUpdateItem[] }>('/teacher/schedule-updates'),
        api.get<{ alerts: EmergencyAlertItem[] }>('/worker/emergency-alerts'),
      ]);
      setNotifications(ntfRes.data.notifications);
      setAnnouncements(annRes.data.announcements);
      setScheduleUpdates(schRes.data.scheduleUpdates);
      setEmergencyAlerts((emgRes.data.alerts || []).filter((a) => a.active));
      await refreshUnreadCount();
    } catch (err) {
      setError(extractApiError(err));
    }
  };

  useEffect(() => {
    void load();
    const sock = getSocket();
    if (sock) {
      const refresh = () => void load();
      sock.on('notification:new', refresh);
      sock.on('announcement:created', refresh);
      sock.on('schedule:updated', refresh);
      sock.on('emergency:alert', refresh);
      return () => {
        sock.off('notification:new', refresh);
        sock.off('announcement:created', refresh);
        sock.off('schedule:updated', refresh);
        sock.off('emergency:alert', refresh);
      };
    }
  }, []);

  const markRead = async (id: string) => {
    await api.patch(`/hub/notifications/${id}/read`);
    await load();
  };

  const markAllRead = async () => {
    await api.post('/hub/notifications/read-all');
    await load();
  };

  const publishAnnouncement = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setFeedback('');
    try {
      await api.post('/hub/announcements', { title, content, department });
      setTitle('');
      setContent('');
      setFeedback('Announcement published and summarized via Gemini AI.');
      await load();
    } catch (err) {
      setError(extractApiError(err));
    }
  };

  const canPublish = (user?.role === 'teacher' || user?.role === 'admin') && user.verificationStatus === 'verified';

  return (
    <AppLayout title="Notice Board & Notifications">
      <div className="space-y-6">
        {/* Active Campus Emergency Alerts */}
        {emergencyAlerts.length > 0 && (
          <div className="space-y-2">
            {emergencyAlerts.map((alert) => (
              <div
                key={alert.id}
                className="p-4 rounded-xl border border-red-300 dark:border-red-900 bg-red-50 dark:bg-red-950/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="flex items-start gap-3">
                  <ShieldAlert className="w-5 h-5 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-xs font-mono uppercase text-red-700 dark:text-red-300">
                      {alert.severity} Campus Alert · {alert.location}
                    </p>
                    <h3 className="font-display font-bold text-sm text-red-950 dark:text-red-100">{alert.title}</h3>
                    <p className="text-xs text-red-900 dark:text-red-200 mt-0.5">{alert.message}</p>
                  </div>
                </div>
                <span className="text-xs font-mono text-red-700 dark:text-red-300 shrink-0">
                  {new Date(alert.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </span>
              </div>
            ))}
          </div>
        )}

        {/* Class Cancellations & Schedule Changes */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display font-bold text-lg flex items-center gap-2">
              <CalendarClock className="w-4 h-4 text-amber-600" />
              <span>Class Cancellations & Schedule Updates</span>
            </h2>
            {canPublish && (
              <Link to="/teacher-ai" className="text-xs font-semibold text-cyan-700 dark:text-cyan-400 hover:underline">
                Post Schedule Change →
              </Link>
            )}
          </div>

          {scheduleUpdates.length === 0 ? (
            <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs text-slate-500">
              No class cancellations or room changes posted today.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {scheduleUpdates.map((sch) => (
                <div
                  key={sch.id}
                  className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-2"
                >
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span className="font-mono">
                      {sch.courseCode} · {sch.department}
                    </span>
                    <span
                      className={`font-semibold ${
                        sch.changeType === 'Cancelled'
                          ? 'text-red-600 dark:text-red-400'
                          : 'text-amber-700 dark:text-amber-400'
                      }`}
                    >
                      {sch.changeType}
                    </span>
                  </div>
                  <h3 className="font-display font-bold text-base text-slate-900 dark:text-white">{sch.courseName}</h3>
                  <p className="text-xs font-mono text-slate-600 dark:text-slate-300">
                    {sch.originalSlot} → {sch.updatedSlot} · {sch.room}
                  </p>
                  <p className="text-sm text-slate-600 dark:text-slate-300">{sch.reason}</p>
                  <p className="text-xs text-slate-500">Posted by {sch.teacherName}</p>
                </div>
              ))}
            </div>
          )}
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Official Notice Board */}
          <div className="lg:col-span-6 space-y-4">
            <h2 className="font-display font-bold text-lg flex items-center gap-2">
              <Megaphone className="w-4 h-4 text-violet-600" />
              <span>College Notice Board</span>
            </h2>

            {canPublish && (
              <form
                onSubmit={publishAnnouncement}
                className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3"
              >
                <h3 className="font-display font-bold text-sm">Publish Official Notice</h3>
                <input
                  required
                  placeholder="Announcement Title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                />
                <select
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                >
                  <option>All Departments</option>
                  <option>Computer Science & Engineering</option>
                  <option>Electronics & Communication</option>
                  <option>Mechanical Engineering</option>
                  <option>Management & Innovation</option>
                </select>
                <textarea
                  required
                  rows={3}
                  placeholder="Full notice details (Gemini will generate an executive summary)..."
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                />
                <button type="submit" className="w-full py-2.5 rounded-lg bg-slate-900 dark:bg-cyan-600 text-white text-xs font-semibold">
                  Publish Announcement
                </button>
                {feedback && <p className="text-xs text-emerald-600">{feedback}</p>}
                {error && <p className="text-xs text-red-600">{error}</p>}
              </form>
            )}

            <div className="space-y-3">
              {announcements.map((ann) => (
                <div
                  key={ann.id}
                  className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-2"
                >
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span>{ann.department}</span>
                    <span>
                      {ann.authorName} · {ann.authorRole}
                    </span>
                  </div>
                  <h3 className="font-display font-bold text-base text-slate-900 dark:text-white">{ann.title}</h3>
                  {ann.aiSummary && (
                    <p className="text-xs font-medium text-cyan-700 dark:text-cyan-400">Summary: {ann.aiSummary}</p>
                  )}
                  <p className="text-sm text-slate-600 dark:text-slate-300">{ann.content}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Personal Notifications Stream */}
          <div className="lg:col-span-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display font-bold text-lg flex items-center gap-2">
                <Bell className="w-4 h-4 text-cyan-600" />
                <span>Your Activity Notifications</span>
              </h2>
              {notifications.some((n) => !n.read) && (
                <button
                  onClick={() => void markAllRead()}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-cyan-700 dark:text-cyan-400 hover:underline"
                >
                  <CheckCheck className="w-3.5 h-3.5" />
                  <span>Mark all read</span>
                </button>
              )}
            </div>

            {notifications.length === 0 ? (
              <div className="p-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-center text-sm text-slate-500">
                No personal notifications yet. Order updates, class changes, and emergency alerts appear here in real time.
              </div>
            ) : (
              <div className="space-y-3">
                {notifications.map((n) => (
                  <div
                    key={n.id}
                    className={`p-4 rounded-xl border ${
                      n.read
                        ? 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
                        : 'border-cyan-300 dark:border-cyan-800 bg-cyan-50/40 dark:bg-cyan-950/20'
                    } space-y-1.5`}
                  >
                    <div className="flex items-center justify-between text-xs text-slate-500">
                      <span className="uppercase font-mono">{n.type}</span>
                      <span>{new Date(n.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                    </div>
                    <h3 className="font-semibold text-sm text-slate-900 dark:text-white">{n.title}</h3>
                    <p className="text-xs text-slate-600 dark:text-slate-300">{n.message}</p>
                    <div className="flex items-center gap-3 pt-1">
                      {n.link && (
                        <Link to={n.link} className="text-xs font-semibold text-cyan-700 dark:text-cyan-400 hover:underline">
                          Open Module →
                        </Link>
                      )}
                      {!n.read && (
                        <button onClick={() => void markRead(n.id)} className="text-xs text-slate-500 hover:underline">
                          Mark read
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
