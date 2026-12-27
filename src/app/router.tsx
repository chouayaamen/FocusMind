import { lazy, Suspense } from 'react';
import { Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { PageLoading } from '../components/PageLoading';
import { ErrorBoundary } from '../components/ErrorBoundary';
import { useAppServicesPresent } from './providers/app-services-context';
import { AppProviders } from './providers/AppProviders';
import { useAuth } from './providers/auth-context';
import { AppShell } from './layout/AppShell';
import { PublicLayout } from './layout/PublicLayout';
import { buildSignInUrl } from '../lib/safe-redirect';

const LandingPage = lazy(() => import('../pages/public/LandingPage'));
const FeaturesPage = lazy(() => import('../pages/public/FeaturesPage'));
const HowItWorksPage = lazy(() => import('../pages/public/HowItWorksPage'));
const PrivacyPage = lazy(() => import('../pages/public/PrivacyPage'));
const SignUpPage = lazy(() => import('../pages/auth/SignUpPage'));
const SignInPage = lazy(() => import('../pages/auth/SignInPage'));
const ForgotPasswordPage = lazy(() => import('../pages/auth/ForgotPasswordPage'));
const ResetPasswordPage = lazy(() => import('../pages/auth/ResetPasswordPage'));
const AuthCallbackPage = lazy(() => import('../pages/auth/AuthCallbackPage'));
const OnboardingPage = lazy(() => import('../pages/OnboardingPage'));
const DashboardPage = lazy(() => import('../pages/DashboardPage'));
const StudySessionPage = lazy(() => import('../pages/StudySessionPage'));
const AnalyticsRoute = lazy(() => import('../pages/AnalyticsRoute'));
const AICoachPage = lazy(() => import('../pages/AICoachPage'));
const SettingsPage = lazy(() => import('../pages/SettingsPage'));
const NotFoundPage = lazy(() => import('../pages/NotFoundPage'));

function AuthSplash() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--bg)] text-[var(--text)]">
      <div
        role="status"
        aria-live="polite"
        className="flex flex-col items-center gap-3 text-sm text-[var(--text-muted)]"
      >
        <span
          className="h-7 w-7 animate-spin rounded-full border-2 border-[var(--border-strong)] border-t-[var(--primary)]"
          aria-hidden="true"
        />
        Restoring your session…
      </div>
    </div>
  );
}

/** Blocks protected routes until an authenticated session exists; preserves intended destination. */
export function RequireAuth() {
  const { status } = useAuth();
  const location = useLocation();
  if (status === 'loading') return <AuthSplash />;
  if (status !== 'authenticated') {
    const intended = `${location.pathname}${location.search}${location.hash}`;
    return <Navigate to={buildSignInUrl(intended === '/' ? null : intended)} replace />;
  }
  return <Outlet />;
}

/** Auth screens redirect already-authenticated users to the app. */
export function PublicOnlyAuth() {
  const { status } = useAuth();
  if (status === 'loading') return <AuthSplash />;
  if (status === 'authenticated') return <Navigate to="/dashboard" replace />;
  return <Outlet />;
}

/** Legacy /history bookmarks land on the session-history view inside /analytics. */
function LegacyHistoryRedirect() {
  const location = useLocation();
  const params = new URLSearchParams(location.search);
  params.set('view', 'history');
  return <Navigate to={`/analytics?${params.toString()}`} replace />;
}

/** Mounts local-intelligence services for the signed-in account, keyed by user id. */
function AuthenticatedApp() {
  const { user } = useAuth();
  const servicesPresent = useAppServicesPresent();
  if (!user) return null;
  if (servicesPresent) return <Outlet />;
  return (
    <AppProviders key={user.id} userId={user.id}>
      <Outlet />
    </AppProviders>
  );
}

export function AppRoutes() {
  return (
    <ErrorBoundary>
      <Suspense fallback={<PageLoading />}>
        <Routes>
          {/* Landing page (standalone design) */}
          <Route path="/" element={<LandingPage />} />

          {/* Public website */}
          <Route element={<PublicLayout />}>
            <Route path="/features" element={<FeaturesPage />} />
            <Route path="/how-it-works" element={<HowItWorksPage />} />
            <Route path="/privacy" element={<PrivacyPage />} />
          </Route>

          {/* Auth */}
          <Route element={<PublicOnlyAuth />}>
            <Route path="/auth/sign-up" element={<SignUpPage />} />
            <Route path="/auth/sign-in" element={<SignInPage />} />
          </Route>
          <Route path="/auth/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/auth/reset-password" element={<ResetPasswordPage />} />
          <Route path="/auth/callback" element={<AuthCallbackPage />} />

          {/* Authenticated application */}
          <Route element={<RequireAuth />}>
            <Route element={<AuthenticatedApp />}>
              <Route path="/onboarding" element={<OnboardingPage />} />
              <Route element={<AppShell />}>
                <Route path="/dashboard" element={<DashboardPage />} />
                <Route path="/focus" element={<StudySessionPage />} />
                <Route path="/analytics" element={<AnalyticsRoute />} />
                <Route path="/history" element={<LegacyHistoryRedirect />} />
                <Route path="/coach" element={<AICoachPage />} />
                <Route path="/settings" element={<SettingsPage />} />
                {/* Legacy v1 routes remain accessible as aliases */}
                <Route path="/session" element={<Navigate to="/focus" replace />} />
              </Route>
            </Route>
          </Route>

          {/* Not found */}
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </Suspense>
    </ErrorBoundary>
  );
}
