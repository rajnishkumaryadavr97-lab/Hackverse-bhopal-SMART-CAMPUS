import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  Bot,
  ClipboardCheck,
  Compass,
  Moon,
  ShieldCheck,
  Sparkles,
  Sun,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { BrandLogo } from '../components/BrandLogo';

export function LandingPage() {
  const { user, theme, toggleTheme, logout } = useAuth();

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Top Bar Contract: Brand wordmark — 4 concise nav links — 1 primary CTA */}
      <header className="sticky top-0 z-40 bg-white/95 dark:bg-slate-950/95 backdrop-blur border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <Link to="/" className="whitespace-nowrap shrink-0">
            <BrandLogo size="md" />
          </Link>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-300">
            <a href="#capabilities" className="hover:text-slate-900 dark:hover:text-white hover:underline underline-offset-4 whitespace-nowrap shrink-0">
              Capabilities
            </a>
            <a href="#modules" className="hover:text-slate-900 dark:hover:text-white hover:underline underline-offset-4 whitespace-nowrap shrink-0">
              Modules
            </a>
            <a href="#roles" className="hover:text-slate-900 dark:hover:text-white hover:underline underline-offset-4 whitespace-nowrap shrink-0">
              Campus Roles
            </a>
            <a href="#security" className="hover:text-slate-900 dark:hover:text-white hover:underline underline-offset-4 whitespace-nowrap shrink-0">
              Verification
            </a>
          </nav>

          <div className="flex items-center shrink-0">
            <Link
              to={user ? '/dashboard' : '/login'}
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-slate-900 text-white hover:bg-slate-800 dark:bg-cyan-600 dark:hover:bg-cyan-500 whitespace-nowrap shrink-0"
            >
              {user ? 'Open Workspace' : 'Sign In'}
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="campus-grid-backdrop border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-6 pt-12 pb-16 lg:pt-20 lg:pb-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-between space-y-8">
              <div className="space-y-5">
                <p className="text-sm font-medium text-cyan-700 dark:text-cyan-400">
                  Smart Campus Ecosystem · Role-Verified Platform
                </p>
                <h1 className="font-display text-[clamp(2.25rem,4vw,3.5rem)] font-bold tracking-tight text-slate-900 dark:text-white leading-[1.08] text-balance">
                  One Campus. One Platform. Smarter Experiences.
                </h1>
                <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 max-w-xl leading-relaxed">
                  CampusOne AI connects students, faculty, campus staff, and administrators in one live workspace—combining attendance tracking, AI teaching tools, QR library seating, canteen ordering, and campus operations.
                </p>
              </div>

              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-4">
                  <Link
                    to={user ? '/dashboard' : '/register'}
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-lg text-sm font-semibold bg-cyan-600 hover:bg-cyan-700 text-white whitespace-nowrap shrink-0"
                  >
                    <span>{user ? 'Go to Dashboard' : 'Register Account'}</span>
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                  {user ? (
                    <button
                      onClick={() => void logout()}
                      className="inline-flex items-center px-5 py-3 rounded-lg text-sm font-semibold border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
                    >
                      Logout ({user.fullName.split(' ')[0]})
                    </button>
                  ) : (
                    <Link
                      to="/login"
                      className="inline-flex items-center px-5 py-3 rounded-lg text-sm font-semibold border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
                    >
                      Sign In or Setup Admin
                    </Link>
                  )}
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Backed by real-time Socket.IO state, role-scoped JWT security, and Google Gemini grounded responses.
                </p>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="relative h-full min-h-[300px] sm:min-h-[380px] rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-900">
                <img
                  src="/src/assets/images/hero_campus_ecosystem_1796711689252.jpg"
                  alt="CampusOne AI university glass library pavilion and student atrium"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/25 to-transparent" />
                <div className="absolute bottom-6 left-6 right-6 text-white flex items-end justify-between gap-4">
                  <div className="space-y-1">
                    <p className="text-xs font-mono text-cyan-300">Central Smart Library · Atrium Cafe · Turing Block</p>
                    <p className="text-sm text-slate-100 max-w-md">
                      Live seat locking, canteen queue timing, academic tracking, and maintenance dispatch from one interface.
                    </p>
                  </div>
                  <BrandLogo size="lg" showText={false} className="hidden sm:inline-flex" />
                </div>
              </div>
            </div>
          </div>

          {/* Full-Width 4-Column Proof Strip */}
          <div className="mt-12 grid grid-cols-2 lg:grid-cols-4 gap-6 border-t border-slate-200 dark:border-slate-800 pt-8">
            <div>
              <p className="font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-white">24 Seats</p>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">Atomic QR library check-in & auto-expiry</p>
            </div>
            <div>
              <p className="font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-white">12 Modules</p>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">Unified across academic & campus operations</p>
            </div>
            <div>
              <p className="font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-white">4 Roles</p>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">Student, Teacher, Worker & Admin RBAC</p>
            </div>
            <div>
              <p className="font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-white">Live Sync</p>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">Socket.IO broadcasts & Gemini AI grounding</p>
            </div>
          </div>
        </div>
      </section>

      {/* Capabilities Asymmetric Bento Grid */}
      <section id="capabilities" className="max-w-7xl mx-auto px-6 py-16">
        <div className="max-w-2xl mb-10">
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white text-balance">
            Built around daily college workflows
          </h2>
          <p className="text-slate-600 dark:text-slate-300 mt-2">
            Every workflow runs against server-verified campus records—no invented seat availability, attendance counts, or queue metrics.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 p-6 sm:p-8 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col justify-between gap-6">
            <div>
              <div className="flex items-center justify-between gap-4">
                <span className="text-sm font-semibold text-cyan-700 dark:text-cyan-400">01. Real-Time Library & Canteen</span>
                <BookOpen className="w-5 h-5 text-slate-400" />
              </div>
              <h3 className="font-display text-xl font-bold text-slate-900 dark:text-white mt-3">
                QR Seat Allocation & Table-Side Food Ordering
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-300 mt-2 leading-relaxed">
                Students scan entrance or desk QR codes to occupy library seats with atomic concurrency locking and automatic timeout release. In the canteen, selecting a table QR submits kitchen orders straight to staff screens with live status updates.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-slate-100 dark:border-slate-800">
              <div className="aspect-[4/3] rounded-xl overflow-hidden bg-slate-100 dark:bg-slate-800">
                <img
                  src="/src/assets/images/canteen_masala_bowl_1796711687853.jpg"
                  alt="Smart Canteen freshly prepared paneer herb rice bowl"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="aspect-[4/3] rounded-xl overflow-hidden bg-slate-100 dark:bg-slate-800">
                <img
                  src="/src/assets/images/lost_found_laptop_bag_1796711690602.jpg"
                  alt="Library bench with backpack and headphones for AI Lost and Found"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          </div>

          <div className="space-y-6">
            <div className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-violet-700 dark:text-violet-400">02. Gemini Intelligence</span>
                <Bot className="w-5 h-5 text-slate-400" />
              </div>
              <h3 className="font-display text-lg font-bold mt-3">Grounded Assistant & Faculty Studio</h3>
              <p className="text-sm text-slate-600 dark:text-slate-300 mt-2 leading-relaxed">
                Gemini powers live campus Q&A, teacher lecture notes and quiz generation, multimodal Lost & Found matching, and automated complaint triage.
              </p>
            </div>

            <div className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-cyan-700 dark:text-cyan-400">03. Academics & Dispatch</span>
                <Compass className="w-5 h-5 text-slate-400" />
              </div>
              <h3 className="font-display text-lg font-bold mt-3">Attendance, Schedule Alerts & Facilities</h3>
              <p className="text-sm text-slate-600 dark:text-slate-300 mt-2 leading-relaxed">
                Students track subject attendance and class cancellations while maintenance teams coordinate daily tasks, repairs, and urgent campus alerts.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Modules Directory (12 Balanced Cards in 4x3 Grid) */}
      <section id="modules" className="max-w-7xl mx-auto px-6 py-16 border-t border-slate-200 dark:border-slate-800">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
              Twelve integrated campus modules
            </h2>
            <p className="text-slate-600 dark:text-slate-300 mt-2">
              Every module shares authenticated role permissions and live Socket.IO event streams.
            </p>
          </div>
          <Link to="/register" className="text-sm font-semibold text-cyan-700 dark:text-cyan-400 hover:underline whitespace-nowrap shrink-0">
            Create an account to explore →
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { num: '01', name: 'AI Campus Assistant', desc: 'Live database-grounded Gemini Q&A' },
            { num: '02', name: 'Attendance Tracker', desc: 'Subject percentages & 75% benchmark' },
            { num: '03', name: 'AI Teacher Studio', desc: 'Lecture notes, MCQs & schedule updates' },
            { num: '04', name: 'Worker Operations Hub', desc: 'Daily tasks, repair tickets & alerts' },
            { num: '05', name: 'Smart Library', desc: 'QR entry & atomic seat reservation map' },
            { num: '06', name: 'Smart Canteen & Rush', desc: 'Table QR ordering & wait prediction' },
            { num: '07', name: 'AI Lost & Found', desc: 'Photo matching, search & relay chat' },
            { num: '08', name: 'Campus Events', desc: 'Event discovery & personalized picks' },
            { num: '09', name: 'Student Marketplace', desc: 'Textbooks, notes & lab equipment' },
            { num: '10', name: 'Complaint Portal', desc: 'AI priority triage & worker dispatch' },
            { num: '11', name: 'Campus Navigation', desc: 'Buildings, labs & walking routes' },
            { num: '12', name: 'Notice Board', desc: 'Announcements, schedules & live alerts' },
          ].map((m) => (
            <div
              key={m.num}
              className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-cyan-500/70 transition-colors"
            >
              <p className="font-mono text-xs text-slate-400 tabular-nums">{m.num}</p>
              <p className="font-display font-semibold text-slate-900 dark:text-white mt-2">{m.name}</p>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">{m.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Role-Based Access Section */}
      <section id="roles" className="max-w-7xl mx-auto px-6 py-16 border-t border-slate-200 dark:border-slate-800">
        <div className="max-w-2xl mb-10">
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            Dedicated portals for every campus role
          </h2>
          <p className="text-slate-600 dark:text-slate-300 mt-2">
            Accounts verify against official college records or administrator approval before privileged tools unlock.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6" id="security">
          {[
            {
              role: 'Student Portal',
              icon: BarChart3,
              desc: 'Attendance tracker, campus navigation, lost & found search, complaint tracking, notice board, library seats, and canteen ordering.',
            },
            {
              role: 'Faculty & Teachers',
              icon: Sparkles,
              desc: 'AI lecture notes and quiz generator, student announcements, class cancellation or schedule updates, and attendance marking.',
            },
            {
              role: 'Campus Workers',
              icon: ClipboardCheck,
              desc: 'Daily task assignments, Pending / In Progress / Completed status workflow, repair requests, and urgent emergency alerts.',
            },
            {
              role: 'Administrators',
              icon: ShieldCheck,
              desc: 'Verify staff and students, import official CSV directories, approve campus events, and monitor operations analytics.',
            },
          ].map((r) => {
            const Icon = r.icon;
            return (
              <div
                key={r.role}
                className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col justify-between gap-4"
              >
                <div>
                  <Icon className="w-5 h-5 text-cyan-600 dark:text-cyan-400" />
                  <h3 className="font-display font-bold text-base text-slate-900 dark:text-white mt-4">{r.role}</h3>
                  <p className="text-sm text-slate-600 dark:text-slate-300 mt-2 leading-relaxed">{r.desc}</p>
                </div>
                <Link
                  to="/register"
                  className="text-xs font-semibold text-cyan-700 dark:text-cyan-400 hover:underline whitespace-nowrap"
                >
                  Open {r.role.split(' ')[0]} Setup →
                </Link>
              </div>
            );
          })}
        </div>
      </section>

      {/* Quiet Footer */}
      <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        <div className="max-w-7xl mx-auto px-6 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400">
          <div className="flex items-center gap-3">
            <BrandLogo size="sm" />
            <span aria-hidden="true">·</span>
            <span>One Campus. One Platform. Smarter Experiences.</span>
          </div>
          <div className="flex items-center gap-4">
            <button
              onClick={toggleTheme}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
            >
              {theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
              <span>{theme === 'dark' ? 'Light Mode' : 'Dark Mode'}</span>
            </button>
            <Link to="/login" className="hover:text-slate-900 dark:hover:text-white whitespace-nowrap">
              Sign In
            </Link>
            <Link to="/register" className="hover:text-slate-900 dark:hover:text-white whitespace-nowrap">
              Register
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
