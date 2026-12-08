import { useEffect, useState, type ReactNode } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  BarChart3,
  Bell,
  BookOpen,
  Bot,
  Calendar,
  ClipboardCheck,
  Compass,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Search,
  ShieldAlert,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Sun,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { api } from '../lib/api';
import { getSocket } from '../lib/socket';
import { useAuth } from '../context/AuthContext';
import { BrandLogo } from './BrandLogo';
import type { EmergencyAlertItem } from '../types';

interface NavItem {
  label: string;
  to: string;
  icon: typeof LayoutDashboard;
  group: 'Workspace' | 'Campus Services' | 'Administration';
  roles?: string[];
  badge?: number;
}

export function AppLayout({ title, children }: { title: string; children: ReactNode }) {
  const { user, theme, toggleTheme, unreadCount, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [activeAlerts, setActiveAlerts] = useState<EmergencyAlertItem[]>([]);
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    if (!user) return;
    const loadAlerts = () => {
      api
        .get<{ alerts: EmergencyAlertItem[] }>('/worker/emergency-alerts')
        .then((res) => setActiveAlerts((res.data.alerts || []).filter((a) => a.active)))
        .catch(() => undefined);
    };
    loadAlerts();
    const sock = getSocket();
    if (sock) {
      sock.on('emergency:alert', loadAlerts);
      return () => {
        sock.off('emergency:alert', loadAlerts);
      };
    }
  }, [user]);

  const navItems: NavItem[] = [
    { label: 'Dashboard', to: '/dashboard', icon: LayoutDashboard, group: 'Workspace' },
    { label: 'AI Assistant', to: '/assistant', icon: Bot, group: 'Workspace' },
    { label: 'Attendance', to: '/attendance', icon: BarChart3, group: 'Workspace', roles: ['student', 'teacher', 'admin'] },
    { label: 'AI Teacher Studio', to: '/teacher-ai', icon: Sparkles, group: 'Workspace', roles: ['teacher', 'admin'] },
    { label: 'Worker Hub', to: '/worker', icon: ClipboardCheck, group: 'Workspace', roles: ['worker', 'admin'] },
    { label: 'Notice Board', to: '/notifications', icon: Bell, group: 'Workspace', badge: unreadCount },

    { label: 'Smart Library', to: '/library', icon: BookOpen, group: 'Campus Services' },
    { label: 'Smart Canteen', to: '/canteen', icon: UtensilsCrossed, group: 'Campus Services' },
    { label: 'Lost & Found', to: '/lost-found', icon: Search, group: 'Campus Services' },
    { label: 'Events', to: '/events', icon: Calendar, group: 'Campus Services' },
    { label: 'Marketplace', to: '/marketplace', icon: ShoppingBag, group: 'Campus Services' },
    { label: 'Complaints', to: '/complaints', icon: AlertTriangle, group: 'Campus Services' },
    { label: 'Navigation', to: '/navigation', icon: Compass, group: 'Campus Services' },

    { label: 'Admin Console', to: '/admin', icon: ShieldCheck, group: 'Administration', roles: ['admin'] },
  ];

  const visibleItems = navItems.filter((item) => !item.roles || (user && item.roles.includes(user.role)));
  const groups = (['Workspace', 'Campus Services', 'Administration'] as const).filter((g) =>
    visibleItems.some((item) => item.group === g)
  );

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const renderNavLinks = (onSelect?: () => void) => (
    <nav className="flex-1 px-3 py-4 overflow-y-auto space-y-5">
      {groups.map((groupName) => (
        <div key={groupName} className="space-y-1">
          <p className="px-3 pb-1 text-[11px] font-semibold text-slate-400 dark:text-slate-500">
            {groupName}
          </p>
          {visibleItems
            .filter((item) => item.group === groupName)
            .map((item) => {
              const Icon = item.icon;
              const active = location.pathname === item.to;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  onClick={onSelect}
                  className={`flex items-center justify-between gap-3 px-3 py-2 rounded-lg text-sm font-medium whitespace-nowrap ${
                    active
                      ? 'bg-slate-900 text-white dark:bg-cyan-500/15 dark:text-cyan-300'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/70 dark:hover:text-slate-100'
                  }`}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.badge && item.badge > 0 ? (
                    <span className="font-mono text-xs tabular-nums px-1.5 py-0.5 rounded bg-cyan-600 text-white">
                      {item.badge}
                    </span>
                  ) : null}
                </NavLink>
              );
            })}
        </div>
      ))}
    </nav>
  );

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        <div className="h-16 flex items-center px-5 border-b border-slate-200 dark:border-slate-800">
          <Link to="/" className="whitespace-nowrap">
            <BrandLogo size="sm" />
          </Link>
        </div>

        {renderNavLinks()}

        {user && (
          <div className="p-4 border-t border-slate-200 dark:border-slate-800 space-y-3 bg-slate-50/70 dark:bg-slate-900/60">
            <div className="text-sm">
              <p className="font-semibold text-slate-900 dark:text-slate-100 truncate">{user.fullName}</p>
              <p className="text-xs text-slate-500 dark:text-slate-400 capitalize truncate">
                {user.role} · {user.verificationStatus}
              </p>
            </div>
            <button
              onClick={handleLogout}
              className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        )}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-slate-950/60" onClick={() => setMobileOpen(false)} />
          <div className="relative w-72 max-w-[82vw] bg-white dark:bg-slate-900 h-full flex flex-col border-r border-slate-200 dark:border-slate-800">
            <div className="h-16 flex items-center justify-between px-5 border-b border-slate-200 dark:border-slate-800">
              <BrandLogo size="sm" />
              <button
                onClick={() => setMobileOpen(false)}
                aria-label="Close menu"
                className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {renderNavLinks(() => setMobileOpen(false))}
            {user && (
              <div className="p-4 border-t border-slate-200 dark:border-slate-800">
                <button
                  onClick={handleLogout}
                  className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Sign Out</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        <header className="h-16 sticky top-0 z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation"
              className="lg:hidden p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-slate-500 dark:text-slate-400 hidden sm:inline">CampusOne</span>
              <span className="text-slate-400 hidden sm:inline">/</span>
              <h1 className="font-display font-semibold text-slate-900 dark:text-white truncate">{title}</h1>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <button
              onClick={toggleTheme}
              aria-label="Toggle color theme"
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <Link
              to="/assistant"
              className="px-3 py-2 rounded-lg text-xs font-semibold bg-cyan-600 hover:bg-cyan-700 text-white whitespace-nowrap shrink-0"
            >
              Ask Campus AI
            </Link>
            {user && (
              <button
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Logout</span>
              </button>
            )}
          </div>
        </header>

        {user && user.verificationStatus === 'pending' && (
          <div className="bg-amber-50 dark:bg-amber-950/40 border-b border-amber-200 dark:border-amber-900 px-6 py-3 text-sm text-amber-900 dark:text-amber-200 flex items-center justify-between gap-4">
            <span>
              Your {user.role} account is pending administrator verification. Some write actions (booking seats, placing orders, publishing notices) unlock once verified.
            </span>
          </div>
        )}

        {activeAlerts.length > 0 && location.pathname !== '/worker' && location.pathname !== '/notifications' && (
          <div className="bg-red-50 dark:bg-red-950/40 border-b border-red-200 dark:border-red-900 px-6 py-2.5 text-xs text-red-900 dark:text-red-200 flex items-center justify-between gap-4">
            <span className="flex items-center gap-2 min-w-0">
              <ShieldAlert className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0" />
              <span className="truncate">
                <strong className="font-semibold">{activeAlerts[0].severity} Alert ({activeAlerts[0].location}):</strong>{' '}
                {activeAlerts[0].title}
              </span>
            </span>
            <Link
              to={user?.role === 'worker' ? '/worker' : '/notifications'}
              className="font-semibold text-red-700 dark:text-red-300 hover:underline whitespace-nowrap shrink-0"
            >
              Details →
            </Link>
          </div>
        )}

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">{children}</main>
      </div>
    </div>
  );
}
