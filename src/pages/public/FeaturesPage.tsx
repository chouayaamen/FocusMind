import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BarChart3,
  Camera,
  Lock,
  Monitor,
  ShieldCheck,
  Sparkles,
  Timer,
} from 'lucide-react';
import { buttonClasses } from '../../components/ui/button-variants';
import { PrivacyChip, ProgressBar, ScoreRing } from '../../components/ui/misc';

function FeatureSection({
  id,
  eyebrow,
  title,
  children,
  visual,
  reverse = false,
}: {
  id: string;
  eyebrow: string;
  title: string;
  children: React.ReactNode;
  visual: React.ReactNode;
  reverse?: boolean;
}) {
  return (
    <section id={id} className="scroll-mt-24 border-b border-[var(--border)]">
      <div
        className={`mx-auto grid w-full max-w-[1200px] items-center gap-8 px-4 py-14 sm:px-6 lg:grid-cols-2 lg:gap-14 ${reverse ? 'lg:[&>*:first-child]:order-2' : ''}`}
      >
        <div>
          <p className="text-xs font-semibold tracking-[0.09em] text-[var(--text-subtle)] uppercase">
            {eyebrow}
          </p>
          <h2 className="mt-2 text-3xl font-semibold tracking-[-0.02em] text-[var(--text)]">
            {title}
          </h2>
          <div className="mt-4 space-y-3 text-[15px] leading-relaxed text-[var(--text-muted)]">
            {children}
          </div>
        </div>
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-[var(--shadow-sm)] sm:p-6">
          {visual}
        </div>
      </div>
    </section>
  );
}

export default function FeaturesPage() {
  return (
    <div>
      <section className="fm-hero-gradient border-b border-[var(--border)]">
        <div className="mx-auto w-full max-w-[1200px] px-4 py-16 sm:px-6">
          <p className="text-xs font-semibold tracking-[0.09em] text-[var(--text-subtle)] uppercase">
            Features
          </p>
          <h1 className="mt-2 max-w-3xl text-[clamp(2rem,4.5vw,3.25rem)] leading-[1.08] font-semibold tracking-[-0.03em] text-[var(--text)]">
            Everything you need to understand and improve your focus
          </h1>
          <p className="mt-4 max-w-2xl text-[17px] leading-relaxed text-[var(--text-muted)]">
            Calm focus sessions, an explainable behavioural score, local analytics and a coach that
            is honest about what it is — all private by design.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link to="/auth/sign-up" className={buttonClasses('primary', 'lg')}>
              Start focusing <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link to="/how-it-works" className={buttonClasses('secondary', 'lg')}>
              How it works
            </Link>
          </div>
        </div>
      </section>

      <FeatureSection
        id="sessions"
        eyebrow="Focus sessions"
        title="A calm workspace for deep work"
        visual={
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--success-soft)] px-2.5 py-1 text-xs font-medium text-[var(--success-text)]">
                <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" /> Focused
              </span>
              <PrivacyChip active />
            </div>
            <div className="text-center">
              <p className="font-mono text-[56px] leading-none font-semibold tracking-[-0.03em] text-[var(--text)]">
                24:38
              </p>
              <p className="mt-2 text-xs text-[var(--text-subtle)]">Elapsed of 45:00 planned</p>
              <div className="mx-auto mt-4 max-w-sm">
                <ProgressBar value={55} label="Focus session progress preview" />
              </div>
            </div>
            <div className="flex flex-wrap gap-2 text-xs text-[var(--text-muted)]">
              <span className="rounded-full bg-[var(--surface-hover)] px-2.5 py-1">Focused</span>
              <span className="rounded-full bg-[var(--warning-soft)] px-2.5 py-1 text-[var(--warning-text)]">
                Possible distraction
              </span>
              <span className="rounded-full bg-[var(--warning-soft)] px-2.5 py-1 text-[var(--warning-text)]">
                Attention needed
              </span>
              <span className="rounded-full bg-[var(--surface-hover)] px-2.5 py-1">
                Camera unavailable
              </span>
            </div>
          </div>
        }
      >
        <p>
          Choose a subject and an optional plan, then start a session when you are ready. FocusMind
          shows a central timer, a live camera preview and a status that stays calm:
        </p>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>Focused, Possible distraction, Attention needed, Paused or Camera unavailable</li>
          <li>Pause, resume and end at any time — ending stops the camera immediately</li>
          <li>Visual and optional sound alerts you control, with a cooldown between alerts</li>
          <li>No camera? Manual timer sessions still work in limited mode, without a score</li>
        </ul>
        <p className="flex items-start gap-2 rounded-xl bg-[var(--bg-subtle)] p-3 text-sm">
          <ShieldCheck
            className="mt-0.5 h-4 w-4 shrink-0 text-[var(--success-text)]"
            aria-hidden="true"
          />
          A persistent chip shows when the camera is active and that everything is processed on this
          device.
        </p>
      </FeatureSection>

      <FeatureSection
        id="score"
        eyebrow="Explainable focus score"
        title="A behavioural estimate you can actually understand"
        reverse
        visual={
          <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-center sm:gap-6">
            <ScoreRing value={86} size={132} caption="Behavioural estimate" />
            <div className="w-full space-y-3">
              {[
                { label: 'Visible phone exposure', value: 14 },
                { label: 'Prolonged eye closure', value: 6 },
                { label: 'Observation coverage', value: 91 },
              ].map((item) => (
                <div key={item.label}>
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <span className="text-[var(--text-muted)]">{item.label}</span>
                    <span className="font-mono text-[var(--text)]">{item.value}%</span>
                  </div>
                  <ProgressBar value={item.value} label={item.label} />
                </div>
              ))}
            </div>
          </div>
        }
      >
        <p>
          When enough of a session has been observed, FocusMind computes a score from confirmed
          observations and coverage — and shows every component that fed into it.
        </p>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>
            Only confirmed events count: a visible phone, prolonged eye closure, and observation
            coverage
          </li>
          <li>Insufficient data is shown as “not enough data” — never as a zero or a guess</li>
          <li>Estimated focus time is clearly labelled as derived from the behavioural estimate</li>
        </ul>
        <p className="rounded-xl border border-[color-mix(in_srgb,var(--warning)_35%,transparent)] bg-[var(--warning-soft)] p-3 text-sm text-[var(--text)]">
          FocusMind does not measure attention, fatigue or mental state, and it is not a medical
          device. The score is a behavioural estimate based on what the camera could observe.
        </p>
      </FeatureSection>

      <FeatureSection
        id="analytics"
        eyebrow="Analytics & history"
        title="See your patterns, not just your numbers"
        visual={
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-[var(--bg-subtle)] p-3">
                <p className="text-[11px] font-semibold tracking-[0.07em] text-[var(--text-subtle)] uppercase">
                  Daily focus
                </p>
                <p className="mt-1 font-mono text-2xl font-semibold text-[var(--text)]">1h 18m</p>
              </div>
              <div className="rounded-xl bg-[var(--bg-subtle)] p-3">
                <p className="text-[11px] font-semibold tracking-[0.07em] text-[var(--text-subtle)] uppercase">
                  Focus score
                </p>
                <p className="mt-1 font-mono text-2xl font-semibold text-[var(--text)]">82</p>
              </div>
            </div>
            <div
              className="flex h-28 items-end gap-2 rounded-xl bg-[var(--bg-subtle)] p-3"
              aria-hidden="true"
            >
              {[58, 44, 76, 52, 92, 36, 24].map((h, i) => (
                <span
                  key={i}
                  className={
                    i % 2 === 0
                      ? 'flex-1 rounded-t-md bg-gradient-to-t from-[var(--primary)] to-[var(--accent)]'
                      : 'flex-1 rounded-t-md bg-[var(--surface-active)]'
                  }
                  style={{ height: `${h}%` }}
                />
              ))}
            </div>
            <div className="divide-y divide-[var(--border)] text-sm">
              {[
                ['Mathematics', '38:12', '88'],
                ['Physics', '45:00', '82'],
                ['History', '22:40', '—'],
              ].map(([subject, time, score]) => (
                <div key={subject} className="flex items-center justify-between py-2">
                  <span className="text-[var(--text)]">{subject}</span>
                  <span className="font-mono text-xs text-[var(--text-muted)]">{time}</span>
                  <span className="font-mono text-xs text-[var(--text)]">{score}</span>
                </div>
              ))}
            </div>
          </div>
        }
      >
        <p>
          All analytics are computed from real local sessions, scoped to your account, for the
          periods you choose.
        </p>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>Daily focus time, weekly trends and score trends, with insufficient-data states</li>
          <li>
            Distraction events broken down by type — phone visible, prolonged eye closure, face
            absent (informational)
          </li>
          <li>
            Session history with detailed reports and timelines, searchable and filterable by
            subject
          </li>
          <li>Export your local data as JSON whenever you want</li>
        </ul>
      </FeatureSection>

      <FeatureSection
        id="coach"
        eyebrow="AI Coach"
        title="Practical suggestions, grounded in your data"
        reverse
        visual={
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-[10px] bg-[var(--accent-soft)] text-[var(--accent-text)]">
                <Sparkles className="h-[18px] w-[18px]" aria-hidden="true" />
              </span>
              <div>
                <p className="text-sm font-semibold text-[var(--text)]">Latest session</p>
                <p className="text-xs text-[var(--text-subtle)]">Mathematics · 38:12 · score 88</p>
              </div>
            </div>
            <p className="rounded-xl bg-[var(--bg-subtle)] p-3 text-sm leading-relaxed text-[var(--text-muted)]">
              “Strong session: 94% observation coverage, no visible phone, one short face-absence
              gap.”
            </p>
            <div className="rounded-xl border border-[var(--border)] p-3">
              <p className="text-xs font-semibold tracking-[0.07em] text-[var(--text-subtle)] uppercase">
                Recommendation
              </p>
              <p className="mt-1 text-sm text-[var(--text)]">
                Try a 45-minute morning block — your score is highest before 10:00.
              </p>
            </div>
            <p className="text-xs text-[var(--text-subtle)]">
              Local coach · rules-based · no external AI model connected
            </p>
          </div>
        }
      >
        <p>
          The coach turns your local session data into observations and small, concrete suggestions.
          It separates what it observed from what you might try next.
        </p>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>Session summaries, weekly trends and subject breakdowns with evidence</li>
          <li>
            An assistant that answers questions from your local data and says when it does not know
          </li>
          <li>
            Honest labelling: the current coach is local and rules-based — no external LLM is
            connected
          </li>
        </ul>
      </FeatureSection>

      <FeatureSection
        id="privacy"
        eyebrow="Privacy & control"
        title="Cloud identity. Local intelligence."
        visual={
          <div className="space-y-3">
            <div className="flex items-start gap-3 rounded-xl bg-[var(--success-soft)] p-3.5">
              <Camera
                className="mt-0.5 h-4 w-4 shrink-0 text-[var(--success-text)]"
                aria-hidden="true"
              />
              <div>
                <p className="text-sm font-semibold text-[var(--text)]">On this device</p>
                <p className="mt-0.5 text-xs leading-relaxed text-[var(--text-muted)]">
                  Webcam frames, local vision inference, sessions, analytics and coach.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3 rounded-xl bg-[var(--primary-soft)] p-3.5">
              <Lock
                className="mt-0.5 h-4 w-4 shrink-0 text-[var(--primary-text)]"
                aria-hidden="true"
              />
              <div>
                <p className="text-sm font-semibold text-[var(--text)]">In the cloud</p>
                <p className="mt-0.5 text-xs leading-relaxed text-[var(--text-muted)]">
                  Only your account: email, password hash and display name via Supabase Auth.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3 rounded-xl bg-[var(--bg-subtle)] p-3.5">
              <BarChart3
                className="mt-0.5 h-4 w-4 shrink-0 text-[var(--text-muted)]"
                aria-hidden="true"
              />
              <div>
                <p className="text-sm font-semibold text-[var(--text)]">
                  Per-account local history
                </p>
                <p className="mt-0.5 text-xs leading-relaxed text-[var(--text-muted)]">
                  Separate storage per account on a shared browser. Nothing is synced across
                  devices.
                </p>
              </div>
            </div>
          </div>
        }
      >
        <p>
          FocusMind keeps your camera stream, observations and history on your device. The cloud is
          used only to manage your account identity.
        </p>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>No webcam image or video is stored, uploaded or shared</li>
          <li>No third-party trackers, ads or analytics scripts</li>
          <li>
            Signing out stops the camera and locks the app; your history stays until you delete it
          </li>
        </ul>
        <Link to="/privacy" className={buttonClasses('secondary', 'md')}>
          Read our privacy approach
        </Link>
      </FeatureSection>

      <FeatureSection
        id="experience"
        eyebrow="Adaptive experience"
        title="Light, dark or system — on every screen"
        reverse
        visual={
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-[#e2e8f0] bg-[#f7f8fc] p-4 text-[#111827]">
              <div className="mb-2 flex items-center gap-2 text-xs font-medium">
                <Monitor className="h-4 w-4 text-[#6d5ce8]" aria-hidden="true" /> Light
              </div>
              <div className="h-3 w-24 rounded-full bg-[#6d5ce8]" />
              <div className="mt-2 h-2 w-32 rounded-full bg-[#cbd5e1]" />
              <div className="mt-3 rounded-lg border border-[#e2e8f0] bg-white p-2 text-[11px] text-[#475569]">
                Calm surfaces, clear contrast
              </div>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#111827] p-4 text-[#f8fafc]">
              <div className="mb-2 flex items-center gap-2 text-xs font-medium">
                <Timer className="h-4 w-4 text-[#8b78ff]" aria-hidden="true" /> Dark
              </div>
              <div className="h-3 w-24 rounded-full bg-[#8b78ff]" />
              <div className="mt-2 h-2 w-32 rounded-full bg-white/20" />
              <div className="mt-3 rounded-lg border border-white/10 bg-[#17152b] p-2 text-[11px] text-[#cbd5e1]">
                Midnight surfaces, violet accent
              </div>
            </div>
          </div>
        }
      >
        <p>
          Choose Light, Dark or System in Settings → Appearance. Your preference is saved and
          applied consistently across pages, charts, forms, modals and navigation.
        </p>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>Designed for desktop, tablet and mobile from 390 px</li>
          <li>Keyboard accessible with visible focus rings and reduced-motion support</li>
          <li>Inter for interface, JetBrains Mono for timers and metrics</li>
        </ul>
      </FeatureSection>

      <section className="mx-auto w-full max-w-[1200px] px-4 py-14 text-center sm:px-6">
        <h2 className="text-3xl font-semibold tracking-[-0.02em] text-[var(--text)]">
          Ready to see your focus clearly?
        </h2>
        <div className="mt-5 flex flex-wrap justify-center gap-3">
          <Link to="/auth/sign-up" className={buttonClasses('primary', 'lg')}>
            Start focusing <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
          <Link to="/privacy" className={buttonClasses('secondary', 'lg')}>
            Privacy approach
          </Link>
        </div>
      </section>
    </div>
  );
}
