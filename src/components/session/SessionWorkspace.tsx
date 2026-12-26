import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import {
  Camera,
  CameraOff,
  Info,
  Loader2,
  Pause,
  Play,
  RefreshCw,
  ShieldCheck,
  Square,
} from 'lucide-react';
import { toAppError } from '../../domain/errors';
import type { SessionMetrics } from '../../domain/session-metrics';
import type { CompletedSessionSummary, SessionSnapshot } from '../../application/session-manager';
import type { SessionManager } from '../../application/session-manager';
import type { CameraStatus } from '../../domain/camera';
import { copy } from '../../i18n';
import { sessionErrorMessage, storageErrorMessage } from '../../i18n/errors';
import { formatClock, formatClockDuration, formatTemplate } from '../../lib/format';
import { useCamera } from '../../app/providers/camera-context';
import {
  useAudioService,
  useSessionManager,
  useSessionSnapshot,
} from '../../app/providers/session-context';
import { Alert } from '../ui/alert';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import { buttonClasses } from '../ui/button-variants';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '../ui/card';
import { ScorePanel } from './ScorePanel';
import { SessionAlertsList } from './SessionAlertsList';
import { SessionEventsList } from './SessionEventsList';
import { CameraOverlay } from './CameraOverlay';

const page = copy.pages.session;

function runAction(action: Promise<void>): void {
  void action.catch(() => undefined);
}

/** Local persistence status for the current session (saved checkpoint / pending / storage error). */
function PersistenceStatusNote({ snapshot }: { snapshot: SessionSnapshot }) {
  if (snapshot.storageError) {
    return (
      <div data-testid="session-persistence-status" data-state="error">
        <Alert variant="error" role="status">
          {formatTemplate(page.persistenceError, {
            detail: storageErrorMessage(snapshot.storageError),
          })}
        </Alert>
      </div>
    );
  }
  if (snapshot.persisted && snapshot.lastCheckpointAt !== null) {
    return (
      <p
        className="text-xs text-emerald-800"
        data-testid="session-persistence-status"
        data-state="saved"
        role="status"
      >
        {formatTemplate(page.persistenceSaved, {
          time: formatClock(snapshot.lastCheckpointAt),
        })}
      </p>
    );
  }
  return (
    <p
      className="text-xs text-slate-500"
      data-testid="session-persistence-status"
      data-state="pending"
      role="status"
    >
      {page.persistencePending}
    </p>
  );
}

/** Projects monotonic active time locally at 250 ms while the session is active. */
function useLiveElapsed(manager: SessionManager, snapshot: SessionSnapshot): number {
  const [tick, setTick] = useState<{ sessionId: string | null; value: number }>({
    sessionId: null,
    value: 0,
  });
  const { state, sessionId } = snapshot;

  useEffect(() => {
    if (state !== 'active') return;
    const id = window.setInterval(() => {
      setTick({ sessionId, value: manager.getElapsedActiveMs() });
    }, 250);
    return () => window.clearInterval(id);
  }, [manager, state, sessionId]);

  if (state !== 'active') return snapshot.activeMs;
  if (tick.sessionId === sessionId) return Math.max(snapshot.activeMs, tick.value);
  return snapshot.activeMs;
}

// ---------------------------------------------------------------------------
// Idle draft form
// ---------------------------------------------------------------------------

function SessionFormCard() {
  const manager = useSessionManager();
  const audioService = useAudioService();
  const [subject, setSubject] = useState('');
  const [objective, setObjective] = useState('');
  const [duration, setDuration] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmedSubject = subject.trim();
    if (trimmedSubject.length < 1 || trimmedSubject.length > 60) {
      setFormError(page.validationSubject);
      return;
    }
    const trimmedObjective = objective.trim();
    if (trimmedObjective.length > 200) {
      setFormError(page.validationObjective);
      return;
    }
    let plannedDurationMin: number | null = null;
    if (duration.trim() !== '') {
      const value = Number(duration);
      if (!Number.isInteger(value) || value < 1 || value > 600) {
        setFormError(page.validationDuration);
        return;
      }
      plannedDurationMin = value;
    }
    setFormError(null);
    // Unlock Web Audio directly inside this explicit click so alert sounds still work
    // after a page reload (the unlock state is per page load, not persisted).
    void audioService.unlock().catch(() => false);
    void manager
      .start({ subject: trimmedSubject, objective: trimmedObjective, plannedDurationMin })
      .catch((caught: unknown) => {
        setFormError(sessionErrorMessage(toAppError(caught, 'SESSION_INVALID_DRAFT')));
      });
  };

  return (
    <Card data-testid="session-form-card" aria-labelledby="session-form-title">
      <CardHeader>
        <CardTitle id="session-form-title">{page.formTitle}</CardTitle>
        <CardDescription>{page.formDescription}</CardDescription>
      </CardHeader>
      <form onSubmit={handleSubmit} noValidate>
        <CardContent className="space-y-4">
          {formError ? (
            <Alert variant="error" role="alert" data-testid="session-form-error">
              {formError}
            </Alert>
          ) : null}
          <div className="space-y-1.5">
            <label htmlFor="session-subject" className="block text-sm font-medium text-slate-800">
              {page.subjectLabel}
            </label>
            <input
              id="session-subject"
              type="text"
              required
              maxLength={60}
              value={subject}
              onChange={(event) => setSubject(event.target.value)}
              placeholder={page.subjectPlaceholder}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm placeholder:text-slate-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="session-objective" className="block text-sm font-medium text-slate-800">
              {page.objectiveLabel}
            </label>
            <input
              id="session-objective"
              type="text"
              maxLength={200}
              value={objective}
              onChange={(event) => setObjective(event.target.value)}
              placeholder={page.objectivePlaceholder}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm placeholder:text-slate-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="session-duration" className="block text-sm font-medium text-slate-800">
              {page.durationLabel}
            </label>
            <input
              id="session-duration"
              type="number"
              min={1}
              max={600}
              step={1}
              value={duration}
              onChange={(event) => setDuration(event.target.value)}
              placeholder={page.durationPlaceholder}
              className="w-full max-w-xs rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm placeholder:text-slate-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
            />
          </div>
          <p className="text-xs text-slate-500">{page.startingBody}</p>
        </CardContent>
        <CardFooter>
          <Button type="submit" size="lg">
            <Play className="h-4 w-4" aria-hidden="true" />
            {page.start}
          </Button>
        </CardFooter>
      </form>
    </Card>
  );
}

// ---------------------------------------------------------------------------
// State panels (starting / active / paused / stopping / error)
// ---------------------------------------------------------------------------

function StartingCard({ snapshot }: { snapshot: SessionSnapshot }) {
  const manager = useSessionManager();
  const resuming = snapshot.startedAt !== null;
  return (
    <Card data-testid="session-starting-card" aria-labelledby="session-starting-title">
      <CardHeader>
        <div className="flex items-start justify-between gap-2">
          <CardTitle id="session-starting-title">
            {resuming ? page.resumingTitle : page.startingTitle}
          </CardTitle>
          <Badge variant="info" role="status">
            <Loader2 className="h-3 w-3 motion-safe:animate-spin" aria-hidden="true" />
            {page.startingButton}
          </Badge>
        </div>
        <CardDescription>{resuming ? page.resumingBody : page.startingBody}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {snapshot.draft ? (
          <p className="text-sm font-medium text-slate-800">{snapshot.draft.subject}</p>
        ) : null}
        <PersistenceStatusNote snapshot={snapshot} />
      </CardContent>
      {!resuming ? (
        <CardFooter>
          <Button variant="secondary" onClick={() => runAction(manager.cancelStart())}>
            {page.cancelStart}
          </Button>
        </CardFooter>
      ) : null}
    </Card>
  );
}

function ActiveSessionCard({ snapshot }: { snapshot: SessionSnapshot }) {
  const manager = useSessionManager();
  const elapsedMs = useLiveElapsed(manager, snapshot);
  const plannedMs =
    snapshot.draft?.plannedDurationMin != null ? snapshot.draft.plannedDurationMin * 60_000 : null;
  const remainingMs = plannedMs !== null ? plannedMs - elapsedMs : null;

  return (
    <Card data-testid="session-active-card" aria-labelledby="session-active-title">
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <CardTitle id="session-active-title">{page.activeTitle}</CardTitle>
          <Badge variant="success" role="status" data-testid="session-monitoring-badge">
            <span
              className="h-1.5 w-1.5 rounded-full bg-emerald-600 motion-safe:animate-pulse"
              aria-hidden="true"
            />
            {page.monitoringActive}
          </Badge>
        </div>
        <CardDescription>
          <span className="font-medium text-slate-800">{snapshot.draft?.subject}</span>
          {snapshot.draft?.objective ? ` — ${snapshot.draft.objective}` : ''}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl bg-slate-50 px-4 py-3 ring-1 ring-slate-200">
            <p className="text-xs font-medium text-slate-500">{page.elapsedLabel}</p>
            <p
              className="mt-0.5 font-mono text-2xl font-semibold text-slate-950"
              data-testid="session-elapsed"
            >
              {formatClockDuration(elapsedMs)}
            </p>
          </div>
          {plannedMs !== null && remainingMs !== null ? (
            <div className="rounded-xl bg-slate-50 px-4 py-3 ring-1 ring-slate-200">
              <p className="text-xs font-medium text-slate-500">
                {remainingMs > 0 ? page.remainingLabel : page.overtimeLabel}
              </p>
              <p
                className="mt-0.5 font-mono text-2xl font-semibold text-slate-950"
                data-testid="session-remaining"
              >
                {remainingMs > 0
                  ? formatClockDuration(remainingMs)
                  : `+${formatClockDuration(-remainingMs)}`}
              </p>
            </div>
          ) : null}
        </div>
        <p className="flex items-start gap-2 text-xs text-slate-600">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-500" aria-hidden="true" />
          <span>{page.framingTip}</span>
        </p>
        <PersistenceStatusNote snapshot={snapshot} />
      </CardContent>
      <CardFooter className="flex-wrap">
        <Button onClick={() => runAction(manager.pause('user'))} data-testid="session-pause">
          <Pause className="h-4 w-4" aria-hidden="true" />
          {page.pause}
        </Button>
        <Button
          variant="secondary"
          onClick={() => runAction(manager.stopCameraImmediately())}
          data-testid="session-stop-camera"
        >
          <CameraOff className="h-4 w-4" aria-hidden="true" />
          {page.stopCamera}
        </Button>
        <Button
          variant="danger"
          onClick={() => runAction(manager.stop())}
          data-testid="session-end"
        >
          <Square className="h-4 w-4" aria-hidden="true" />
          {page.end}
        </Button>
      </CardFooter>
    </Card>
  );
}

function PausedCard({ snapshot }: { snapshot: SessionSnapshot }) {
  const manager = useSessionManager();
  const audioService = useAudioService();
  const reason = snapshot.pausedReason ?? 'user';
  return (
    <Card data-testid="session-paused-card" aria-labelledby="session-paused-title">
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <CardTitle id="session-paused-title">{page.pausedTitle}</CardTitle>
          <Badge variant="info" role="status">
            {page.monitoringInactive}
          </Badge>
        </div>
        <CardDescription>{page.pauseReasons[reason]}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="rounded-xl bg-slate-50 px-4 py-3 ring-1 ring-slate-200">
          <p className="text-xs font-medium text-slate-500">{page.elapsedLabel}</p>
          <p
            className="mt-0.5 font-mono text-2xl font-semibold text-slate-950"
            data-testid="session-elapsed"
          >
            {formatClockDuration(snapshot.activeMs)}
          </p>
        </div>
        <p className="text-sm text-slate-700">{page.pausedHint}</p>
        <PersistenceStatusNote snapshot={snapshot} />
      </CardContent>
      <CardFooter className="flex-wrap">
        <Button
          onClick={() => {
            void audioService.unlock().catch(() => false);
            runAction(manager.resume());
          }}
          data-testid="session-resume"
        >
          <Play className="h-4 w-4" aria-hidden="true" />
          {page.resume}
        </Button>
        <Button
          variant="danger"
          onClick={() => runAction(manager.stop())}
          data-testid="session-end"
        >
          <Square className="h-4 w-4" aria-hidden="true" />
          {page.end}
        </Button>
      </CardFooter>
    </Card>
  );
}

function StoppingCard() {
  return (
    <Card data-testid="session-stopping-card" aria-labelledby="session-stopping-title">
      <CardHeader>
        <CardTitle id="session-stopping-title">{page.endingTitle}</CardTitle>
        <CardDescription>{page.endingBody}</CardDescription>
      </CardHeader>
      <CardContent>
        <p className="flex items-center gap-2 text-sm text-slate-700" role="status">
          <Loader2 className="h-4 w-4 motion-safe:animate-spin" aria-hidden="true" />
          {page.endingTitle}
        </p>
      </CardContent>
    </Card>
  );
}

function ErrorCard({ snapshot }: { snapshot: SessionSnapshot }) {
  const manager = useSessionManager();
  return (
    <Card data-testid="session-error-card" aria-labelledby="session-error-title">
      <CardHeader>
        <CardTitle id="session-error-title">{page.errorTitle}</CardTitle>
        <CardDescription>
          {snapshot.draft ? snapshot.draft.subject : page.errorTitle}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <Alert variant="error" role="alert" data-testid="session-error">
          <p>
            {snapshot.error
              ? sessionErrorMessage(snapshot.error)
              : copy.sessionErrors.UNEXPECTED_ERROR}
          </p>
          {snapshot.error ? (
            <p className="mt-1 font-mono text-[11px] opacity-80">{snapshot.error.code}</p>
          ) : null}
          <p className="mt-1 text-xs">{page.errorHint}</p>
        </Alert>
        <PersistenceStatusNote snapshot={snapshot} />
      </CardContent>
      <CardFooter className="flex-wrap">
        <Button onClick={() => runAction(manager.retryFromError())} data-testid="session-retry">
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          {page.errorRetry}
        </Button>
        <Button
          variant="secondary"
          onClick={() => runAction(manager.discardError())}
          data-testid="session-discard"
        >
          {page.errorDiscard}
        </Button>
      </CardFooter>
    </Card>
  );
}

function StatusColumn({ snapshot }: { snapshot: SessionSnapshot }) {
  switch (snapshot.state) {
    case 'idle':
      return <SessionFormCard />;
    case 'starting':
      return <StartingCard snapshot={snapshot} />;
    case 'active':
      return <ActiveSessionCard snapshot={snapshot} />;
    case 'paused':
      return <PausedCard snapshot={snapshot} />;
    case 'stopping':
      return <StoppingCard />;
    case 'error':
      return <ErrorCard snapshot={snapshot} />;
    default:
      return null;
  }
}

// ---------------------------------------------------------------------------
// Camera preview card
// ---------------------------------------------------------------------------

function previewBadge(
  sessionState: SessionSnapshot['state'],
  cameraStatus: CameraStatus,
): { label: string; variant: 'success' | 'info' | 'warning' | 'default' } {
  if (sessionState === 'active' && cameraStatus.phase === 'active') {
    return { label: page.monitoringActive, variant: 'success' };
  }
  if (sessionState === 'starting') {
    return { label: page.startingButton, variant: 'info' };
  }
  if (sessionState === 'paused') {
    return { label: page.pausedTitle, variant: 'info' };
  }
  if (sessionState === 'error') {
    return { label: page.errorTitle, variant: 'warning' };
  }
  return { label: copy.camera.inactiveLabel, variant: 'default' };
}

function CameraPreviewPlaceholder({ snapshot }: { snapshot: SessionSnapshot }) {
  if (snapshot.state === 'starting') {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-2 bg-slate-100 px-6 text-center">
        <Loader2 className="h-8 w-8 text-blue-700 motion-safe:animate-spin" aria-hidden="true" />
        <p className="text-sm font-semibold text-slate-800">
          {snapshot.startedAt !== null ? page.resumingTitle : page.startingTitle}
        </p>
        <p className="max-w-sm text-xs text-slate-600">
          {snapshot.startedAt !== null ? page.resumingBody : page.startingBody}
        </p>
      </div>
    );
  }
  if (snapshot.state === 'paused') {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-2 bg-slate-100 px-6 text-center">
        <CameraOff className="h-8 w-8 text-slate-400" aria-hidden="true" />
        <p className="text-sm font-semibold text-slate-700">{page.pausedTitle}</p>
        <p className="max-w-sm text-xs text-slate-600">{page.previewPausedBody}</p>
      </div>
    );
  }
  if (snapshot.state === 'stopping') {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-2 bg-slate-100 px-6 text-center">
        <Loader2 className="h-8 w-8 text-slate-500 motion-safe:animate-spin" aria-hidden="true" />
        <p className="text-sm font-semibold text-slate-700">{page.endingTitle}</p>
        <p className="max-w-sm text-xs text-slate-600">{page.endingBody}</p>
      </div>
    );
  }
  return (
    <div className="flex h-full flex-col items-center justify-center gap-2 bg-slate-100 px-6 text-center">
      <CameraOff className="h-8 w-8 text-slate-400" aria-hidden="true" />
      <p className="text-sm font-semibold text-slate-700">{page.previewInactiveTitle}</p>
      <p className="max-w-sm text-xs text-slate-600">
        {snapshot.state === 'error' ? page.errorHint : page.previewInactiveBody}
      </p>
    </div>
  );
}

function SessionCameraCard({ snapshot }: { snapshot: SessionSnapshot }) {
  const { status: cameraStatus, attachPreview } = useCamera();
  const previewRef = useRef<HTMLVideoElement | null>(null);
  const cameraLive = cameraStatus.phase === 'active';

  useEffect(() => {
    const video = previewRef.current;
    if (!video) return;
    if (cameraStatus.phase === 'active') {
      void attachPreview(video, cameraStatus.stream).catch(() => undefined);
    } else {
      video.srcObject = null;
    }
  }, [cameraStatus, attachPreview]);

  const badge = previewBadge(snapshot.state, cameraStatus);

  return (
    <Card data-testid="session-camera-card" aria-labelledby="session-camera-title">
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <CardTitle id="session-camera-title">{page.cameraTitle}</CardTitle>
          <Badge variant={badge.variant} role="status" data-testid="session-camera-badge">
            <Camera className="h-3 w-3" aria-hidden="true" />
            {badge.label}
          </Badge>
        </div>
        <CardDescription>{page.framingTip}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="relative aspect-video w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-950">
          <video
            ref={previewRef}
            data-testid="session-camera-preview"
            className={cameraLive ? 'h-full w-full object-cover [transform:scaleX(-1)]' : 'hidden'}
            autoPlay
            playsInline
            muted
            aria-label={page.previewLabel}
          />
          {cameraLive ? (
            <>
              <CameraOverlay overlay={snapshot.cameraOverlay} videoRef={previewRef} />
              {snapshot.cameraOverlay &&
              (snapshot.cameraOverlay.eyeContours || snapshot.cameraOverlay.phoneBox) ? (
                <div
                  data-testid="camera-overlay-status"
                  className="pointer-events-none absolute bottom-2 left-2 flex flex-wrap items-center gap-2 rounded-full bg-slate-950/70 px-3 py-1 text-[11px] font-medium text-white backdrop-blur-sm"
                >
                  {snapshot.cameraOverlay.eyeContours ? (
                    <span className="inline-flex items-center gap-1.5">
                      <span
                        className={`h-2 w-2 rounded-full ${
                          snapshot.cameraOverlay.eyesClosed ? 'bg-red-500' : 'bg-emerald-500'
                        }`}
                        aria-hidden="true"
                      />
                      {snapshot.cameraOverlay.eyesClosed ? 'Eyes closed' : 'Eyes open'}
                    </span>
                  ) : null}
                  {snapshot.cameraOverlay.phoneBox ? (
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2 w-2 rounded-sm bg-red-500" aria-hidden="true" />
                      Phone
                    </span>
                  ) : null}
                </div>
              ) : null}
            </>
          ) : (
            <div className="absolute inset-0">
              <CameraPreviewPlaceholder snapshot={snapshot} />
            </div>
          )}
        </div>
        <ul className="space-y-2 text-sm text-slate-700">
          {copy.camera.privacyPoints.map((point) => (
            <li key={point} className="flex items-start gap-2">
              <ShieldCheck
                className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700"
                aria-hidden="true"
              />
              <span>{point}</span>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}

// ---------------------------------------------------------------------------
// Live panel
// ---------------------------------------------------------------------------

function CounterTile({
  label,
  value,
  testId,
}: {
  label: string;
  value: ReactNode;
  testId: string;
}) {
  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2">
      <dt className="text-xs text-slate-500">{label}</dt>
      <dd className="mt-0.5 font-mono text-sm text-slate-900" data-testid={testId}>
        {value}
      </dd>
    </div>
  );
}

function LivePanel({ snapshot, metrics }: { snapshot: SessionSnapshot; metrics: SessionMetrics }) {
  const config = snapshot.configSnapshot;
  if (!config) return null;
  return (
    <section aria-labelledby="live-panel-title" className="space-y-4" data-testid="live-panel">
      <div>
        <h2 id="live-panel-title" className="text-base font-semibold text-slate-950">
          {page.livePanelTitle}
        </h2>
        <p className="text-sm text-slate-600">{page.livePanelDescription}</p>
      </div>
      <ScorePanel
        score={metrics.score}
        config={config.focusScore}
        eventCounts={metrics.eventCounts}
        alertCount={metrics.alertCount}
        live
      />
      <Card>
        <CardContent className="space-y-5 pt-5">
          <SessionEventsList events={snapshot.events} />
          <section aria-label={page.counters.title} className="space-y-2">
            <h3 className="text-sm font-semibold text-slate-900">{page.counters.title}</h3>
            <dl className="grid gap-2 text-sm sm:grid-cols-3 lg:grid-cols-5">
              <CounterTile
                label={page.counters.frames}
                value={metrics.framesCaptured}
                testId="counter-frames"
              />
              <CounterTile
                label={page.counters.skipped}
                value={metrics.framesSkippedBackpressure}
                testId="counter-skipped"
              />
              <CounterTile
                label={page.counters.stale}
                value={metrics.staleObservations}
                testId="counter-stale"
              />
              <CounterTile
                label={page.counters.workerErrors}
                value={metrics.workerErrors}
                testId="counter-worker-errors"
              />
              <CounterTile
                label={page.counters.alerts}
                value={metrics.alertCount}
                testId="counter-alerts"
              />
            </dl>
          </section>
        </CardContent>
      </Card>
    </section>
  );
}

// ---------------------------------------------------------------------------
// Completed summary
// ---------------------------------------------------------------------------

function SessionSummaryView({
  summary,
  onNewSession,
}: {
  summary: CompletedSessionSummary;
  onNewSession: () => void;
}) {
  return (
    <div className="space-y-5" data-testid="session-summary">
      <Card aria-labelledby="session-summary-title">
        <CardHeader>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1.5">
              <CardTitle id="session-summary-title">{page.completedTitle}</CardTitle>
              <CardDescription>{page.completedDescription}</CardDescription>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link
                to={`/history?session=${encodeURIComponent(summary.sessionId)}`}
                className={buttonClasses('secondary', 'md')}
                data-testid="session-open-history"
              >
                {page.viewInHistory}
              </Link>
              <Button variant="secondary" onClick={onNewSession} data-testid="session-new">
                <Play className="h-4 w-4" aria-hidden="true" />
                {page.newSession}
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <p className="text-lg font-semibold text-slate-950">{summary.draft.subject}</p>
            {summary.draft.objective ? (
              <p className="text-sm text-slate-600">{summary.draft.objective}</p>
            ) : null}
          </div>
          <dl className="grid gap-2 text-sm sm:grid-cols-3">
            <div className="rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2">
              <dt className="text-xs text-slate-500">{page.summaryActiveTime}</dt>
              <dd className="mt-0.5 font-mono text-base font-semibold text-slate-900">
                {formatClockDuration(summary.activeMs)}
              </dd>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2">
              <dt className="text-xs text-slate-500">{page.summaryPausedTime}</dt>
              <dd className="mt-0.5 font-mono text-base font-semibold text-slate-900">
                {formatClockDuration(summary.pausedMs)}
              </dd>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2">
              <dt className="text-xs text-slate-500">{page.plannedDurationLabel}</dt>
              <dd className="mt-0.5 text-base font-semibold text-slate-900">
                {summary.draft.plannedDurationMin !== null
                  ? `${summary.draft.plannedDurationMin} ${copy.common.minutes}`
                  : page.notSet}
              </dd>
            </div>
          </dl>
          {summary.persisted ? (
            <Alert
              variant="success"
              title={page.savedTitle}
              role="status"
              data-testid="session-save-status"
            >
              {page.savedBody}
            </Alert>
          ) : (
            <Alert
              variant="error"
              role="alert"
              title={page.saveFailedTitle}
              data-testid="session-save-status"
            >
              {formatTemplate(page.saveFailedBody, {
                detail: summary.storageError
                  ? storageErrorMessage(summary.storageError)
                  : copy.storage.degraded,
              })}
            </Alert>
          )}
        </CardContent>
      </Card>

      <ScorePanel
        score={summary.metrics.score}
        config={summary.configSnapshot.focusScore}
        eventCounts={summary.metrics.eventCounts}
        alertCount={summary.metrics.alertCount}
      />

      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardContent className="space-y-2 pt-5">
            <SessionEventsList
              events={summary.events}
              emptyText={page.summaryEventsEmpty}
              testId="summary-events"
            />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>{page.summaryAlertsTitle}</CardTitle>
            <CardDescription>{page.summaryAlertsDescription}</CardDescription>
          </CardHeader>
          <CardContent>
            <SessionAlertsList alerts={summary.alerts} />
          </CardContent>
        </Card>
      </div>

      <Alert variant="warning" title={page.summaryLimitsTitle} data-testid="summary-limits">
        <p>{page.summaryLimits}</p>
      </Alert>
    </div>
  );
}

function IdleInfoCard() {
  return (
    <Card aria-labelledby="session-explain-title" data-testid="session-explainer">
      <CardHeader>
        <CardTitle id="session-explain-title">{page.explainTitle}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2 text-sm text-slate-700">
        <p>{page.explainBody}</p>
        <p className="text-xs text-slate-500">{page.explainLimit}</p>
      </CardContent>
    </Card>
  );
}

/**
 * Phase 6 session workspace: draft → starting → active ↔ paused → stopping → completed,
 * or error → retry / discard. Session runtime events/alerts/metrics are real; nothing is
 * persisted yet (Phase 7 adds history/persistence). Study timing uses a monotonic clock.
 */
export function SessionWorkspace() {
  const manager = useSessionManager();
  const snapshot = useSessionSnapshot();
  const completed = snapshot.state === 'completed' && snapshot.lastSummary !== null;

  if (completed && snapshot.lastSummary) {
    return (
      <SessionSummaryView
        summary={snapshot.lastSummary}
        onNewSession={() => manager.returnToIdle()}
      />
    );
  }

  return (
    <div className="space-y-5">
      <div className="grid gap-5 lg:grid-cols-2 lg:items-start">
        <StatusColumn snapshot={snapshot} />
        <SessionCameraCard snapshot={snapshot} />
      </div>
      {snapshot.state === 'idle' ? <IdleInfoCard /> : null}
      {snapshot.state !== 'idle' && snapshot.metrics && snapshot.configSnapshot ? (
        <LivePanel snapshot={snapshot} metrics={snapshot.metrics} />
      ) : null}
    </div>
  );
}
