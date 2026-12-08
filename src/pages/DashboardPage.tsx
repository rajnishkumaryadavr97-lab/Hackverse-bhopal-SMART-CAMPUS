import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Bell,
  BookOpen,
  Bot,
  Calendar,
  ClipboardCheck,
  Compass,
  Megaphone,
  Search,
  ShieldAlert,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  UtensilsCrossed,
  Wrench,
} from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { AppLayout } from '../components/AppLayout';
import { BrandLogo } from '../components/BrandLogo';
import type {
  AnnouncementItem,
  AttendanceSummary,
  CampusEvent,
  ComplaintItem,
  EmergencyAlertItem,
  FoodOrder,
  LibrarySeat,
  ScheduleUpdateItem,
  WorkerTaskItem,
} from '../types';

export function DashboardPage() {
  const { user, digitalIdQr } = useAuth();
  const [libraryStats, setLibraryStats] = useState<{ totalSeats: number; availableSeats: number; occupancyPercent: number } | null>(null);
  const [mySeat, setMySeat] = useState<LibrarySeat | null>(null);
  const [orders, setOrders] = useState<FoodOrder[]>([]);
  const [events, setEvents] = useState<CampusEvent[]>([]);
  const [complaints, setComplaints] = useState<ComplaintItem[]>([]);
  const [announcements, setAnnouncements] = useState<AnnouncementItem[]>([]);
  const [attendanceSummary, setAttendanceSummary] = useState<AttendanceSummary | null>(null);
  const [scheduleUpdates, setScheduleUpdates] = useState<ScheduleUpdateItem[]>([]);
  const [emergencyAlerts, setEmergencyAlerts] = useState<EmergencyAlertItem[]>([]);
  const [workerTasks, setWorkerTasks] = useState<WorkerTaskItem[]>([]);
  const [adminOverview, setAdminOverview] = useState<{
    stats: Record<string, number>;
  } | null>(null);

  useEffect(() => {
    api.get('/library/status').then((res) => {
      setLibraryStats(res.data.stats);
      const occupiedByMe = (res.data.seats as LibrarySeat[]).find((s) => s.currentUserId === user?.id) || null;
      setMySeat(occupiedByMe);
    }).catch(() => undefined);

    api.get('/canteen/orders').then((res) => setOrders(res.data.orders || [])).catch(() => undefined);
    api.get('/events').then((res) => setEvents(res.data.events || [])).catch(() => undefined);
    api.get('/complaints').then((res) => setComplaints(res.data.complaints || [])).catch(() => undefined);
    api.get('/hub/announcements').then((res) => setAnnouncements(res.data.announcements || [])).catch(() => undefined);
    api.get('/teacher/schedule-updates').then((res) => setScheduleUpdates(res.data.scheduleUpdates || [])).catch(() => undefined);
    api.get('/worker/emergency-alerts').then((res) => setEmergencyAlerts((res.data.alerts || []).filter((a: EmergencyAlertItem) => a.active))).catch(() => undefined);

    if (user?.role === 'student') {
      api.get('/attendance').then((res) => setAttendanceSummary(res.data.summary)).catch(() => undefined);
    }

    if ((user?.role === 'worker' || user?.role === 'admin') && user.verificationStatus === 'verified') {
      api.get('/worker/tasks').then((res) => setWorkerTasks(res.data.tasks || [])).catch(() => undefined);
    }

    if (user?.role === 'admin' && user.verificationStatus === 'verified') {
      api.get('/admin/overview').then((res) => setAdminOverview(res.data)).catch(() => undefined);
    }
  }, [user]);

  if (!user) return null;

  const activeOrders = orders.filter((o) => !['Delivered', 'Cancelled'].includes(o.status));
  const openComplaints = complaints.filter((c) => !['Resolved', 'Rejected'].includes(c.status));
  const pendingTasks = workerTasks.filter((t) => t.status === 'Pending');

  return (
    <AppLayout title={`${user.role.charAt(0).toUpperCase() + user.role.slice(1)} Dashboard`}>
      <div className="space-y-8">
        {/* Active Campus Emergency Alert Banner */}
        {emergencyAlerts.length > 0 && (
          <div className="p-4 rounded-xl border border-red-300 dark:border-red-900 bg-red-50 dark:bg-red-950/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <ShieldAlert className="w-5 h-5 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
              <div>
                <p className="text-xs font-mono uppercase text-red-700 dark:text-red-300">
                  {emergencyAlerts[0].severity} Emergency Alert · {emergencyAlerts[0].location}
                </p>
                <p className="font-display font-bold text-sm text-red-950 dark:text-red-100">{emergencyAlerts[0].title}</p>
                <p className="text-xs text-red-900 dark:text-red-200 mt-0.5">{emergencyAlerts[0].message}</p>
              </div>
            </div>
            <Link
              to={user.role === 'worker' ? '/worker' : '/notifications'}
              className="text-xs font-semibold text-red-700 dark:text-red-300 hover:underline whitespace-nowrap shrink-0"
            >
              View Alerts →
            </Link>
          </div>
        )}

        {/* Welcome Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-slate-200 dark:border-slate-800">
          <div>
            <p className="text-xs font-medium text-cyan-700 dark:text-cyan-400">
              {user.department || 'CampusOne Ecosystem'} · {user.verificationStatus === 'verified' ? 'Verified Account' : 'Pending Approval'}
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white mt-1">
              Welcome back, {user.fullName}
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Link
              to="/assistant"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-900 dark:bg-cyan-600 text-white text-sm font-medium hover:bg-slate-800 dark:hover:bg-cyan-500 transition-colors whitespace-nowrap"
            >
              <Bot className="w-4 h-4" />
              <span>Open AI Assistant</span>
            </Link>
            {user.role === 'teacher' && (
              <Link
                to="/teacher-ai"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
              >
                <Sparkles className="w-4 h-4 text-cyan-600" />
                <span>AI Teacher Studio</span>
              </Link>
            )}
            {user.role === 'worker' && (
              <Link
                to="/worker"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
              >
                <ClipboardCheck className="w-4 h-4 text-cyan-600" />
                <span>Worker Hub</span>
              </Link>
            )}
            {user.role === 'admin' && (
              <Link
                to="/admin"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>Manage Users & CSV</span>
              </Link>
            )}
          </div>
        </div>

        {/* STUDENT SECTION */}
        {user.role === 'student' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
              {/* Digital Student ID Card */}
              <div className="lg:col-span-5 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col justify-between gap-4">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2 mb-2">
                      <BrandLogo size="sm" showText={false} />
                      <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Digital Student ID</p>
                    </div>
                    <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">{user.fullName}</h3>
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">{user.studentProfile?.department}</p>
                    <div className="mt-3 space-y-1 text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300">
                      <p>Enrollment: {user.studentProfile?.enrollmentNumber}</p>
                      <p>Roll No: {user.studentProfile?.rollNumber}</p>
                      <p>
                        {user.studentProfile?.academicYear} · Section {user.studentProfile?.section}
                      </p>
                    </div>
                  </div>
                  {digitalIdQr ? (
                    <img
                      src={digitalIdQr}
                      alt="Student Digital ID QR Code"
                      className="w-24 h-24 rounded-xl border border-slate-200 dark:border-slate-700 bg-white p-1.5 shrink-0"
                    />
                  ) : null}
                </div>
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500">
                  <span>Scan at Library Entrance or Events</span>
                  <span className="font-mono">{user.verificationStatus.toUpperCase()}</span>
                </div>
              </div>

              {/* Live Quick Telemetry */}
              <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Link
                  to="/attendance"
                  className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-cyan-500 transition-colors flex flex-col justify-between"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium text-slate-600 dark:text-slate-400">Attendance Tracker</span>
                    <BarChart3 className="w-4 h-4 text-cyan-600" />
                  </div>
                  <div className="mt-4">
                    <p className="font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
                      {attendanceSummary ? `${attendanceSummary.percentage}%` : '—'}
                    </p>
                    <p className="text-xs text-slate-500 mt-1">
                      {attendanceSummary
                        ? `${attendanceSummary.totalAttended}/${attendanceSummary.totalClasses} classes · ${attendanceSummary.status}`
                        : 'Subject-wise attendance & percentage'}
                    </p>
                  </div>
                </Link>

                <Link
                  to="/library"
                  className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-cyan-500 transition-colors flex flex-col justify-between"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium text-slate-600 dark:text-slate-400">Smart Library</span>
                    <BookOpen className="w-4 h-4 text-cyan-600" />
                  </div>
                  <div className="mt-4">
                    <p className="font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
                      {libraryStats ? `${libraryStats.availableSeats}/${libraryStats.totalSeats}` : '—'}
                    </p>
                    <p className="text-xs text-slate-500 mt-1">
                      {mySeat ? `Your current seat: ${mySeat.seatNumber} (${mySeat.status})` : 'Seats currently available'}
                    </p>
                  </div>
                </Link>

                <Link
                  to="/canteen"
                  className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-cyan-500 transition-colors flex flex-col justify-between"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium text-slate-600 dark:text-slate-400">Smart Canteen</span>
                    <UtensilsCrossed className="w-4 h-4 text-cyan-600" />
                  </div>
                  <div className="mt-4">
                    <p className="font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
                      {activeOrders.length} Active
                    </p>
                    <p className="text-xs text-slate-500 mt-1">
                      {activeOrders[0] ? `${activeOrders[0].orderCode} · ${activeOrders[0].status}` : 'Order from your canteen table'}
                    </p>
                  </div>
                </Link>

                <Link
                  to="/events"
                  className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-cyan-500 transition-colors flex flex-col justify-between"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium text-slate-600 dark:text-slate-400">Campus Events</span>
                    <Calendar className="w-4 h-4 text-violet-600" />
                  </div>
                  <div className="mt-4">
                    <p className="font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
                      {events.length} Upcoming
                    </p>
                    <p className="text-xs text-slate-500 mt-1">
                      {events[0]?.title || 'Explore campus workshops & hackathons'}
                    </p>
                  </div>
                </Link>
              </div>
            </div>

            {/* Student Core Services */}
            <section className="space-y-3">
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">Student Essentials</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                {[
                  {
                    title: 'Attendance Tracker',
                    desc: attendanceSummary ? `${attendanceSummary.percentage}% overall attendance` : 'Track subject percentage',
                    to: '/attendance',
                    icon: BarChart3,
                  },
                  {
                    title: 'Campus Navigation',
                    desc: 'Find departments, classrooms & labs',
                    to: '/navigation',
                    icon: Compass,
                  },
                  {
                    title: 'Lost & Found',
                    desc: 'Report lost items or search matches',
                    to: '/lost-found',
                    icon: Search,
                  },
                  {
                    title: 'Complaint Portal',
                    desc: `${openComplaints.length} active problem reports`,
                    to: '/complaints',
                    icon: AlertTriangle,
                  },
                  {
                    title: 'Notice Board',
                    desc: `${announcements.length} notices · ${scheduleUpdates.length} schedule alerts`,
                    to: '/notifications',
                    icon: Bell,
                  },
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.to}
                      to={item.to}
                      className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-cyan-500 transition-colors flex flex-col justify-between gap-3"
                    >
                      <Icon className="w-4 h-4 text-cyan-600" />
                      <div>
                        <p className="font-display font-semibold text-sm text-slate-900 dark:text-white">{item.title}</p>
                        <p className="text-xs text-slate-500 mt-1">{item.desc}</p>
                      </div>
                    </Link>
                  );
                })}
              </div>
            </section>
          </div>
        )}

        {/* TEACHER SECTION */}
        {user.role === 'teacher' && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
              <p className="text-xs text-slate-500">Faculty Profile</p>
              <h3 className="font-display text-lg font-bold mt-1">{user.fullName}</h3>
              <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">{user.teacherProfile?.designation}</p>
              <p className="text-xs font-mono text-slate-500 mt-3">
                ID: {user.teacherProfile?.employeeId} · {user.teacherProfile?.officeLocation}
              </p>
            </div>
            <Link
              to="/teacher-ai"
              className="p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-cyan-500 transition-colors flex flex-col justify-between"
            >
              <div>
                <Sparkles className="w-5 h-5 text-cyan-600" />
                <h3 className="font-display font-bold text-base mt-3">AI Teacher Assistant</h3>
                <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
                  Generate lecture notes and create MCQ quizzes with Gemini AI.
                </p>
              </div>
              <span className="text-xs font-semibold text-cyan-700 dark:text-cyan-400 mt-4">Open AI Studio →</span>
            </Link>
            <Link
              to="/teacher-ai"
              className="p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-cyan-500 transition-colors flex flex-col justify-between"
            >
              <div>
                <Megaphone className="w-5 h-5 text-amber-600" />
                <h3 className="font-display font-bold text-base mt-3">Notices & Class Schedule</h3>
                <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
                  Send student announcements, cancel classes, or reschedule rooms.
                </p>
              </div>
              <span className="text-xs font-semibold text-cyan-700 dark:text-cyan-400 mt-4">Post Update →</span>
            </Link>
            <Link
              to="/attendance"
              className="p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-cyan-500 transition-colors flex flex-col justify-between"
            >
              <div>
                <BarChart3 className="w-5 h-5 text-violet-600" />
                <h3 className="font-display font-bold text-base mt-3">Student Attendance</h3>
                <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
                  Record class sessions and monitor student eligibility.
                </p>
              </div>
              <span className="text-xs font-semibold text-cyan-700 dark:text-cyan-400 mt-4">Mark Attendance →</span>
            </Link>
          </div>
        )}

        {/* WORKER SECTION */}
        {user.role === 'worker' && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
              <p className="text-xs text-slate-500">Staff Assignment</p>
              <h3 className="font-display text-lg font-bold mt-1">{user.fullName}</h3>
              <p className="text-sm text-slate-600 dark:text-slate-300 mt-1 capitalize">
                Category: {user.workerProfile?.workCategory}
              </p>
              <p className="text-xs font-mono text-slate-500 mt-3">
                ID: {user.workerProfile?.workerId} · {user.workerProfile?.assignedArea}
              </p>
            </div>
            <Link
              to="/worker"
              className="p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-cyan-500 transition-colors"
            >
              <ClipboardCheck className="w-5 h-5 text-cyan-600" />
              <h3 className="font-display font-bold text-base mt-3">Daily Tasks & Status</h3>
              <p className="font-mono text-2xl font-bold tabular-nums mt-2">{pendingTasks.length} Pending</p>
              <p className="text-xs text-slate-500 mt-1">Pending, In Progress, and Completed workflow</p>
            </Link>
            <Link
              to="/worker"
              className="p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-cyan-500 transition-colors"
            >
              <Wrench className="w-5 h-5 text-amber-600" />
              <h3 className="font-display font-bold text-base mt-3">Maintenance Requests</h3>
              <p className="font-mono text-2xl font-bold tabular-nums mt-2">{openComplaints.length} Open</p>
              <p className="text-xs text-slate-500 mt-1">Inspect repair tickets & add notes</p>
            </Link>
            <Link
              to="/worker"
              className="p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-cyan-500 transition-colors"
            >
              <ShieldAlert className="w-5 h-5 text-red-600" />
              <h3 className="font-display font-bold text-base mt-3">Emergency Alerts</h3>
              <p className="font-mono text-2xl font-bold tabular-nums mt-2">{emergencyAlerts.length} Active</p>
              <p className="text-xs text-slate-500 mt-1">Broadcast urgent campus alerts</p>
            </Link>
          </div>
        )}

        {user.role === 'admin' && adminOverview && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              { label: 'Students', val: adminOverview.stats.totalStudents },
              { label: 'Teachers', val: adminOverview.stats.totalTeachers },
              { label: 'Pending Approvals', val: adminOverview.stats.pendingApprovals },
              { label: 'Active Complaints', val: adminOverview.stats.activeComplaints },
              { label: 'Library Occupied', val: `${adminOverview.stats.libraryOccupied}/${adminOverview.stats.libraryTotal}` },
              { label: 'Canteen Orders', val: adminOverview.stats.totalOrders },
              { label: 'Approved Events', val: adminOverview.stats.upcomingEvents },
              { label: 'Marketplace Items', val: adminOverview.stats.marketplaceListings },
            ].map((k) => (
              <div key={k.label} className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
                <p className="text-xs text-slate-500 dark:text-slate-400">{k.label}</p>
                <p className="font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-white mt-2">{k.val}</p>
              </div>
            ))}
          </div>
        )}

        {/* Quick Module Links */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {[
            { label: 'AI Lost & Found', to: '/lost-found', icon: Search },
            { label: 'Marketplace', to: '/marketplace', icon: ShoppingBag },
            { label: 'Campus Navigation', to: '/navigation', icon: Compass },
            { label: 'Event Buddy', to: '/events', icon: Calendar },
          ].map((q) => {
            const Icon = q.icon;
            return (
              <Link
                key={q.to}
                to={q.to}
                className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-cyan-500 transition-colors flex items-center justify-between gap-2"
              >
                <span className="flex items-center gap-2.5 text-sm font-medium truncate">
                  <Icon className="w-4 h-4 text-cyan-600 shrink-0" />
                  <span className="truncate">{q.label}</span>
                </span>
                <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
              </Link>
            );
          })}
        </div>

        {/* Notice Board & Class Updates */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">Notice Board & Schedule Updates</h3>
            <Link to="/notifications" className="text-xs font-semibold text-cyan-700 dark:text-cyan-400 hover:underline">
              Open Notice Board
            </Link>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {scheduleUpdates.slice(0, 2).map((sch) => (
              <div key={sch.id} className="p-5 rounded-xl border border-amber-200 dark:border-amber-900/60 bg-white dark:bg-slate-900 space-y-2">
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span className="font-mono">{sch.courseCode} · {sch.room}</span>
                  <span className="font-semibold text-amber-700 dark:text-amber-400">{sch.changeType}</span>
                </div>
                <h4 className="font-display font-semibold text-slate-900 dark:text-white">{sch.courseName}</h4>
                <p className="text-xs font-mono text-slate-600 dark:text-slate-300">
                  {sch.originalSlot} → {sch.updatedSlot}
                </p>
                <p className="text-sm text-slate-600 dark:text-slate-300">{sch.reason}</p>
              </div>
            ))}
            {announcements.slice(0, 4).map((ann) => (
              <div key={ann.id} className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-2">
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span>{ann.department}</span>
                  <span>{ann.authorName}</span>
                </div>
                <h4 className="font-display font-semibold text-slate-900 dark:text-white">{ann.title}</h4>
                <p className="text-sm text-slate-600 dark:text-slate-300">{ann.aiSummary || ann.content}</p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </AppLayout>
  );
}
