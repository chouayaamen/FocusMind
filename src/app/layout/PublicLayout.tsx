import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { Logo } from '../../components/Brand';
import { ThemeToggle } from '../../components/ui/misc';
import { buttonClasses } from '../../components/ui/button-variants';
import { useAuth } from '../providers/auth-context';
import { cn } from '../../lib/cn';

const NAV_LINKS = [
  { to: '/features', label: 'Features' },
  { to: '/how-it-works', label: 'How it works' },
  { to: '/privacy', label: 'Privacy' },
] as const;

export function PublicLayout() {
  const [menuOpen, setMenuOpen] = useState(false);
  const { status } = useAuth();
  const signedIn = status === 'authenticated';

  useEffect(() => {
    if (!menuOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [menuOpen]);

  useEffect(() => {
    document.title = 'FocusMind AI — Understand your focus. Improve your flow.';
  }, []);

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[60] focus:rounded-[10px] focus:bg-[var(--primary)] focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-[var(--primary-foreground)]"
      >
        Skip to content
      </a>
      <header className="sticky top-0 z-40 border-b border-[var(--border)] bg-[var(--surface-glass)] backdrop-blur-xl">
        <div className="mx-auto flex h-[68px] w-full max-w-[1200px] items-center justify-between gap-4 px-4 sm:px-6">
          <Link to="/" aria-label="FocusMind AI home" className="rounded-lg">
            <Logo />
          </Link>
          <nav aria-label="Public navigation" className="hidden items-center gap-1 md:flex">
            {NAV_LINKS.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                className={({ isActive }) =>
                  cn(
                    'rounded-[10px] px-3 py-2 text-sm font-medium transition-colors',
                    isActive
                      ? 'bg-[var(--surface-hover)] text-[var(--text)]'
                      : 'text-[var(--text-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--text)]',
                  )
                }
              >
                {link.label}
              </NavLink>
            ))}
          </nav>
          <div className="hidden items-center gap-2 md:flex">
            <ThemeToggle compact />
            {signedIn ? (
              <Link to="/dashboard" className={buttonClasses('primary', 'md')}>
                Open dashboard
              </Link>
            ) : (
              <>
                <Link to="/auth/sign-in" className={buttonClasses('ghost', 'md')}>
                  Sign in
                </Link>
                <Link to="/auth/sign-up" className={buttonClasses('primary', 'md')}>
                  Start focusing
                </Link>
              </>
            )}
          </div>
          <div className="flex items-center gap-1.5 md:hidden">
            <ThemeToggle compact />
            <button
              type="button"
              aria-label={menuOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={menuOpen}
              aria-controls="public-mobile-menu"
              onClick={() => setMenuOpen((value) => !value)}
              className="inline-flex h-10 w-10 items-center justify-center rounded-[10px] border border-[var(--border-strong)] bg-[var(--surface)] text-[var(--text-muted)] hover:bg-[var(--surface-hover)]"
            >
              {menuOpen ? (
                <X className="h-5 w-5" aria-hidden="true" />
              ) : (
                <Menu className="h-5 w-5" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>
        {menuOpen ? (
          <div
            id="public-mobile-menu"
            className="border-t border-[var(--border)] bg-[var(--surface)] px-4 py-4 md:hidden"
          >
            <nav aria-label="Public mobile navigation" className="flex flex-col gap-1">
              {NAV_LINKS.map((link) => (
                <NavLink
                  key={link.to}
                  to={link.to}
                  onClick={() => setMenuOpen(false)}
                  className={({ isActive }) =>
                    cn(
                      'flex min-h-12 items-center rounded-[10px] px-3 text-base font-medium',
                      isActive
                        ? 'bg-[var(--primary-soft)] text-[var(--primary-text)]'
                        : 'text-[var(--text-muted)] hover:bg-[var(--surface-hover)]',
                    )
                  }
                >
                  {link.label}
                </NavLink>
              ))}
            </nav>
            <div className="mt-4 flex flex-col gap-2">
              {signedIn ? (
                <Link
                  to="/dashboard"
                  onClick={() => setMenuOpen(false)}
                  className={buttonClasses('primary', 'lg')}
                >
                  Open dashboard
                </Link>
              ) : (
                <>
                  <Link
                    to="/auth/sign-up"
                    onClick={() => setMenuOpen(false)}
                    className={buttonClasses('primary', 'lg')}
                  >
                    Start focusing
                  </Link>
                  <Link
                    to="/auth/sign-in"
                    onClick={() => setMenuOpen(false)}
                    className={buttonClasses('secondary', 'lg')}
                  >
                    Sign in
                  </Link>
                </>
              )}
            </div>
          </div>
        ) : null}
      </header>

      <main id="main-content" tabIndex={-1}>
        <Outlet />
      </main>

      <footer className="border-t border-[var(--border)] bg-[var(--surface)]">
        <div className="mx-auto grid w-full max-w-[1200px] gap-10 px-4 py-12 sm:px-6 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
          <div className="max-w-sm space-y-3">
            <Logo />
            <p className="text-sm leading-relaxed text-[var(--text-muted)]">
              A calmer way to understand your focus. Cloud identity, local intelligence — your
              camera and history stay on this device.
            </p>
          </div>
          <div>
            <h2 className="text-xs font-semibold tracking-[0.08em] text-[var(--text-subtle)] uppercase">
              Product
            </h2>
            <ul className="mt-3 space-y-2 text-sm text-[var(--text-muted)]">
              <li>
                <Link className="hover:text-[var(--text)]" to="/features">
                  Features
                </Link>
              </li>
              <li>
                <Link className="hover:text-[var(--text)]" to="/how-it-works">
                  How it works
                </Link>
              </li>
              <li>
                <Link className="hover:text-[var(--text)]" to="/#faq">
                  FAQ
                </Link>
              </li>
            </ul>
          </div>
          <div>
            <h2 className="text-xs font-semibold tracking-[0.08em] text-[var(--text-subtle)] uppercase">
              Account
            </h2>
            <ul className="mt-3 space-y-2 text-sm text-[var(--text-muted)]">
              <li>
                <Link className="hover:text-[var(--text)]" to="/auth/sign-in">
                  Sign in
                </Link>
              </li>
              <li>
                <Link className="hover:text-[var(--text)]" to="/auth/sign-up">
                  Create account
                </Link>
              </li>
              <li>
                <Link className="hover:text-[var(--text)]" to="/auth/forgot-password">
                  Reset password
                </Link>
              </li>
            </ul>
          </div>
          <div>
            <h2 className="text-xs font-semibold tracking-[0.08em] text-[var(--text-subtle)] uppercase">
              Trust
            </h2>
            <ul className="mt-3 space-y-2 text-sm text-[var(--text-muted)]">
              <li>
                <Link className="hover:text-[var(--text)]" to="/privacy">
                  Privacy
                </Link>
              </li>
              <li>
                <span>Local processing</span>
              </li>
              <li>
                <span>No webcam uploads</span>
              </li>
            </ul>
          </div>
        </div>
        <div className="border-t border-[var(--border)]">
          <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-2 px-4 py-5 text-xs text-[var(--text-subtle)] sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <p>
              © 2026 FocusMind AI. FocusMind provides behavioural focus estimates and is not a
              medical device.
            </p>
            <p>Cloud identity · Local intelligence</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
