import type { ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { LandingPage } from './pages/LandingPage';
import { LoginPage, RegisterPage } from './pages/AuthPages';
import { DashboardPage } from './pages/DashboardPage';
import { AssistantPage } from './pages/AssistantPage';
import { LibraryPage } from './pages/LibraryPage';
import { CanteenPage } from './pages/CanteenPage';
import { LostFoundPage } from './pages/LostFoundPage';
import { EventsPage } from './pages/EventsPage';
import { MarketplacePage } from './pages/MarketplacePage';
import { ComplaintsPage } from './pages/ComplaintsPage';
import { NavigationPage } from './pages/NavigationPage';
import { NotificationsPage } from './pages/NotificationsPage';
import { AdminConsolePage } from './pages/AdminConsolePage';
import { AttendancePage } from './pages/AttendancePage';
import { TeacherAssistantPage } from './pages/TeacherAssistantPage';
import { WorkerHubPage } from './pages/WorkerHubPage';

function ProtectedRoute({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 text-sm text-slate-500">
        Loading CampusOne AI...
      </div>
    );
  }
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  return <>{children}</>;
}

function RoleRoute({ roles, children }: { roles: string[]; children: ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (!user) return <Navigate to="/login" replace />;
  if (!roles.includes(user.role)) return <Navigate to="/dashboard" replace />;
  return <>{children}</>;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />

          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                <DashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/assistant"
            element={
              <ProtectedRoute>
                <AssistantPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/attendance"
            element={
              <RoleRoute roles={['student', 'teacher', 'admin']}>
                <AttendancePage />
              </RoleRoute>
            }
          />
          <Route
            path="/teacher-ai"
            element={
              <RoleRoute roles={['teacher', 'admin']}>
                <TeacherAssistantPage />
              </RoleRoute>
            }
          />
          <Route
            path="/worker"
            element={
              <RoleRoute roles={['worker', 'admin']}>
                <WorkerHubPage />
              </RoleRoute>
            }
          />
          <Route
            path="/library"
            element={
              <ProtectedRoute>
                <LibraryPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/canteen"
            element={
              <ProtectedRoute>
                <CanteenPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/lost-found"
            element={
              <ProtectedRoute>
                <LostFoundPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/events"
            element={
              <ProtectedRoute>
                <EventsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/marketplace"
            element={
              <ProtectedRoute>
                <MarketplacePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/complaints"
            element={
              <ProtectedRoute>
                <ComplaintsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/navigation"
            element={
              <ProtectedRoute>
                <NavigationPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/notifications"
            element={
              <ProtectedRoute>
                <NotificationsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin"
            element={
              <RoleRoute roles={['admin']}>
                <AdminConsolePage />
              </RoleRoute>
            }
          />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
