import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  Camera,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  ShieldCheck,
  Sparkles,
  Square,
  Timer,
  X,
  type LucideIcon,
} from 'lucide-react';
import { copy } from '../../i18n';
import { cn } from '../../lib/cn';
import { Logo } from '../../components/Brand';
import { UserAvatar } from '../../components/Avatar';
import { displayName } from '../../lib/profile';
import { ConfirmDialog, DropdownMenu } from '../../components/ui/overlays';
import { PrivacyChip } from '../../components/ui/misc';
import { buttonClasses } from '../../components/ui/button-variants';
import { useAuth } from '../providers/auth-context';
import { useCamera } from '../providers/camera-context';
import { useSessionManager, useSessionSnapshot } from '../providers/session-context';
import './app-shell.css';

interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  end?: boolean;
}

const NAV_ITEMS: readonly NavItem[] = [
  { to: '/dashboard', label: copy.nav.dashboard, icon: LayoutDashboard, end: true },
  { to: '/focus', label: 'Focus', icon: Timer },
  { to: '/analytics', label: copy.nav.analytics, icon: BarChart3 },
  { to: '/coach', label: copy.nav.coach, icon: Sparkles },
  { to: '/settings', label: copy.nav.settings, icon: Settings },
];

function titleForPath(pathname: string): string {
  const item = NAV_ITEMS.find((entry) => entry.to === pathname);
  if (item) return item.label;
  if (pathname === '/history') return copy.nav.history;
  return copy.errors.routeTitle;
}

function formatElapsed(activeMs: number): string {
  const totalSeconds = Math.max(0, Math.floor(activeMs / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function AppShell() {
  const location = useLocation();
  const navigate = useNavigate();
  const { status: cameraStatus, stopCamera } = useCamera();
  const sessionManager = useSessionManager();
  const session = useSessionSnapshot();
  const { user, signOut } = useAuth();
  const [openNavPath, setOpenNavPath] = useState<string | null>(null);
  const mobileOpen = openNavPath === location.pathname;
  const cameraActive = cameraStatus.phase === 'active';
  const cameraRequesting = cameraStatus.phase === 'requesting';
  const sessionLive =
    session.state === 'active' || session.state === 'paused' || session.state === 'starting';
  const [confirmSignOut, setConfirmSignOut] = useState(false);

  useEffect(() => {
    document.title = `${titleForPath(location.pathname)} · ${copy.app.name}`;
  }, [location.pathname]);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpenNavPath(null);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [mobileOpen]);

  const handleGlobalCameraStop = async () => {
    if (session.state === 'active') {
      await sessionManager.stopCameraImmediately();
      return;
    }
    if (session.state === 'starting' && session.startedAt === null) {
      await sessionManager.cancelStart().catch(() => undefined);
      return;
    }
    await stopCamera();
  };

  const performSignOut = async () => {
    setConfirmSignOut(false);
    try {
      if (session.state === 'active' || session.state === 'paused') {
        await sessionManager.stop().catch(() => undefined);
      } else if (session.state === 'starting') {
        await sessionManager.cancelStart().catch(() => undefined);
      }
      await stopCamera().catch(() => undefined);
    } finally {
      try {
        await signOut();
      } finally {
        navigate('/auth/sign-in', { replace: true });
      }
    }
  };

  const requestSignOut = () => {
    if (session.state === 'active' || session.state === 'paused' || session.state === 'starting') {
      setConfirmSignOut(true);
    } else {
      void performSignOut();
    }
  };

  const renderNav = (onNavigate?: () => void) => (
    <nav aria-label={copy.nav.label} className="flex flex-col gap-1">
      {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
        <NavLink
          key={to}
          to={to}
          end={end}
          onClick={onNavigate}
          className={({ isActive }) =>
            cn(
              'flex h-10 items-center gap-3 rounded-[10px] px-3 text-sm font-medium transition-colors',
              isActive
                ? 'bg-[var(--surface-active)] text-[var(--primary-text)]'
                : 'text-[var(--text-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--text)]',
            )
          }
        >
          <Icon className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
          <span>{label}</span>
        </NavLink>
      ))}
    </nav>
  );

  const accountMenu = (
    <DropdownMenu
      label="Account menu"
      placement="top"
      trigger={
        <span className="flex min-w-0 items-center gap-2.5 rounded-[10px] px-1.5 py-1 transition-colors hover:bg-[var(--surface-hover)]">
          <UserAvatar user={user} size="sm" />
          <span className="hidden min-w-0 text-left leading-tight xl:block">
            <span className="block truncate text-[13px] font-medium text-[var(--text)]">
              {displayName(user)}
            </span>
            <span className="block truncate text-[11px] text-[var(--text-subtle)]">
              {user?.email}
            </span>
          </span>
        </span>
      }
      items={[
        {
          id: 'settings',
          label: copy.nav.settings,
          icon: <Settings className="h-4 w-4" aria-hidden="true" />,
          onSelect: () => navigate('/settings'),
        },
        {
          id: 'signout',
          label: 'Sign out',
          icon: <LogOut className="h-4 w-4" aria-hidden="true" />,
          onSelect: requestSignOut,
          danger: true,
        },
      ]}
    />
  );

  return (
    <div className="app-shell min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-[10px] focus:bg-[var(--primary)] focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-[var(--primary-foreground)] focus:shadow-lg"
      >
        {copy.nav.skipToContent}
      </a>

      <div className="lg:grid lg:min-h-screen lg:grid-cols-[256px_minmax(0,1fr)]">
        <aside className="app-sidebar hidden border-r border-[var(--border)] bg-[var(--surface)] lg:sticky lg:top-0 lg:flex lg:h-screen lg:flex-col lg:justify-between">
          <div className="space-y-6 p-4">
            <div className="flex items-center justify-between px-1 pt-1">
              <NavLink to="/dashboard" aria-label={copy.app.name} className="rounded-lg">
                <Logo showAi={false} />
              </NavLink>
            </div>
            <div>
              <p className="mb-2 px-3 text-[11px] font-semibold tracking-[0.08em] text-[var(--text-subtle)] uppercase">
                Workspace
              </p>
              {renderNav()}
            </div>
          </div>
          <div className="space-y-3 border-t border-[var(--border)] p-4">
            {sessionLive ? (
              <NavLink
                to="/focus"
                className="flex items-center justify-between rounded-xl bg-[var(--primary-soft)] px-3 py-2.5 text-xs font-medium text-[var(--primary-text)]"
              >
                <span className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-[var(--accent)]" aria-hidden="true" />
                  Focus session live
                </span>
                <span className="font-mono">{formatElapsed(session.activeMs)}</span>
              </NavLink>
            ) : null}
            <div className="app-sidebar-privacy flex items-start gap-2 rounded-2xl bg-[var(--success-soft)] px-3 py-2.5 text-xs leading-relaxed text-[var(--success-text)]">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{copy.app.privacySidebarNote}</span>
            </div>
            {accountMenu}
          </div>
        </aside>

        <div className="min-w-0">
          {cameraActive || cameraRequesting ? (
            <div
              data-testid="active-camera-indicator"
              className="flex flex-wrap items-center justify-between gap-2 border-b border-[color-mix(in_srgb,var(--warning)_40%,transparent)] bg-[var(--warning-soft)] px-4 py-2.5 text-[var(--text)] shadow-sm sm:px-6 lg:sticky lg:top-0 lg:z-30 lg:px-8"
            >
              <p role="status" className="flex items-center gap-2 text-sm font-semibold">
                <span className="relative flex h-2.5 w-2.5 shrink-0" aria-hidden="true">
                  {cameraActive ? (
                    <span className="absolute inline-flex h-full w-full rounded-full bg-[var(--warning)] opacity-60 motion-safe:animate-ping" />
                  ) : null}
                  <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-[var(--warning)]" />
                </span>
                <Camera className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  {cameraActive
                    ? copy.camera.globalIndicatorActive
                    : copy.camera.globalIndicatorRequesting}
                </span>
              </p>
              <button
                type="button"
                onClick={() => void handleGlobalCameraStop()}
                className="inline-flex items-center gap-1.5 rounded-[10px] border border-[var(--border-strong)] bg-[var(--surface)] px-3 py-1.5 text-xs font-semibold text-[var(--text)] shadow-sm transition-colors hover:bg-[var(--surface-hover)]"
              >
                <Square className="h-3.5 w-3.5" aria-hidden="true" />
                {copy.camera.globalStop}
              </button>
            </div>
          ) : null}

          <header className="app-mobile-header sticky top-0 z-30 border-b border-[var(--border)] bg-[var(--surface-glass)] backdrop-blur-xl lg:hidden">
            <div className="flex items-center justify-between gap-3 px-4 py-3">
              <NavLink to="/dashboard" aria-label={copy.app.name} className="rounded-lg">
                <Logo showAi={false} />
              </NavLink>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  aria-label={mobileOpen ? copy.nav.closeMenu : copy.nav.openMenu}
                  aria-expanded={mobileOpen}
                  aria-controls="mobile-navigation"
                  onClick={() => setOpenNavPath(mobileOpen ? null : location.pathname)}
                  className="inline-flex h-10 w-10 items-center justify-center rounded-[10px] border border-[var(--border-strong)] bg-[var(--surface)] text-[var(--text-muted)] hover:bg-[var(--surface-hover)]"
                >
                  {mobileOpen ? (
                    <X className="h-5 w-5" aria-hidden="true" />
                  ) : (
                    <Menu className="h-5 w-5" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>
            {mobileOpen ? (
              <div id="mobile-navigation" className="border-t border-[var(--border)] px-4 py-3">
                <nav aria-label="Mobile navigation" className="flex flex-col gap-1">
                  {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
                    <NavLink
                      key={to}
                      to={to}
                      end={end}
                      onClick={() => setOpenNavPath(null)}
                      className={({ isActive }) =>
                        cn(
                          'flex h-12 items-center gap-3 rounded-[10px] px-3 text-base font-medium transition-colors',
                          isActive
                            ? 'bg-[var(--surface-active)] text-[var(--primary-text)]'
                            : 'text-[var(--text-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--text)]',
                        )
                      }
                    >
                      <Icon className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
                      <span>{label}</span>
                    </NavLink>
                  ))}
                </nav>
                <div className="mt-3 flex items-center justify-between gap-2 border-t border-[var(--border)] pt-3">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <UserAvatar user={user} size="md" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-[var(--text)]">
                        {displayName(user)}
                      </p>
                      <p className="truncate text-xs text-[var(--text-subtle)]">{user?.email}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setOpenNavPath(null);
                      requestSignOut();
                    }}
                    className={buttonClasses('secondary', 'sm')}
                  >
                    <LogOut className="h-3.5 w-3.5" aria-hidden="true" /> Sign out
                  </button>
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <PrivacyChip />
                </div>
              </div>
            ) : null}
          </header>

          <main
            id="main-content"
            tabIndex={-1}
            className="mx-auto w-full max-w-[1280px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8"
          >
            <Outlet />
          </main>

          <footer className="app-footer mx-auto flex w-full max-w-[1280px] flex-wrap items-center justify-between gap-2 px-4 pb-6 text-xs text-[var(--text-subtle)] sm:px-6 lg:px-8">
            <p>
              {copy.app.name} — {copy.app.tagline}
            </p>
            <p>Cloud identity · Local intelligence</p>
          </footer>
        </div>
      </div>

      <ConfirmDialog
        open={confirmSignOut}
        title="End session and sign out?"
        description="A focus session is in progress. Signing out will end it safely and turn off the camera. Your local history stays on this device."
        confirmLabel="End and sign out"
        cancelLabel="Keep focusing"
        destructive
        onConfirm={() => void performSignOut()}
        onCancel={() => setConfirmSignOut(false)}
      />
    </div>
  );
}
