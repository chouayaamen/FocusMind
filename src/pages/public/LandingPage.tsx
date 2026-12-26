import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BarChart3,
  Camera,
  ShieldCheck,
  Sparkles,
  SunMoon,
  Timer,
  TrendingUp,
  WifiOff,
} from 'lucide-react';
import { buttonClasses } from '../../components/ui/button-variants';
import { Accordion, PrivacyChip, ProgressBar, ScoreRing } from '../../components/ui/misc';
import { useAuth } from '../../app/providers/auth-context';

const FEATURES = [
  {
    icon: Timer,
    accent: false,
    title: 'Focus sessions',
    body: 'A calm timer, camera preview and status you can trust — pause, resume and end on your terms.',
    to: '/features#sessions',
  },
  {
    icon: TrendingUp,
    accent: true,
    title: 'Explainable focus score',
    body: 'A transparent behavioural estimate with its components and observation coverage shown — never a black box.',
    to: '/features#score',
  },
  {
    icon: ShieldCheck,
    accent: false,
    title: 'Private by design',
    body: 'Webcam processing and focus history stay in your browser. Nothing is uploaded or saved as images.',
    to: '/privacy',
  },
  {
    icon: BarChart3,
    accent: true,
    title: 'Analytics & history',
    body: 'Daily focus time, weekly trends, distraction events and detailed session reports from your local data.',
    to: '/features#analytics',
  },
  {
    icon: Sparkles,
    accent: false,
    title: 'AI Coach',
    body: 'Insights and practical suggestions grounded in your sessions. Local and rules-based — and honest about it.',
    to: '/features#coach',
  },
  {
    icon: SunMoon,
    accent: true,
    title: 'Adaptive experience',
    body: 'Light, dark or system theme across every page, chart and control — keyboard accessible and responsive.',
    to: '/features#experience',
  },
] as const;

const STEPS = [
  {
    n: '01',
    title: 'Create your account',
    body: 'Sign up with email and password. Your account is managed in the cloud — nothing about your focus is.',
  },
  {
    n: '02',
    title: 'Set up your focus space',
    body: 'Tell FocusMind what you are working toward. We explain the camera before asking, and everything is processed on this device.',
  },
  {
    n: '03',
    title: 'Start a session and improve your flow',
    body: 'Begin a focus session, review the behavioural insights afterward, and use your coach to build a routine that sticks.',
  },
] as const;

const FAQ = [
  {
    id: 'upload',
    question: 'Is my camera data uploaded anywhere?',
    answer:
      'No. Webcam frames are analysed locally in your browser by an on-device vision model and are never stored, uploaded or shared. Only account data (your name, email and sign-in) lives in the cloud.',
  },
  {
    id: 'camera-required',
    question: 'Do I need a camera to use FocusMind?',
    answer:
      'No. You can complete onboarding without camera access and start manual timer sessions in limited mode. Focus detection and the behavioural score stay unavailable — nothing is made up.',
  },
  {
    id: 'score',
    question: 'What does the Focus Score measure?',
    answer:
      'It is a behavioural estimate based on confirmed observations during your sessions (a visible phone, prolonged eye closure) and how much of the session was observed. It is not a measure of attention, fatigue or mental state, and it is not a medical or diagnostic device.',
  },
  {
    id: 'storage',
    question: 'Where is my data stored?',
    answer:
      'Your session history, analytics and preferences are stored in this browser’s local storage, separated per account. They are not synchronized to the cloud or to other devices.',
  },
  {
    id: 'shared',
    question: 'Can I use FocusMind on a shared computer?',
    answer:
      'Yes. Local history is namespaced by account: someone using a different FocusMind account on this browser cannot see your history. Signing out stops the camera and locks the app while keeping your local history until you delete it.',
  },
  {
    id: 'coach',
    question: 'Is the AI Coach a connected AI model?',
    answer:
      'The current coach runs entirely on your device using transparent rules and your local session data. No external AI model is connected, and the interface tells you so.',
  },
];

export function ProductPreview() {
  return (
    <figure className="m-0">
      <div className="relative overflow-hidden rounded-2xl border border-[var(--border-strong)] bg-[var(--surface)] p-4 shadow-[var(--shadow-lg)] sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--success-soft)] px-2.5 py-1 text-xs font-medium text-[var(--success-text)]">
              <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" />
              Focused
            </span>
            <PrivacyChip active />
          </div>
          <span className="text-[11px] text-[var(--text-subtle)]">Product preview</span>
        </div>
        <div className="mt-5 flex items-end justify-between gap-4">
          <div>
            <p className="text-[11px] font-semibold tracking-[0.09em] text-[var(--text-subtle)] uppercase">
              Deep work · Mathematics
            </p>
            <p className="mt-1.5 font-mono text-[52px] leading-none font-semibold tracking-[-0.03em] text-[var(--text)] sm:text-[58px]">
              24:38
            </p>
            <p className="mt-2 text-xs text-[var(--text-subtle)]">Elapsed of 45:00 planned</p>
          </div>
          <ScoreRing value={86} size={88} caption="Behavioural estimate" />
        </div>
        <div className="mt-4">
          <ProgressBar value={55} label="Session progress preview" />
        </div>
        <div className="mt-5">
          <div className="mb-2 flex items-center justify-between text-[11px] text-[var(--text-subtle)]">
            <span className="font-semibold tracking-[0.08em] uppercase">This week</span>
            <span>Illustrative values</span>
          </div>
          <div className="flex h-14 items-end gap-2" aria-hidden="true">
            {[42, 68, 54, 88, 62, 74, 30].map((height, index) => (
              <span
                key={index}
                className={
                  index % 2 === 1
                    ? 'flex-1 rounded-t-md bg-gradient-to-b from-[var(--primary)] to-[var(--accent)]'
                    : 'flex-1 rounded-t-md bg-[var(--surface-active)]'
                }
                style={{ height: `${height}%` }}
              />
            ))}
          </div>
        </div>
      </div>
      <figcaption className="mt-2 text-center text-[11px] text-[var(--text-subtle)]">
        Illustrative product preview — not real user data.
      </figcaption>
    </figure>
  );
}

export default function LandingPage() {
  const { status } = useAuth();
  const primaryTo = status === 'authenticated' ? '/dashboard' : '/auth/sign-up';
  const primaryLabel = status === 'authenticated' ? 'Open dashboard' : 'Start focusing';

  return (
    <div>
      {/* Hero */}
      <section className="fm-hero-gradient border-b border-[var(--border)]">
        <div className="mx-auto grid w-full max-w-[1200px] items-center gap-10 px-4 py-14 sm:px-6 lg:grid-cols-[1.05fr_0.95fr] lg:gap-14 lg:py-20">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full bg-[var(--accent-soft)] px-3 py-1 text-xs font-medium text-[var(--accent-text)]">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Private by design · Local AI
            </span>
            <h1 className="mt-5 text-[clamp(2.25rem,5vw,3.75rem)] leading-[1.04] font-semibold tracking-[-0.03em] text-[var(--text)]">
              Understand your focus.
              <br />
              Improve your flow.
            </h1>
            <p className="mt-5 max-w-[560px] text-lg leading-relaxed text-[var(--text-muted)]">
              Your AI-powered focus companion helps you recognize distractions, understand your work
              habits, and build healthier productivity routines — privately, on your device.
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link to={primaryTo} className={buttonClasses('primary', 'lg')}>
                {primaryLabel}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link to="/how-it-works" className={buttonClasses('secondary', 'lg')}>
                Explore how it works
              </Link>
            </div>
            <div className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-sm text-[var(--text-muted)]">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-[var(--accent-text)]" aria-hidden="true" />{' '}
                Local processing
              </span>
              <span className="inline-flex items-center gap-1.5">
                <WifiOff className="h-4 w-4 text-[var(--accent-text)]" aria-hidden="true" /> No
                webcam uploads
              </span>
              <span className="inline-flex items-center gap-1.5">
                <BarChart3 className="h-4 w-4 text-[var(--accent-text)]" aria-hidden="true" />{' '}
                Explainable focus score
              </span>
            </div>
          </div>
          <ProductPreview />
        </div>
      </section>

      {/* Problem / solution */}
      <section className="border-b border-[var(--border)] bg-[var(--bg-subtle)]">
        <div className="mx-auto grid w-full max-w-[1200px] gap-6 px-4 py-14 sm:px-6 lg:grid-cols-[0.9fr_1.1fr] lg:gap-10">
          <div>
            <p className="text-xs font-semibold tracking-[0.09em] text-[var(--text-subtle)] uppercase">
              The problem
            </p>
            <h2 className="mt-2 text-3xl font-semibold tracking-[-0.02em] text-[var(--text)]">
              Your attention is your most valuable asset.
            </h2>
            <p className="mt-3 text-[15px] leading-relaxed text-[var(--text-muted)]">
              Tabs multiply, phones pull you away, and at the end of a study block it is hard to say
              where the time actually went.
            </p>
            <ul className="mt-5 space-y-2 text-sm text-[var(--text-muted)]">
              {[
                'You lose track of when focus actually broke',
                'You only notice distractions after the session',
                'Most productivity tools feel like surveillance, not support',
              ].map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <span
                    className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--text-subtle)]"
                    aria-hidden="true"
                  />
                  {item}
                </li>
              ))}
            </ul>
          </div>
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-[var(--shadow-sm)] sm:p-7">
            <p className="text-xs font-semibold tracking-[0.09em] text-[var(--primary-text)] uppercase">
              A calmer way
            </p>
            <h2 className="mt-2 text-2xl font-semibold tracking-[-0.02em] text-[var(--text)]">
              A private, explainable focus companion.
            </h2>
            <p className="mt-3 text-[15px] leading-relaxed text-[var(--text-muted)]">
              FocusMind observes a few behavioural signals locally during your sessions, explains
              what it noticed in plain language, and turns your history into practical suggestions —
              without uploading your camera.
            </p>
            <ul className="mt-5 grid gap-3 sm:grid-cols-3">
              {[
                { icon: Camera, label: 'Local camera analysis' },
                { icon: TrendingUp, label: 'Behavioural estimate, explained' },
                { icon: Sparkles, label: 'Local coach suggestions' },
              ].map(({ icon: Icon, label }) => (
                <li
                  key={label}
                  className="rounded-xl bg-[var(--bg-subtle)] p-3 text-xs font-medium text-[var(--text-muted)]"
                >
                  <Icon className="mb-1.5 h-4 w-4 text-[var(--primary-text)]" aria-hidden="true" />
                  {label}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="border-b border-[var(--border)]">
        <div className="mx-auto w-full max-w-[1200px] px-4 py-14 sm:px-6 lg:py-16">
          <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold tracking-[0.09em] text-[var(--text-subtle)] uppercase">
                Features
              </p>
              <h2 className="mt-2 text-3xl font-semibold tracking-[-0.02em] text-[var(--text)]">
                Built for calm, honest focus
              </h2>
            </div>
            <Link to="/features" className={buttonClasses('secondary', 'sm')}>
              Explore all features
            </Link>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map(({ icon: Icon, accent, title, body, to }) => (
              <Link
                key={title}
                to={to}
                className="group rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-[var(--shadow-sm)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--surface-hover)]"
              >
                <span
                  className={
                    accent
                      ? 'inline-flex h-9 w-9 items-center justify-center rounded-[10px] bg-[var(--accent-soft)] text-[var(--accent-text)]'
                      : 'inline-flex h-9 w-9 items-center justify-center rounded-[10px] bg-[var(--primary-soft)] text-[var(--primary-text)]'
                  }
                >
                  <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
                </span>
                <h3 className="mt-3.5 text-base font-semibold text-[var(--text)]">{title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-muted)]">{body}</p>
                <span className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-[var(--primary-text)]">
                  Learn more{' '}
                  <ArrowRight
                    className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="border-b border-[var(--border)] bg-[var(--bg-subtle)]">
        <div className="mx-auto w-full max-w-[1200px] px-4 py-14 sm:px-6">
          <div className="mb-7 max-w-2xl">
            <p className="text-xs font-semibold tracking-[0.09em] text-[var(--text-subtle)] uppercase">
              How it works
            </p>
            <h2 className="mt-2 text-3xl font-semibold tracking-[-0.02em] text-[var(--text)]">
              Three steps to a calmer focus routine
            </h2>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            {STEPS.map((step) => (
              <div
                key={step.n}
                className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5"
              >
                <span className="font-mono text-xs font-semibold tracking-[0.08em] text-[var(--primary-text)]">
                  {step.n}
                </span>
                <h3 className="mt-2 text-lg font-semibold text-[var(--text)]">{step.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-[var(--text-muted)]">{step.body}</p>
              </div>
            ))}
          </div>
          <div className="mt-6">
            <Link to="/how-it-works" className={buttonClasses('secondary', 'sm')}>
              See how the privacy architecture works
            </Link>
          </div>
        </div>
      </section>

      {/* Privacy */}
      <section className="border-b border-[var(--border)]">
        <div className="mx-auto grid w-full max-w-[1200px] items-center gap-10 px-4 py-14 sm:px-6 lg:grid-cols-2">
          <div>
            <p className="text-xs font-semibold tracking-[0.09em] text-[var(--text-subtle)] uppercase">
              Privacy-first architecture
            </p>
            <h2 className="mt-2 text-3xl font-semibold tracking-[-0.02em] text-[var(--text)]">
              Cloud identity.
              <br />
              Local intelligence.
            </h2>
            <p className="mt-3 text-[15px] leading-relaxed text-[var(--text-muted)]">
              Your account is securely managed in the cloud. Your webcam frames, focus observations
              and session history never leave this device.
            </p>
            <ul className="mt-5 space-y-2 text-sm text-[var(--text-muted)]">
              <li className="flex items-start gap-2">
                <ShieldCheck
                  className="mt-0.5 h-4 w-4 shrink-0 text-[var(--success-text)]"
                  aria-hidden="true"
                />
                Camera frames are processed on-device and discarded immediately.
              </li>
              <li className="flex items-start gap-2">
                <ShieldCheck
                  className="mt-0.5 h-4 w-4 shrink-0 text-[var(--success-text)]"
                  aria-hidden="true"
                />
                Focus history is stored per account in this browser — not synced.
              </li>
              <li className="flex items-start gap-2">
                <ShieldCheck
                  className="mt-0.5 h-4 w-4 shrink-0 text-[var(--success-text)]"
                  aria-hidden="true"
                />
                No third-party trackers, ads or analytics scripts.
              </li>
            </ul>
            <Link to="/privacy" className={`${buttonClasses('secondary', 'md')} mt-6`}>
              Read our privacy approach
            </Link>
          </div>
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-[var(--shadow-sm)]">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold tracking-[0.08em] text-[var(--text-subtle)] uppercase">
                On this device
              </span>
              <span className="rounded-full bg-[var(--accent-soft)] px-2.5 py-0.5 text-xs font-medium text-[var(--accent-text)]">
                Private
              </span>
            </div>
            <ul className="mt-3 divide-y divide-[var(--border)] text-sm">
              <li className="flex items-center justify-between gap-3 py-2.5">
                <span className="text-[var(--text)]">Camera → local face &amp; phone analysis</span>
                <span className="text-xs text-[var(--text-subtle)]">never uploaded</span>
              </li>
              <li className="flex items-center justify-between gap-3 py-2.5">
                <span className="text-[var(--text)]">Focus sessions, score, history</span>
                <span className="text-xs text-[var(--text-subtle)]">browser storage</span>
              </li>
              <li className="flex items-center justify-between gap-3 py-2.5">
                <span className="text-[var(--text)]">Local coach &amp; analytics</span>
                <span className="text-xs text-[var(--text-subtle)]">on-device</span>
              </li>
            </ul>
            <div className="mt-4 flex items-center justify-between">
              <span className="text-xs font-semibold tracking-[0.08em] text-[var(--text-subtle)] uppercase">
                In the cloud
              </span>
              <span className="rounded-full bg-[var(--surface-hover)] px-2.5 py-0.5 text-xs font-medium text-[var(--text-muted)]">
                Account only
              </span>
            </div>
            <ul className="mt-3 text-sm">
              <li className="flex items-center justify-between gap-3 py-2.5">
                <span className="text-[var(--text)]">Email, password hash, full name</span>
                <span className="text-xs text-[var(--text-subtle)]">Supabase Auth</span>
              </li>
            </ul>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="border-b border-[var(--border)] bg-[var(--bg-subtle)]">
        <div className="mx-auto grid w-full max-w-[1200px] gap-8 px-4 py-14 sm:px-6 lg:grid-cols-[0.75fr_1.25fr]">
          <div>
            <p className="text-xs font-semibold tracking-[0.09em] text-[var(--text-subtle)] uppercase">
              FAQ
            </p>
            <h2 className="mt-2 text-3xl font-semibold tracking-[-0.02em] text-[var(--text)]">
              Questions, answered honestly
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[var(--text-muted)]">
              FocusMind is a behavioural focus companion, not a medical device. If something is not
              available yet, the interface says so.
            </p>
          </div>
          <Accordion items={FAQ} />
        </div>
      </section>

      {/* Final CTA */}
      <section className="mx-auto w-full max-w-[1200px] px-4 py-14 sm:px-6">
        <div className="fm-hero-gradient rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-6 py-10 text-center sm:px-10 sm:py-14">
          <h2 className="text-3xl font-semibold tracking-[-0.02em] text-[var(--text)]">
            Ready to understand your focus?
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-[15px] leading-relaxed text-[var(--text-muted)]">
            Start with a private, local focus session. Your camera never leaves this device, and you
            can explore without one.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link to={primaryTo} className={buttonClasses('primary', 'lg')}>
              {primaryLabel}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link to="/auth/sign-in" className={buttonClasses('secondary', 'lg')}>
              Sign in
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
