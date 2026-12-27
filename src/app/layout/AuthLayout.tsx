import { useEffect, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { LandingArtwork } from '../../components/landing/LandingArtwork';
import '../../pages/public/landing.css';
import './auth.css';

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
    document.title = `${title} — FocusMind AI`;
  }, [title]);

  return (
    <div className="landing auth-shell">
      <a
        href="#auth-main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[60] focus:rounded-[10px] focus:bg-[var(--primary)] focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-[var(--primary-foreground)]"
      >
        Skip to content
      </a>
      <header className="landing-header auth-header">
        <Link to="/" aria-label="FocusMind AI — home" className="landing-logo">
          <img src="/brand/logo-scribble.svg" alt="" width={38} height={38} />
          <span>FocusMind</span>
        </Link>
        <div className="landing-header-actions">
          <Link to="/" className="landing-pill landing-header-signin">
            Back to home
          </Link>
        </div>
      </header>

      <main id="auth-main" tabIndex={-1} className="auth-main">
        <div className="auth-grid">
          <section className="auth-panel" aria-labelledby="auth-title">
            <div className="auth-card">
              <h1 id="auth-title" className="auth-title">
                {title}
              </h1>
              {subtitle ? <p className="auth-subtitle">{subtitle}</p> : null}
              {demoNotice ? (
                <p className="auth-demo-note">
                  <strong>Demo mode:</strong> no Supabase project is configured, so accounts are
                  stored only in this browser. Connect Supabase env variables for real email
                  authentication.
                </p>
              ) : null}
              <div className="auth-form-body">{children}</div>
            </div>
            {footer ? <div className="auth-footer-link">{footer}</div> : null}
          </section>

          <aside className="auth-art-wrap">
            <LandingArtwork
              className="auth-artwork"
              bubbleIdle="READY WHEN YOU ARE"
              showChip={false}
            />
          </aside>
        </div>
      </main>

      <footer className="auth-page-footer">
        <span>© 2026 FocusMind AI</span>
        <Link to="/privacy">Privacy</Link>
        <span>Behavioural estimates only — not a medical device.</span>
      </footer>
    </div>
  );
}
