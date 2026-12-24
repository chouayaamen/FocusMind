import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router-dom';
import { ErrorBoundary } from '../components/ErrorBoundary';
import { PageLoading } from '../components/PageLoading';
import { AppShell } from './layout/AppShell';

const DashboardPage = lazy(() => import('../pages/DashboardPage'));
const StudySessionPage = lazy(() => import('../pages/StudySessionPage'));
const AnalyticsPage = lazy(() => import('../pages/AnalyticsPage'));
const SessionHistoryPage = lazy(() => import('../pages/SessionHistoryPage'));
const AICoachPage = lazy(() => import('../pages/AICoachPage'));
const SettingsPage = lazy(() => import('../pages/SettingsPage'));
const NotFoundPage = lazy(() => import('../pages/NotFoundPage'));

export function AppRoutes() {
  return (
    <ErrorBoundary>
      <Suspense fallback={<PageLoading />}>
        <Routes>
          <Route element={<AppShell />}>
            <Route index element={<DashboardPage />} />
            <Route path="session" element={<StudySessionPage />} />
            <Route path="analytics" element={<AnalyticsPage />} />
            <Route path="history" element={<SessionHistoryPage />} />
            <Route path="coach" element={<AICoachPage />} />
            <Route path="settings" element={<SettingsPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Routes>
      </Suspense>
    </ErrorBoundary>
  );
}
