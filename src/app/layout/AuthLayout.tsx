import { useEffect, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Logo } from '../../components/Brand';
import { ThemeToggle } from '../../components/ui/misc';

export function AuthLayout({
  title,
  subtitle,
  children,
  footer,
  demoNotice,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
  demoNotice?: boolean;
}) {
  useEffect(() => {
    document.title = `${title} · FocusMind AI`;
  }, [title]);

  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg)] text-[var(--text)]">
      <a
        href="#auth-main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[60] focus:rounded-[10px] focus:bg-[var(--primary)] focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-[var(--primary-foreground)]"
      >
        Skip to content
      </a>
      <header className="mx-auto flex w-full max-w-[1200px] items-center justify-between px-4 py-5 sm:px-6">
        <Link to="/" aria-label="FocusMind AI home" className="rounded-lg">
          <Logo />
        </Link>
        <div className="flex items-center gap-2">
          <Link
            to="/"
            className="hidden text-sm font-medium text-[var(--text-muted)] hover:text-[var(--text)] sm:inline"
          >
            Back to home
          </Link>
          <ThemeToggle compact />
        </div>
      </header>

      <main
        id="auth-main"
        tabIndex={-1}
        className="fm-hero-gradient flex flex-1 items-start justify-center px-4 py-8 sm:items-center sm:py-12"
      >
        <div className="w-full max-w-[440px]">
          <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 text-[var(--text)] shadow-[var(--shadow-md)] sm:p-8">
            <h1 className="text-[26px] leading-tight font-semibold tracking-[-0.02em] text-[var(--text)]">
              {title}
            </h1>
            {subtitle ? (
              <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-muted)]">{subtitle}</p>
            ) : null}
            {demoNotice ? (
              <p className="mt-4 rounded-xl border border-[color-mix(in_srgb,var(--warning)_35%,transparent)] bg-[var(--warning-soft)] px-3.5 py-2.5 text-xs leading-relaxed text-[var(--text)]">
                <strong className="font-semibold">Demo mode:</strong> no Supabase project is
                configured, so accounts are stored only in this browser. Connect Supabase env
                variables for real email authentication.
              </p>
            ) : null}
            <div className="mt-6">{children}</div>
          </section>
          {footer ? (
            <div className="mt-4 text-center text-sm text-[var(--text-muted)]">{footer}</div>
          ) : null}
        </div>
      </main>

      <footer className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 px-4 py-6 text-xs text-[var(--text-subtle)]">
        <span>© 2026 FocusMind AI</span>
        <Link to="/privacy" className="hover:text-[var(--text)]">
          Privacy
        </Link>
        <span>Behavioural estimates only — not a medical device.</span>
      </footer>
    </div>
  );
}
