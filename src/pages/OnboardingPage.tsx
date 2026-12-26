import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Bell,
  Camera,
  CameraOff,
  Check,
  CheckCircle2,
  Clock,
  Info,
  ShieldCheck,
  Sparkles,
  Volume2,
} from 'lucide-react';
import { Logo } from '../components/Brand';
import { Alert } from '../components/ui/alert';
import { Button } from '../components/ui/button';
import { RadioCard, SegmentedControl, Switch } from '../components/ui/form';
import { ProgressBar, PrivacyChip, ThemeToggle } from '../components/ui/misc';
import { useAuth } from '../app/providers/auth-context';
import { useSettingsStore } from '../app/providers/settings-context';
import { useAudioService } from '../app/providers/session-context';
import { ALERT_TONES } from '../domain/alerts';
import { greetingName } from '../lib/profile';
import {
  loadOnboarding,
  saveOnboarding,
  type OnboardingData,
  type OnboardingPreferences,
} from '../lib/onboarding';

const STEP_LABELS = [
  'Welcome',
  'Preferences',
  'Camera & privacy',
  'Camera permission',
  'Camera test',
  'Readiness check',
  'Alert preferences',
  'All set',
] as const;

const GOAL_OPTIONS: ReadonlyArray<{
  value: OnboardingPreferences['goal'];
  title: string;
  description: string;
}> = [
  {
    value: 'study',
    title: 'Study & exams',
    description: 'Revision blocks, assignments and exam preparation.',
  },
  {
    value: 'deep-work',
    title: 'Deep work & coding',
    description: 'Focused project work, writing code, analysis.',
  },
  {
    value: 'creative',
    title: 'Writing & creative',
    description: 'Essays, design, music and creative flow.',
  },
  {
    value: 'general',
    title: 'General productivity',
    description: 'A bit of everything — build a calmer routine.',
  },
];

function getMediaDevices(): MediaDevices | null {
  if (typeof navigator === 'undefined') return null;
  return navigator.mediaDevices ?? null;
}

export default function OnboardingPage() {
  const { user, kind } = useAuth();
  const navigate = useNavigate();
  const settingsStore = useSettingsStore();
  const audioService = useAudioService();
  const [data, setData] = useState<OnboardingData>(() => {
    const stored = loadOnboarding(user?.id);
    const current = settingsStore.getSettings();
    const visual =
      current.alerts.rules.phone_detected.visual &&
      current.alerts.rules.eyes_closed_prolonged.visual;
    return {
      ...stored,
      alerts: {
        visual,
        sound: current.alerts.audioEnabledByPreference,
        unlocked: audioService.isUnlocked(),
      },
    };
  });
  const [step, setStep] = useState<number>(() => {
    const stored = loadOnboarding(user?.id);
    return stored.completed ? 0 : Math.min(Math.max(stored.step ?? 0, 0), STEP_LABELS.length - 1);
  });

  // Camera state
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [cameraState, setCameraState] = useState<
    'idle' | 'requesting' | 'granted' | 'denied' | 'unavailable'
  >('idle');
  const [cameraMessage, setCameraMessage] = useState<string | null>(null);
  const [readiness, setReadiness] = useState<{
    stream: boolean;
    video: boolean;
    worker: boolean;
    checked: boolean;
  }>({
    stream: false,
    video: false,
    worker: false,
    checked: false,
  });
  const [soundStatus, setSoundStatus] = useState<string | null>(null);

  const persist = (next: OnboardingData) => {
    setData(next);
    if (user?.id) saveOnboarding(user.id, next);
  };

  const stopCamera = useCallback(() => {
    const stream = streamRef.current;
    streamRef.current = null;
    if (stream) {
      for (const track of stream.getTracks()) {
        try {
          track.stop();
        } catch {
          // ignore
        }
      }
    }
    if (videoRef.current) videoRef.current.srcObject = null;
  }, []);

  useEffect(() => () => stopCamera(), [stopCamera]);

  // Attach live preview when on camera test steps and stream exists.
  useEffect(() => {
    const video = videoRef.current;
    const stream = streamRef.current;
    if (video && stream) {
      video.srcObject = stream;
      void video.play().catch(() => undefined);
    }
  }, [step, cameraState]);

  // Stop camera when leaving camera steps (privacy).
  useEffect(() => {
    if (step < 3 || step > 5) stopCamera();
  }, [step, stopCamera]);

  const goTo = (next: number, overrides: Partial<OnboardingData> = {}) => {
    const clamped = Math.min(Math.max(next, 0), STEP_LABELS.length - 1);
    setStep(clamped);
    persist({ ...data, ...overrides, step: clamped });
    if (typeof window !== 'undefined') window.scrollTo({ top: 0 });
  };

  const requestCamera = async () => {
    const mediaDevices = getMediaDevices();
    if (!mediaDevices || typeof mediaDevices.getUserMedia !== 'function') {
      setCameraState('unavailable');
      setCameraMessage(
        'Camera access is not supported in this browser or requires a secure (HTTPS) context.',
      );
      return;
    }
    if (!window.isSecureContext) {
      setCameraState('unavailable');
      setCameraMessage('Camera access requires a secure context (HTTPS or localhost).');
      return;
    }
    setCameraState('requesting');
    setCameraMessage(null);
    try {
      const stream = await mediaDevices.getUserMedia({
        video: { width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false,
      });
      streamRef.current = stream;
      setCameraState('granted');
      persist({ ...data, limitedMode: false, cameraTested: false });
    } catch (error) {
      const name = error instanceof DOMException ? error.name : '';
      stopCamera();
      if (name === 'NotAllowedError' || name === 'SecurityError') {
        setCameraState('denied');
        setCameraMessage(
          "Camera access was blocked. You can allow it in your browser's site settings and try again — or continue without a camera.",
        );
      } else if (name === 'NotFoundError' || name === 'OverconstrainedError') {
        setCameraState('unavailable');
        setCameraMessage('No camera was found on this device. You can continue in limited mode.');
      } else if (name === 'NotReadableError' || name === 'AbortError') {
        setCameraState('unavailable');
        setCameraMessage(
          'The camera appears to be busy or unreadable. Close other apps using it and try again.',
        );
      } else {
        setCameraState('unavailable');
        setCameraMessage('We could not start the camera. Try again or continue without it.');
      }
    }
  };

  const continueWithoutCamera = () => {
    stopCamera();
    setCameraState('idle');
    setCameraMessage(null);
    goTo(6, { limitedMode: true });
  };

  const runReadinessCheck = () => {
    const video = videoRef.current;
    const stream = streamRef.current;
    const streamOk = Boolean(
      stream && stream.getVideoTracks().some((track) => track.readyState === 'live'),
    );
    const videoOk = Boolean(video && video.readyState >= 2 && video.videoWidth > 0);
    setReadiness({ stream: streamOk, video: videoOk, worker: streamOk && videoOk, checked: true });
    if (streamOk && videoOk) {
      persist({ ...data, cameraTested: true, limitedMode: false });
    }
  };

  const persistVisualPreference = (visual: boolean) => {
    persist({ ...data, alerts: { ...data.alerts, visual } });
    settingsStore.updateSettings({
      alerts: {
        rules: {
          phone_detected: { visual },
          eyes_closed_prolonged: { visual },
        },
      },
    });
  };

  const setSoundPreference = (enabled: boolean) => {
    persist({ ...data, alerts: { ...data.alerts, sound: enabled } });
    settingsStore.updateSettings({ alerts: { audioEnabledByPreference: enabled } });
  };

  /**
   * Must be called from an explicit user gesture (switch click or button click).
   * Uses the shared WebAudioService instance that AlertManager also uses, so unlocking here
   * makes alert tones work during focus sessions, and persists the preference to settings.
   */
  const unlockSound = async () => {
    setSoundStatus(null);
    let unlocked: boolean;
    try {
      unlocked = await audioService.unlock();
    } catch {
      unlocked = false;
    }
    if (!unlocked) {
      setSoundStatus(
        'Sound could not be enabled. You can try again from Settings → Alerts & notifications.',
      );
      return;
    }
    const outcome = await audioService.playAlertTone(
      ALERT_TONES.phone_detected,
      settingsStore.getSettings().alerts.volume,
    );
    persist({ ...data, alerts: { ...data.alerts, unlocked: true, sound: true } });
    settingsStore.updateSettings({ alerts: { audioEnabledByPreference: true } });
    setSoundStatus(
      outcome === 'played'
        ? 'Sound enabled — you should hear a short chime. Alerts will play during focus sessions.'
        : 'Sound preference enabled. You can enable audio unlock again from Settings → Alerts & notifications.',
    );
  };

  const finish = (target: '/dashboard' | '/focus') => {
    stopCamera();
    persist({ ...data, completed: true, skippedForNow: false, step: STEP_LABELS.length - 1 });
    navigate(target, { replace: true });
  };

  const skipForNow = () => {
    stopCamera();
    persist({ ...data, skippedForNow: true });
    navigate('/dashboard', { replace: true });
  };

  const updatePreferences = (patch: Partial<OnboardingPreferences>) => {
    persist({ ...data, preferences: { ...data.preferences, ...patch } });
  };

  const isDemo = kind === 'local-demo';

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <a
        href="#onboarding-main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[60] focus:rounded-[10px] focus:bg-[var(--primary)] focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-[var(--primary-foreground)]"
      >
        Skip to content
      </a>
      <header className="border-b border-[var(--border)] bg-[var(--surface)]">
        <div className="mx-auto flex w-full max-w-[960px] items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <Link to="/dashboard" aria-label="FocusMind AI" className="rounded-lg">
            <Logo />
          </Link>
          <div className="flex items-center gap-2">
            <ThemeToggle compact />
            <Link
              to="/dashboard"
              className="text-sm font-medium text-[var(--text-muted)] hover:text-[var(--text)]"
            >
              Explore first
            </Link>
          </div>
        </div>
      </header>

      <main
        id="onboarding-main"
        tabIndex={-1}
        className="mx-auto w-full max-w-[880px] px-4 py-8 sm:px-6 sm:py-12"
      >
        <div className="mb-2 flex items-center justify-between gap-3 text-xs text-[var(--text-subtle)]">
          <span className="font-medium tracking-[0.06em] uppercase">
            Step {step + 1} of {STEP_LABELS.length} · {STEP_LABELS[step]}
          </span>
          <span>About 2 minutes</span>
        </div>
        <ProgressBar
          value={((step + 1) / STEP_LABELS.length) * 100}
          label={`Onboarding progress: step ${step + 1} of ${STEP_LABELS.length}`}
          className="mb-8"
        />

        {isDemo ? (
          <div className="mb-6">
            <Alert variant="info" role="note">
              Demo mode: accounts are stored in this browser only. Connect Supabase env variables
              for real email authentication.
            </Alert>
          </div>
        ) : null}

        {step === 0 ? (
          <section aria-labelledby="onb-welcome-title" className="text-center">
            <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[var(--primary-soft)] text-[var(--primary-text)]">
              <Sparkles className="h-8 w-8" aria-hidden="true" />
            </span>
            <h1
              id="onb-welcome-title"
              className="mt-5 text-3xl font-semibold tracking-[-0.02em] text-[var(--text)] sm:text-4xl"
            >
              Welcome to FocusMind{user?.fullName || user?.pseudo ? `, ${greetingName(user)}` : ''}
            </h1>
            <p className="mx-auto mt-3 max-w-xl text-[15px] leading-relaxed text-[var(--text-muted)]">
              Let's set up your private focus space. You will choose what you are working toward,
              see exactly how the camera is used, and pick how you want to be nudged.
            </p>
            <div className="mx-auto mt-6 grid max-w-2xl gap-3 text-left sm:grid-cols-3">
              {[
                {
                  icon: ShieldCheck,
                  text: 'Private by design — camera frames never leave this device',
                },
                { icon: Camera, text: 'We explain the camera before asking' },
                { icon: Clock, text: 'You can explore without a camera' },
              ].map(({ icon: Icon, text }) => (
                <div
                  key={text}
                  className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3.5 text-xs leading-relaxed text-[var(--text-muted)]"
                >
                  <Icon className="mb-2 h-4 w-4 text-[var(--primary-text)]" aria-hidden="true" />
                  {text}
                </div>
              ))}
            </div>
            <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Button size="lg" onClick={() => goTo(1)}>
                Get started <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Button>
              <Button variant="ghost" size="lg" onClick={skipForNow}>
                Skip for now — explore the app
              </Button>
            </div>
          </section>
        ) : null}

        {step === 1 ? (
          <section aria-labelledby="onb-prefs-title">
            <h1
              id="onb-prefs-title"
              className="text-2xl font-semibold tracking-[-0.02em] text-[var(--text)] sm:text-3xl"
            >
              What are you focusing on?
            </h1>
            <p className="mt-2 text-sm text-[var(--text-muted)]">
              This helps FocusMind tailor your default session. You can change it later in Settings.
            </p>
            <div className="mt-6 grid gap-2.5 sm:grid-cols-2">
              {GOAL_OPTIONS.map((option) => (
                <RadioCard
                  key={option.value}
                  name="onb-goal"
                  value={option.value}
                  checked={data.preferences.goal === option.value}
                  onChange={(value) =>
                    updatePreferences({ goal: value as OnboardingPreferences['goal'] })
                  }
                  title={option.title}
                  description={option.description}
                />
              ))}
            </div>
            <div className="mt-6 grid gap-5 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:grid-cols-2">
              <div>
                <p className="text-sm font-medium text-[var(--text)]">Preferred session length</p>
                <div className="mt-2">
                  <SegmentedControl
                    ariaLabel="Preferred session length"
                    value={String(data.preferences.sessionLength)}
                    onChange={(value) =>
                      updatePreferences({
                        sessionLength: Number(value) as OnboardingPreferences['sessionLength'],
                      })
                    }
                    options={[25, 45, 60, 90].map((minutes) => ({
                      value: String(minutes),
                      label: `${minutes} min`,
                    }))}
                  />
                </div>
              </div>
              <div>
                <p className="text-sm font-medium text-[var(--text)]">How do you like to work?</p>
                <div className="mt-2">
                  <SegmentedControl
                    ariaLabel="Work style"
                    value={data.preferences.workStyle}
                    onChange={(value) =>
                      updatePreferences({ workStyle: value as OnboardingPreferences['workStyle'] })
                    }
                    options={[
                      { value: 'quick', label: 'Quick sessions' },
                      { value: 'deep', label: 'Deep blocks' },
                    ]}
                  />
                </div>
              </div>
              <div>
                <label htmlFor="onb-weekly" className="text-sm font-medium text-[var(--text)]">
                  Weekly session goal
                </label>
                <input
                  id="onb-weekly"
                  type="number"
                  min={1}
                  max={14}
                  value={data.preferences.weeklyGoal}
                  onChange={(event) =>
                    updatePreferences({
                      weeklyGoal: Math.min(14, Math.max(1, Number(event.target.value) || 1)),
                    })
                  }
                  className="mt-2 h-11 w-28 rounded-[10px] border border-[var(--border-control)] bg-[var(--surface)] px-3 font-mono text-[var(--text)]"
                />
                <span className="ml-2 text-xs text-[var(--text-subtle)]">sessions per week</span>
              </div>
              <div>
                <label htmlFor="onb-intention" className="text-sm font-medium text-[var(--text)]">
                  Focus intention{' '}
                  <span className="font-normal text-[var(--text-subtle)]">(optional)</span>
                </label>
                <input
                  id="onb-intention"
                  type="text"
                  maxLength={80}
                  value={data.preferences.focusIntention}
                  onChange={(event) => updatePreferences({ focusIntention: event.target.value })}
                  placeholder="e.g. Revise for January exams"
                  className="mt-2 h-11 w-full rounded-[10px] border border-[var(--border-control)] bg-[var(--surface)] px-3 text-[var(--text)]"
                />
              </div>
            </div>
            <StepFooter onBack={() => goTo(0)} onNext={() => goTo(2)} />
          </section>
        ) : null}

        {step === 2 ? (
          <section aria-labelledby="onb-camera-title">
            <h1
              id="onb-camera-title"
              className="text-2xl font-semibold tracking-[-0.02em] text-[var(--text)] sm:text-3xl"
            >
              How FocusMind sees focus — without watching you
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[var(--text-muted)]">
              During a focus session, FocusMind uses your camera to notice a few behavioural
              signals. Everything is analysed on this device.
            </p>
            <div className="mt-6 grid gap-3 sm:grid-cols-3">
              {[
                {
                  icon: Camera,
                  title: 'Processed locally',
                  body: 'Frames are analysed in your browser and discarded right after inference.',
                },
                {
                  icon: ShieldCheck,
                  title: 'Never uploaded',
                  body: 'No images or video are stored, sent or shared.',
                },
                {
                  icon: Clock,
                  title: 'You stay in control',
                  body: 'The camera stays off until you allow it — and stops at any time.',
                },
              ].map(({ icon: Icon, title, body }) => (
                <div
                  key={title}
                  className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4"
                >
                  <span className="inline-flex h-9 w-9 items-center justify-center rounded-[10px] bg-[var(--primary-soft)] text-[var(--primary-text)]">
                    <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
                  </span>
                  <h2 className="mt-3 text-sm font-semibold text-[var(--text)]">{title}</h2>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--text-muted)]">{body}</p>
                </div>
              ))}
            </div>
            <div className="mt-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
              <p className="text-sm font-medium text-[var(--text)]">What FocusMind looks for</p>
              <ul className="mt-2 grid gap-1.5 text-sm text-[var(--text-muted)] sm:grid-cols-3">
                <li>• Face presence</li>
                <li>• Prolonged eye closure</li>
                <li>• A visibly held phone</li>
              </ul>
              <p className="mt-3 flex items-start gap-2 text-xs text-[var(--text-subtle)]">
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                FocusMind estimates behaviour from observable signals. It is not a medical device
                and does not measure attention, fatigue or mental state.
              </p>
            </div>
            <StepFooter onBack={() => goTo(1)} onNext={() => goTo(3)} nextLabel="Continue" />
          </section>
        ) : null}

        {step === 3 ? (
          <section aria-labelledby="onb-permission-title">
            <h1
              id="onb-permission-title"
              className="text-2xl font-semibold tracking-[-0.02em] text-[var(--text)] sm:text-3xl"
            >
              Allow camera access?
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[var(--text-muted)]">
              When you press{' '}
              <strong className="font-medium text-[var(--text)]">Allow camera</strong>, your browser
              will ask for permission. FocusMind starts the camera only on your click and stops it
              when you leave this step, pause a session or sign out.
            </p>
            <ul className="mt-5 space-y-2 text-sm text-[var(--text-muted)]">
              {[
                'The stream is processed in your browser — never uploaded or stored as images',
                'The camera indicator stays visible while the camera is on',
                'You can continue without a camera in limited mode',
              ].map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <Check
                    className="mt-0.5 h-4 w-4 shrink-0 text-[var(--success-text)]"
                    aria-hidden="true"
                  />
                  {item}
                </li>
              ))}
            </ul>
            {cameraMessage ? (
              <div className="mt-5">
                <Alert variant={cameraState === 'denied' ? 'warning' : 'error'} role="alert">
                  {cameraMessage}
                </Alert>
              </div>
            ) : null}
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Button
                size="lg"
                onClick={() => void requestCamera()}
                disabled={cameraState === 'requesting'}
                aria-busy={cameraState === 'requesting'}
              >
                <Camera className="h-4 w-4" aria-hidden="true" />
                {cameraState === 'requesting'
                  ? 'Waiting for permission…'
                  : cameraState === 'denied' || cameraState === 'unavailable'
                    ? 'Try camera again'
                    : 'Allow camera'}
              </Button>
              <Button variant="secondary" size="lg" onClick={continueWithoutCamera}>
                <CameraOff className="h-4 w-4" aria-hidden="true" />
                Continue without camera
              </Button>
            </div>
            {cameraState === 'granted' ? (
              <div className="mt-4">
                <Alert variant="success" role="status">
                  Camera access granted.{' '}
                  <button type="button" className="font-semibold underline" onClick={() => goTo(4)}>
                    Continue to camera test
                  </button>
                </Alert>
              </div>
            ) : null}
            <StepFooter onBack={() => goTo(2)} hideNext />
          </section>
        ) : null}

        {step === 4 ? (
          <section aria-labelledby="onb-test-title">
            <h1
              id="onb-test-title"
              className="text-2xl font-semibold tracking-[-0.02em] text-[var(--text)] sm:text-3xl"
            >
              Let's check your camera
            </h1>
            <p className="mt-2 text-sm text-[var(--text-muted)]">
              Position your face and, if possible, your work area within the frame. Nothing is
              recorded.
            </p>
            <div className="mt-5 overflow-hidden rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-subtle)]">
              <div className="relative aspect-video w-full">
                <video
                  ref={videoRef}
                  muted
                  playsInline
                  aria-label="Camera preview"
                  className="h-full w-full scale-x-[-1] object-cover"
                />
                <span className="absolute top-3 right-3">
                  <PrivacyChip active={cameraState === 'granted'} />
                </span>
                {cameraState !== 'granted' ? (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-[var(--bg-subtle)] p-6 text-center">
                    <CameraOff className="h-8 w-8 text-[var(--text-subtle)]" aria-hidden="true" />
                    {cameraMessage ? (
                      <p className="max-w-sm text-sm text-[var(--text-muted)]">{cameraMessage}</p>
                    ) : null}
                    <div className="flex flex-wrap justify-center gap-2">
                      <Button
                        onClick={() => void requestCamera()}
                        disabled={cameraState === 'requesting'}
                      >
                        {cameraState === 'requesting' ? 'Starting camera…' : 'Enable camera'}
                      </Button>
                      <Button variant="secondary" onClick={continueWithoutCamera}>
                        Continue without camera
                      </Button>
                    </div>
                  </div>
                ) : null}
              </div>
            </div>
            <ul className="mt-4 space-y-1.5 text-sm text-[var(--text-muted)]">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-[var(--success-text)]" aria-hidden="true" />{' '}
                Stream active — preview shown above
              </li>
              <li className="flex items-center gap-2">
                <Info className="h-4 w-4 text-[var(--text-subtle)]" aria-hidden="true" /> Sit facing
                the camera in a well-lit spot; keep your phone out of view if you don't want it
                detected.
              </li>
            </ul>
            <StepFooter
              onBack={() => goTo(3)}
              onNext={() => {
                if (cameraState === 'granted') goTo(5);
                else goTo(3);
              }}
              nextLabel={
                cameraState === 'granted' ? 'Camera looks good — Continue' : 'Back to permission'
              }
            />
          </section>
        ) : null}

        {step === 5 ? (
          <section aria-labelledby="onb-ready-title">
            <h1
              id="onb-ready-title"
              className="text-2xl font-semibold tracking-[-0.02em] text-[var(--text)] sm:text-3xl"
            >
              Quick readiness check
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[var(--text-muted)]">
              We check that the local camera stream and video preview are working on this device. No
              numerical calibration or diagnosis is performed.
            </p>
            <div className="mt-5 overflow-hidden rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-subtle)]">
              <div className="relative aspect-video w-full" style={{ maxHeight: 320 }}>
                <video
                  ref={videoRef}
                  muted
                  playsInline
                  aria-label="Camera readiness preview"
                  className="h-full w-full scale-x-[-1] object-cover"
                />
                <span className="absolute top-3 right-3">
                  <PrivacyChip active={cameraState === 'granted'} />
                </span>
              </div>
            </div>
            <div className="mt-5 space-y-2">
              {[
                { key: 'stream', label: 'Camera stream active', ok: readiness.stream },
                { key: 'video', label: 'Video preview ready', ok: readiness.video },
                { key: 'worker', label: 'Local processing ready', ok: readiness.worker },
              ].map((item) => (
                <div
                  key={item.key}
                  className="flex items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-sm"
                >
                  <span className="text-[var(--text)]">{item.label}</span>
                  {readiness.checked ? (
                    <span
                      className={
                        item.ok
                          ? 'inline-flex items-center gap-1.5 text-[var(--success-text)]'
                          : 'inline-flex items-center gap-1.5 text-[var(--warning-text)]'
                      }
                    >
                      {item.ok ? (
                        <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <Info className="h-4 w-4" aria-hidden="true" />
                      )}
                      {item.ok ? 'Ready' : 'Not ready'}
                    </span>
                  ) : (
                    <span className="text-xs text-[var(--text-subtle)]">Not checked</span>
                  )}
                </div>
              ))}
            </div>
            {readiness.checked && !(readiness.stream && readiness.video) ? (
              <div className="mt-4">
                <Alert variant="warning" role="status">
                  The camera preview is not ready yet. You can retry, or continue without camera in
                  limited mode.
                </Alert>
              </div>
            ) : null}
            <div className="mt-5 flex flex-wrap gap-3">
              <Button onClick={runReadinessCheck} disabled={cameraState !== 'granted'}>
                Run readiness check
              </Button>
              {readiness.checked && !(readiness.stream && readiness.video) ? (
                <Button variant="secondary" onClick={continueWithoutCamera}>
                  Continue without camera
                </Button>
              ) : null}
            </div>
            <StepFooter
              onBack={() => goTo(4)}
              onNext={() => goTo(6)}
              nextLabel="Continue"
              nextDisabled={!(readiness.checked && readiness.stream && readiness.video)}
            />
          </section>
        ) : null}

        {step === 6 ? (
          <section aria-labelledby="onb-alerts-title">
            <h1
              id="onb-alerts-title"
              className="text-2xl font-semibold tracking-[-0.02em] text-[var(--text)] sm:text-3xl"
            >
              Choose how you want to be nudged
            </h1>
            <p className="mt-2 text-sm text-[var(--text-muted)]">
              Alerts only fire for confirmed events and respect a cooldown. You can change
              everything later in Settings → Alerts.
            </p>
            <div className="mt-6 space-y-5 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
              <Switch
                id="onb-alert-visual"
                label="Visual alerts"
                description="A calm, dismissible card appears in the corner when a confirmed event is detected."
                checked={data.alerts.visual}
                onChange={persistVisualPreference}
              />
              <div className="h-px bg-[var(--border)]" />
              <Switch
                id="onb-alert-sound"
                label="Sound alerts"
                description="Off by default. Turning this on unlocks audio in your browser and plays a short test chime."
                checked={data.alerts.sound}
                onChange={(next) => {
                  if (next) void unlockSound();
                  else setSoundPreference(false);
                }}
              />
              <div className="flex flex-wrap items-center gap-3">
                <Button variant="secondary" onClick={() => void unlockSound()}>
                  <Volume2 className="h-4 w-4" aria-hidden="true" />
                  {data.alerts.unlocked ? 'Play test sound' : 'Enable sound alerts'}
                </Button>
                {soundStatus ? (
                  <span className="text-xs text-[var(--text-muted)]" role="status">
                    {soundStatus}
                  </span>
                ) : null}
              </div>
            </div>
            <div className="mt-4 rounded-2xl border border-[var(--border)] bg-[var(--bg-subtle)] p-4 text-xs leading-relaxed text-[var(--text-muted)]">
              <Bell className="mr-1.5 inline h-3.5 w-3.5" aria-hidden="true" />
              Head-orientation indicators are optional and disabled by default. They never feed the
              score or trigger alerts unless you enable them later in Settings → Alerts → Advanced.
            </div>
            <StepFooter onBack={() => goTo(5)} onNext={() => goTo(7)} nextLabel="Continue" />
          </section>
        ) : null}

        {step === 7 ? (
          <section aria-labelledby="onb-done-title" className="text-center">
            <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[var(--success-soft)] text-[var(--success-text)]">
              <CheckCircle2 className="h-8 w-8" aria-hidden="true" />
            </span>
            <h1
              id="onb-done-title"
              className="mt-5 text-3xl font-semibold tracking-[-0.02em] text-[var(--text)] sm:text-4xl"
            >
              You're ready to focus{user?.fullName || user?.pseudo ? `, ${greetingName(user)}` : ''}
            </h1>
            <p className="mx-auto mt-3 max-w-lg text-sm leading-relaxed text-[var(--text-muted)]">
              Here is a summary of your setup. You can change any of it later in Settings.
            </p>
            <dl className="mx-auto mt-6 grid max-w-xl gap-3 text-left sm:grid-cols-2">
              {[
                [
                  'Focus goal',
                  GOAL_OPTIONS.find((option) => option.value === data.preferences.goal)?.title ??
                    'Study & exams',
                ],
                ['Preferred session', `${data.preferences.sessionLength} minutes`],
                ['Weekly goal', `${data.preferences.weeklyGoal} sessions`],
                [
                  'Camera',
                  data.limitedMode
                    ? 'Limited mode — manual timer only'
                    : 'Enabled — processed on this device',
                ],
                ['Visual alerts', data.alerts.visual ? 'On' : 'Off'],
                ['Sound alerts', data.alerts.sound ? 'On' : 'Off'],
              ].map(([label, value]) => (
                <div
                  key={label}
                  className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3"
                >
                  <dt className="text-[11px] font-semibold tracking-[0.07em] text-[var(--text-subtle)] uppercase">
                    {label}
                  </dt>
                  <dd className="mt-1 text-sm text-[var(--text)]">{value}</dd>
                </div>
              ))}
            </dl>
            <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Button size="lg" onClick={() => finish('/focus')}>
                Start your first focus session <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Button>
              <Button variant="secondary" size="lg" onClick={() => finish('/dashboard')}>
                Go to dashboard
              </Button>
            </div>
            <p className="mt-4 text-xs text-[var(--text-subtle)]">
              You can rerun this setup anytime from Settings.
            </p>
          </section>
        ) : null}
      </main>
    </div>
  );
}

function StepFooter({
  onBack,
  onNext,
  nextLabel = 'Continue',
  nextDisabled = false,
  hideNext = false,
}: {
  onBack(): void;
  onNext?(): void;
  nextLabel?: string;
  nextDisabled?: boolean;
  hideNext?: boolean;
}) {
  return (
    <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] pt-6">
      <Button variant="ghost" onClick={onBack}>
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back
      </Button>
      {!hideNext && onNext ? (
        <Button size="lg" onClick={onNext} disabled={nextDisabled}>
          {nextLabel} <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Button>
      ) : (
        <span />
      )}
    </div>
  );
}
