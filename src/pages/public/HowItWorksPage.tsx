import { Link } from 'react-router-dom';
import { ArrowRight, Camera, Cloud, Database, Lock, ShieldCheck, WifiOff } from 'lucide-react';
import { buttonClasses } from '../../components/ui/button-variants';
import { Accordion } from '../../components/ui/misc';

const FAQ = [
  {
    id: 'camera-denied',
    question: 'What happens if I refuse camera access?',
    answer:
      'You can finish onboarding in limited mode. Manual focus timer sessions work without a camera, but no focus detection, observations or behavioural score are produced — FocusMind never fabricates them. You can enable the camera later in Settings.',
  },
  {
    id: 'sync',
    question: 'Is my focus history synced between devices?',
    answer:
      'No. Your account identity is handled in the cloud, but sessions, analytics and settings are stored per account in this browser. Signing in on another device starts with an empty local history there.',
  },
  {
    id: 'shared-browser',
    question: 'What happens on a shared computer?',
    answer:
      'Local history is stored per account, so another FocusMind account on this browser cannot read yours. If you share the same browser profile and account, use Sign out or delete your local data when you are done.',
  },
  {
    id: 'logout',
    question: 'Does signing out delete my history?',
    answer:
      'No. Signing out stops the camera and any active session, clears in-memory state and locks the app, but keeps your local history for when you sign back in. Deleting local data is a separate, explicit action in Settings.',
  },
  {
    id: 'what-leaves',
    question: 'What data leaves my device?',
    answer:
      'Only account authentication requests to Supabase Auth: your email, password, display name and session token. Webcam frames, observations, focus history, analytics and coach content never leave your browser.',
  },
  {
    id: 'medical',
    question: 'Is FocusMind a medical or attention-measurement device?',
    answer:
      'No. The Focus Score is a behavioural estimate based on confirmed observations and camera coverage. It does not measure attention, fatigue, sleepiness or mental state and is not a diagnostic tool.',
  },
];

export default function HowItWorksPage() {
  return (
    <div>
      <section className="fm-hero-gradient border-b border-[var(--border)]">
        <div className="mx-auto w-full max-w-[1200px] px-4 py-16 sm:px-6">
          <p className="text-xs font-semibold tracking-[0.09em] text-[var(--text-subtle)] uppercase">
            How it works
          </p>
          <h1 className="mt-2 max-w-3xl text-[clamp(2rem,4.5vw,3.25rem)] leading-[1.08] font-semibold tracking-[-0.03em] text-[var(--text)]">
            Private by architecture, simple by design
          </h1>
          <p className="mt-4 max-w-2xl text-[17px] leading-relaxed text-[var(--text-muted)]">
            FocusMind combines cloud identity with local intelligence. Here is exactly what happens
            — on your device and in the cloud — from account creation to your weekly insights.
          </p>
        </div>
      </section>

      <section className="border-b border-[var(--border)]">
        <div className="mx-auto grid w-full max-w-[1200px] gap-4 px-4 py-14 sm:px-6 md:grid-cols-3">
          {[
            {
              n: '01',
              title: 'Create your account',
              body: 'Verify your email, then sign in. Your account is your cloud identity — nothing else is stored there.',
            },
            {
              n: '02',
              title: 'Set up your focus space',
              body: 'Choose your goals and session preferences. We explain the camera and ask before using it; everything is processed locally.',
            },
            {
              n: '03',
              title: 'Focus, review, improve',
              body: 'Start a session from any page, review your explainable results, and use your local coach to adjust your routine.',
            },
          ].map((step) => (
            <div
              key={step.n}
              className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-[var(--shadow-sm)]"
            >
              <span className="font-mono text-xs font-semibold tracking-[0.08em] text-[var(--primary-text)]">
                {step.n}
              </span>
              <h2 className="mt-2 text-xl font-semibold text-[var(--text)]">{step.title}</h2>
              <p className="mt-2 text-sm leading-relaxed text-[var(--text-muted)]">{step.body}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="border-b border-[var(--border)] bg-[var(--bg-subtle)]">
        <div className="mx-auto w-full max-w-[1200px] px-4 py-14 sm:px-6">
          <h2 className="text-3xl font-semibold tracking-[-0.02em] text-[var(--text)]">
            Cloud identity. Local intelligence.
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[var(--text-muted)]">
            Two clearly separated boundaries. The cloud never receives your camera, observations or
            focus history.
          </p>
          <div className="mt-8 grid gap-5 lg:grid-cols-2">
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-[var(--shadow-sm)]">
              <div className="flex items-center gap-2.5">
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-[10px] bg-[var(--success-soft)] text-[var(--success-text)]">
                  <Camera className="h-[18px] w-[18px]" aria-hidden="true" />
                </span>
                <h3 className="text-lg font-semibold text-[var(--text)]">On your device</h3>
              </div>
              <ul className="mt-4 space-y-2.5 text-sm text-[var(--text-muted)]">
                {[
                  'Camera stream — requested only after your explicit click, stopped on pause/end/sign-out',
                  'Local vision inference — face presence, prolonged eye closure, visible phone (MediaPipe + EfficientDet in a local Web Worker)',
                  'Temporal rules and confirmed observations',
                  'Behavioural Focus Score, analytics and session history in browser storage',
                  'Local rules-based coach and assistant',
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2">
                    <ShieldCheck
                      className="mt-0.5 h-4 w-4 shrink-0 text-[var(--success-text)]"
                      aria-hidden="true"
                    />
                    {item}
                  </li>
                ))}
              </ul>
            </div>
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-[var(--shadow-sm)]">
              <div className="flex items-center gap-2.5">
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-[10px] bg-[var(--primary-soft)] text-[var(--primary-text)]">
                  <Cloud className="h-[18px] w-[18px]" aria-hidden="true" />
                </span>
                <h3 className="text-lg font-semibold text-[var(--text)]">In the cloud</h3>
              </div>
              <ul className="mt-4 space-y-2.5 text-sm text-[var(--text-muted)]">
                {[
                  'Account identity handled by Supabase Auth (email + password)',
                  'Email verification, password recovery and session tokens',
                  'Display name stored as account metadata',
                  'Nothing else — no focus history, no observations, no camera data, no analytics',
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2">
                    <Lock
                      className="mt-0.5 h-4 w-4 shrink-0 text-[var(--primary-text)]"
                      aria-hidden="true"
                    />
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="mt-5 grid gap-4 md:grid-cols-3">
            {[
              {
                icon: WifiOff,
                title: 'Never collected',
                body: 'Webcam images, video, landmarks, blendshapes, raw audio, advertising identifiers or third-party tracking.',
              },
              {
                icon: Database,
                title: 'Stored locally',
                body: 'Sessions, events, alerts, settings and analytics — per account in this browser, exportable and deletable.',
              },
              {
                icon: Cloud,
                title: 'Stored in the cloud',
                body: 'Your account record (email, password hash, display name) and auth session, handled by Supabase.',
              },
            ].map(({ icon: Icon, title, body }) => (
              <div
                key={title}
                className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5"
              >
                <Icon className="h-5 w-5 text-[var(--accent-text)]" aria-hidden="true" />
                <h3 className="mt-3 text-base font-semibold text-[var(--text)]">{title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-muted)]">{body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="faq" className="border-b border-[var(--border)]">
        <div className="mx-auto grid w-full max-w-[1200px] gap-8 px-4 py-14 sm:px-6 lg:grid-cols-[0.75fr_1.25fr]">
          <div>
            <p className="text-xs font-semibold tracking-[0.09em] text-[var(--text-subtle)] uppercase">
              FAQ
            </p>
            <h2 className="mt-2 text-3xl font-semibold tracking-[-0.02em] text-[var(--text)]">
              What people usually ask
            </h2>
          </div>
          <Accordion items={FAQ} />
        </div>
      </section>

      <section className="mx-auto w-full max-w-[1200px] px-4 py-14 text-center sm:px-6">
        <h2 className="text-3xl font-semibold tracking-[-0.02em] text-[var(--text)]">
          Try it with your own routine
        </h2>
        <div className="mt-5 flex flex-wrap justify-center gap-3">
          <Link to="/auth/sign-up" className={buttonClasses('primary', 'lg')}>
            Start focusing <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
          <Link to="/privacy" className={buttonClasses('secondary', 'lg')}>
            Read the privacy approach
          </Link>
        </div>
      </section>
    </div>
  );
}
