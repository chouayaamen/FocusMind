import { useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../app/providers/auth-context';
import { LandingArtwork } from '../../components/landing/LandingArtwork';
import { copy } from '../../i18n';
import './landing.css';

const page = copy.landing;

const FEATURE_ICONS: readonly ReactNode[] = [
  <svg
    key="local"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M12 3l7 3v5c0 4.5-2.8 7.8-7 9-4.2-1.2-7-4.5-7-9V6l7-3Z" />
    <path d="m9 12 2 2 4-4" />
  </svg>,
  <svg
    key="score"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M12 3l2.2 6.4L21 11l-6.8 1.6L12 19l-2.2-6.4L3 11l6.8-1.6L12 3Z" />
  </svg>,
  <svg
    key="coach"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M21 12a8 8 0 0 1-8 8H5.5L3 21l1.2-3.4A8 8 0 0 1 21 12Z" />
    <path d="M8.5 12h.01M12 12h.01M15.5 12h.01" />
  </svg>,
];

export default function LandingPage() {
  const { status } = useAuth();
  const [celebrating, setCelebrating] = useState(false);
  const signedIn = status === 'authenticated';
  const primaryTo = signedIn ? '/dashboard' : '/auth/sign-up';
  const primaryLabel = signedIn ? page.openDashboard : page.startFocusing;

  useEffect(() => {
    document.title = `${copy.app.name} — Your window to focus.`;
  }, []);

  return (
    <div className="landing">
      <header className="landing-header">
        <Link to="/" className="landing-logo" aria-label={`${copy.app.name} — home`}>
          <img src="/brand/logo-scribble.svg" alt="" width={38} height={38} />
          <span>FocusMind</span>
        </Link>
        <nav className="landing-nav" aria-label={page.navLabel}>
          <a href="#features">{page.nav.features}</a>
          <a href="#privacy">{page.nav.privacy}</a>
          <a href="#faq">{page.nav.faq}</a>
        </nav>
        <div className="landing-header-actions">
          {signedIn ? (
            <Link to="/dashboard" className="landing-pill landing-header-cta">
              {page.openDashboard}
            </Link>
          ) : (
            <>
              <Link to="/auth/sign-in" className="landing-pill landing-header-signin">
                {page.signInCta}
              </Link>
              <Link to="/auth/sign-up" className="landing-pill landing-header-cta">
                {page.registerCta}
              </Link>
            </>
          )}
        </div>
      </header>

      <main>
        <section className="landing-hero" aria-labelledby="landing-title">
          <div className="landing-copy">
            <span className="landing-eyebrow">
              <i aria-hidden="true" />
              {page.eyebrow}
            </span>
            <h1 id="landing-title">
              {page.titleLine1}
              <br />
              {page.titleLine2Before}
              <em>{page.titleLine2Accent}</em>
            </h1>
            <p className="landing-sub">{page.subtitle}</p>
            <div className="landing-actions">
              <Link
                to={primaryTo}
                className="landing-pill landing-primary"
                onMouseEnter={() => setCelebrating(true)}
                onMouseLeave={() => setCelebrating(false)}
                onFocus={() => setCelebrating(true)}
                onBlur={() => setCelebrating(false)}
              >
                {primaryLabel}
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M5 12h14M13 6l6 6-6 6" />
                </svg>
              </Link>
              <Link to="/how-it-works" className="landing-pill landing-secondary">
                {page.secondaryCta}
              </Link>
            </div>
            <p className="landing-trust">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M12 3l7 3v5c0 4.5-2.8 7.8-7 9-4.2-1.2-7-4.5-7-9V6l7-3Z" />
                <path d="m9 12 2 2 4-4" />
              </svg>
              {page.trust}
            </p>
          </div>

          <LandingArtwork
            celebrate={celebrating}
            bubbleIdle={page.bubbleIdle}
            bubbleCelebrate={page.bubbleCelebrate}
            chipLabel={page.chipLabel}
            chipValue={page.chipValue}
          />
        </section>

        <section
          id="features"
          className="landing-section landing-features"
          aria-labelledby="landing-features-title"
        >
          <h2 id="landing-features-title">{page.features.title}</h2>
          <div className="landing-features-grid">
            {page.features.items.map((item, index) => (
              <article key={item.title} className="landing-feature">
                <span
                  className={`landing-feature-icon landing-feature-icon--${index}`}
                  aria-hidden="true"
                >
                  {FEATURE_ICONS[index % FEATURE_ICONS.length]}
                </span>
                <h3>{item.title}</h3>
                <p>{item.body}</p>
              </article>
            ))}
          </div>
        </section>

        <section id="privacy" className="landing-section">
          <div className="landing-privacy">
            <h2>{page.privacy.title}</h2>
            <p>{page.privacy.body}</p>
            <ul className="landing-privacy-chips">
              {page.privacy.chips.map((chip) => (
                <li key={chip}>{chip}</li>
              ))}
            </ul>
          </div>
        </section>

        <section
          id="faq"
          className="landing-section landing-faq"
          aria-labelledby="landing-faq-title"
        >
          <h2 id="landing-faq-title">{page.faq.title}</h2>
          <div className="landing-faq-list">
            {page.faq.items.map((item) => (
              <details key={item.question}>
                <summary>{item.question}</summary>
                <p>{item.answer}</p>
              </details>
            ))}
          </div>
        </section>
      </main>

      <footer className="landing-footer">
        <div className="landing-footer-inner">
          <Link to="/" className="landing-logo landing-logo--footer">
            <img src="/brand/logo-scribble.svg" alt="" width={32} height={32} />
            <span>FocusMind</span>
          </Link>
          <p>
            {copy.app.name} — {page.footerTagline}
          </p>
          <nav className="landing-footer-links" aria-label="Public pages">
            <Link to="/features">{page.nav.features}</Link>
            <Link to="/how-it-works">How it works</Link>
            <Link to="/privacy">{page.nav.privacy}</Link>
          </nav>
          <Link to={primaryTo} className="landing-pill landing-footer-cta">
            {primaryLabel}
          </Link>
        </div>
      </footer>
    </div>
  );
}
