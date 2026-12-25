import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  BarChart3,
  BookOpen,
  Camera,
  History,
  LayoutDashboard,
  Menu,
  Settings,
  ShieldCheck,
  Sparkles,
  Square,
  X,
  type LucideIcon,
} from 'lucide-react';
import { copy } from '../../i18n';
import { cn } from '../../lib/cn';
import { Badge } from '../../components/ui/badge';
import { useCamera } from '../providers/camera-context';
import { useSessionManager } from '../providers/session-context';

interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  end?: boolean;
}

const NAV_ITEMS: readonly NavItem[] = [
  { to: '/', label: copy.nav.dashboard, icon: LayoutDashboard, end: true },
  { to: '/session', label: copy.nav.session, icon: BookOpen },
  { to: '/analytics', label: copy.nav.analytics, icon: BarChart3 },
  { to: '/history', label: copy.nav.history, icon: History },
  { to: '/coach', label: copy.nav.coach, icon: Sparkles },
  { to: '/settings', label: copy.nav.settings, icon: Settings },
];

function titleForPath(pathname: string): string {
  const item = NAV_ITEMS.find((entry) => entry.to === pathname);
  if (item) return item.label;
  return copy.errors.routeTitle;
}

export function AppShell() {
  const location = useLocation();
  const { status, stopCamera } = useCamera();
  const sessionManager = useSessionManager();
  const [openNavPath, setOpenNavPath] = useState<string | null>(null);
  const mobileOpen = openNavPath === location.pathname;
  const cameraActive = status.phase === 'active';
  const cameraRequesting = status.phase === 'requesting';

  const handleGlobalCameraStop = async () => {
    const session = sessionManager.getSnapshot();
    if (session.state === 'active') {
      // An active session owns the camera: stop it through SessionManager so the
      // session transitions to paused instead of silently losing monitoring.
      await sessionManager.stopCameraImmediately();
      return;
    }
    if (session.state === 'starting' && session.startedAt === null) {
      await sessionManager.cancelStart().catch(() => undefined);
      return;
    }
    await stopCamera();
  };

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
              'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
              isActive
                ? 'bg-blue-50 text-blue-800 ring-1 ring-blue-100'
                : 'text-slate-700 hover:bg-slate-100 hover:text-slate-950',
            )
          }
        >
          <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{label}</span>
        </NavLink>
      ))}
    </nav>
  );

  const brand = (
    <div className="flex items-center gap-2.5">
      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-700 text-white shadow-sm">
        <Sparkles className="h-5 w-5" aria-hidden="true" />
      </span>
      <div className="leading-tight">
        <p className="text-sm font-bold tracking-tight text-slate-950">{copy.app.name}</p>
        <p className="text-[11px] text-slate-500">{copy.app.phaseBadge}</p>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-blue-700 focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white focus:shadow-lg"
      >
        {copy.nav.skipToContent}
      </a>

      <div className="lg:grid lg:min-h-screen lg:grid-cols-[270px_minmax(0,1fr)]">
        <aside className="hidden border-r border-slate-200 bg-white lg:sticky lg:top-0 lg:flex lg:h-screen lg:flex-col lg:justify-between">
          <div className="space-y-6 p-5">
            {brand}
            {renderNav()}
          </div>
          <div className="space-y-3 border-t border-slate-100 p-5">
            <div className="flex items-start gap-2 rounded-lg bg-emerald-50 p-3 text-xs text-emerald-950 ring-1 ring-emerald-100">
              <ShieldCheck
                className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700"
                aria-hidden="true"
              />
              <div>
                <p className="font-semibold">{copy.app.localBadge}</p>
                <p className="mt-1 leading-relaxed text-emerald-900/90">
                  {copy.app.privacySidebarNote}
                </p>
              </div>
            </div>
            <Badge variant="demo">{copy.app.phaseBadge}</Badge>
          </div>
        </aside>

        <div className="min-w-0">
          {cameraActive || cameraRequesting ? (
            <div
              data-testid="active-camera-indicator"
              className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-300 bg-amber-50 px-4 py-2.5 text-amber-950 shadow-sm sm:px-6 lg:sticky lg:top-0 lg:z-40 lg:px-8"
            >
              <p role="status" className="flex items-center gap-2 text-sm font-semibold">
                <span className="relative flex h-2.5 w-2.5 shrink-0" aria-hidden="true">
                  {cameraActive ? (
                    <span className="absolute inline-flex h-full w-full rounded-full bg-amber-500 opacity-60 motion-safe:animate-ping" />
                  ) : null}
                  <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-amber-600" />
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
                className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400 bg-white px-3 py-1.5 text-xs font-semibold text-amber-950 shadow-sm transition-colors hover:bg-amber-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
              >
                <Square className="h-3.5 w-3.5" aria-hidden="true" />
                {copy.camera.globalStop}
              </button>
            </div>
          ) : null}

          <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur lg:hidden">
            <div className="flex items-center justify-between gap-3 px-4 py-3">
              {brand}
              <button
                type="button"
                aria-label={mobileOpen ? copy.nav.closeMenu : copy.nav.openMenu}
                aria-expanded={mobileOpen}
                aria-controls="mobile-navigation"
                onClick={() => setOpenNavPath(mobileOpen ? null : location.pathname)}
                className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
              >
                {mobileOpen ? (
                  <X className="h-5 w-5" aria-hidden="true" />
                ) : (
                  <Menu className="h-5 w-5" aria-hidden="true" />
                )}
              </button>
            </div>
            {mobileOpen ? (
              <div id="mobile-navigation" className="border-t border-slate-200 px-4 py-3">
                {renderNav(() => setOpenNavPath(null))}
                <p className="mt-3 flex items-center gap-1.5 text-xs font-medium text-emerald-800">
                  <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  {copy.app.localBadge}
                </p>
              </div>
            ) : null}
          </header>

          <main
            id="main-content"
            tabIndex={-1}
            className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8"
          >
            <Outlet />
          </main>

          <footer className="mx-auto max-w-6xl px-4 pb-6 text-xs text-slate-500 sm:px-6 lg:px-8">
            <p>
              {copy.app.name} — {copy.app.tagline} · {copy.app.phaseBadge}
            </p>
          </footer>
        </div>
      </div>
    </div>
  );
}
