import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Database, Lock, ShieldCheck, WifiOff } from 'lucide-react';
import { buttonClasses } from '../../components/ui/button-variants';

const DATA_MAP = [
  [
    'Webcam frames',
    'Behavioural focus signals during a session',
    'Locally, in the browser',
    'Never stored',
    'No',
  ],
  [
    'Face / eye / phone observations',
    'Temporary session state',
    'Locally, in the browser',
    'Memory only during session; confirmed events summarised locally',
    'No',
  ],
  [
    'Focus sessions, scores, analytics',
    'Your history and insights',
    'Locally, in the browser',
    'Browser storage, per account',
    'No',
  ],
  [
    'Settings, goals & preferences',
    'Personalise your experience',
    'Locally, in the browser',
    'Browser storage, per account',
    'No',
  ],
  [
    'Account: email, password hash, full name',
    'Cloud identity & sign-in',
    'Supabase Auth',
    'Supabase account record',
    'Supabase only (auth)',
  ],
  [
    'Auth session token',
    'Keep you signed in',
    'Your browser',
    'Browser storage for the auth session',
    'Refreshed with Supabase',
  ],
] as const;

export default function PrivacyPage() {
  return (
    <div>
      <section className="fm-hero-gradient border-b border-[var(--border)]">
        <div className="mx-auto w-full max-w-[1200px] px-4 py-16 sm:px-6">
          <p className="text-xs font-semibold tracking-[0.09em] text-[var(--text-subtle)] uppercase">
            Privacy
          </p>
          <h1 className="mt-2 max-w-3xl text-[clamp(2rem,4.5vw,3.25rem)] leading-[1.08] font-semibold tracking-[-0.03em] text-[var(--text)]">
            Your focus is personal. Your data stays yours.
          </h1>
          <p className="mt-4 max-w-2xl text-[17px] leading-relaxed text-[var(--text-muted)]">
            FocusMind is built on one principle:{' '}
            <strong className="font-semibold text-[var(--text)]">
              cloud identity, local intelligence
            </strong>
            . The cloud manages your account; your camera, observations and focus history never
            leave this device.
          </p>
        </div>
      </section>

      <section className="border-b border-[var(--border)]">
        <div className="mx-auto w-full max-w-[1200px] px-4 py-12 sm:px-6">
          <h2 className="text-2xl font-semibold tracking-[-0.02em] text-[var(--text)]">
            What happens to each type of data
          </h2>
          <div className="mt-5 overflow-x-auto rounded-2xl border border-[var(--border)] bg-[var(--surface)]">
            <table className="w-full min-w-[760px] text-left text-sm">
              <caption className="sr-only">FocusMind AI data map</caption>
              <thead className="bg-[var(--bg-subtle)] text-xs tracking-[0.06em] text-[var(--text-subtle)] uppercase">
                <tr>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Data
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Purpose
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Processed
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Stored
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Sent to cloud
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {DATA_MAP.map((row) => (
                  <tr key={row[0]}>
                    <th scope="row" className="px-4 py-3 font-medium text-[var(--text)]">
                      {row[0]}
                    </th>
                    <td className="px-4 py-3 text-[var(--text-muted)]">{row[1]}</td>
                    <td className="px-4 py-3 text-[var(--text-muted)]">{row[2]}</td>
                    <td className="px-4 py-3 text-[var(--text-muted)]">{row[3]}</td>
                    <td className="px-4 py-3 text-[var(--text-muted)]">{row[4]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-xs text-[var(--text-subtle)]">
            The table scrolls horizontally on small screens. No webcam image, video, landmark or
            audio is ever stored, exported or uploaded.
          </p>
        </div>
      </section>

      <section className="border-b border-[var(--border)] bg-[var(--bg-subtle)]">
        <div className="mx-auto grid w-full max-w-[1200px] gap-5 px-4 py-12 sm:px-6 md:grid-cols-2">
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--success-soft)] text-[var(--success-text)]">
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            </span>
            <h2 className="mt-4 text-xl font-semibold text-[var(--text)]">Local intelligence</h2>
            <ul className="mt-3 space-y-2 text-sm leading-relaxed text-[var(--text-muted)]">
              <li>
                Face, eye and visible-phone analysis run in a self-hosted on-device vision worker.
                Frames are discarded immediately after inference.
              </li>
              <li>
                Focus score, analytics, session history and the coach are computed in your browser
                from local data.
              </li>
              <li>
                Strict Content Security Policy and a runtime network guard block non-essential
                external requests — including vision-library telemetry.
              </li>
              <li>
                No third-party analytics, advertising or tracking scripts are loaded on any page.
              </li>
            </ul>
          </div>
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--primary-soft)] text-[var(--primary-text)]">
              <Lock className="h-5 w-5" aria-hidden="true" />
            </span>
            <h2 className="mt-4 text-xl font-semibold text-[var(--text)]">Cloud identity</h2>
            <ul className="mt-3 space-y-2 text-sm leading-relaxed text-[var(--text-muted)]">
              <li>
                Account registration, email verification, sign-in and password recovery are handled
                by Supabase Auth.
              </li>
              <li>
                Only your email address, password hash, display name and authentication tokens are
                involved. Supabase's own privacy policy applies to that processing.
              </li>
              <li>
                Your focus history is{' '}
                <strong className="font-medium text-[var(--text)]">not synchronized</strong> to the
                cloud or across devices.
              </li>
              <li>
                If no cloud project is configured in a local build, accounts are stored in this
                browser only and the interface says so in demo mode.
              </li>
            </ul>
          </div>
        </div>
      </section>

      <section className="border-b border-[var(--border)]">
        <div className="mx-auto w-full max-w-[1200px] px-4 py-12 sm:px-6">
          <h2 className="text-2xl font-semibold tracking-[-0.02em] text-[var(--text)]">
            Your controls
          </h2>
          <div className="mt-6 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            {[
              {
                icon: Database,
                title: 'Export',
                body: 'Download your local sessions, events, alerts and settings as JSON at any time. Exports stay on your device.',
              },
              {
                icon: CheckCircle2,
                title: 'Delete local data',
                body: 'Delete a single session or all of your local data from Settings. Nothing is kept in the background.',
              },
              {
                icon: Lock,
                title: 'Sign out',
                body: 'Stops the camera and any active session, clears in-memory state and locks the app. Your local history stays until you delete it.',
              },
              {
                icon: WifiOff,
                title: 'Delete account',
                body: 'Removes your local data and signs you out. Cloud account deletion is performed through the configured account deletion path.',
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

      <section className="border-b border-[var(--border)] bg-[var(--bg-subtle)]">
        <div className="mx-auto grid w-full max-w-[1200px] gap-8 px-4 py-12 sm:px-6 lg:grid-cols-2">
          <div>
            <h2 className="text-2xl font-semibold tracking-[-0.02em] text-[var(--text)]">
              Shared browsers & multi-account use
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[var(--text-muted)]">
              Local focus history is stored separately for each signed-in account on this browser.
              Someone using a different FocusMind account cannot see your sessions or settings. If
              you share the same browser profile and the same account, they can access that
              account's local history — use a separate browser profile or delete your local data
              when you are finished.
            </p>
          </div>
          <div>
            <h2 className="text-2xl font-semibold tracking-[-0.02em] text-[var(--text)]">
              Limits & honest disclaimers
            </h2>
            <ul className="mt-3 space-y-2 text-sm leading-relaxed text-[var(--text-muted)]">
              <li>
                FocusMind provides behavioural focus estimates, not medical, psychological or
                attention measurements. It is not a diagnostic device.
              </li>
              <li>
                Clearing your browser's site data deletes local history and signs you out — this
                cannot be undone by FocusMind.
              </li>
              <li>
                Exported JSON files leave the app's control and are stored wherever you save them.
              </li>
              <li>
                Camera availability and accuracy depend on your device, lighting and browser. A
                missing face is never counted as distraction.
              </li>
            </ul>
          </div>
        </div>
      </section>

      <section className="mx-auto w-full max-w-[1200px] px-4 py-14 text-center sm:px-6">
        <h2 className="text-3xl font-semibold tracking-[-0.02em] text-[var(--text)]">
          Focus on your work. Not on your data.
        </h2>
        <div className="mt-5 flex flex-wrap justify-center gap-3">
          <Link to="/auth/sign-up" className={buttonClasses('primary', 'lg')}>
            Start focusing <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
          <Link to="/how-it-works" className={buttonClasses('secondary', 'lg')}>
            How it works
          </Link>
        </div>
      </section>
    </div>
  );
}
