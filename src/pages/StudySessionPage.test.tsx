import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AppRoutes } from '../app/router';
import { InMemorySettingsStore } from '../application/settings-store';
import { createAppError } from '../domain/errors';
import type { AppSettingsInput } from '../domain/settings';
import type { FrameObservation } from '../domain/vision';
import { copy } from '../i18n';
import { renderWithRouter } from '../test/test-utils';
import { FakeAudioService, FakeCameraService, FakeVisionClient } from '../test/session-fakes';
import { makeObservation, openFace, phoneObservation } from '../test/vision-fixtures';

const page = copy.pages.session;
const START_WALL = 1_700_000_000_000;

interface WorldOptions {
  settings?: AppSettingsInput;
  audio?: FakeAudioService;
  initGate?: Promise<void>;
}

function setupWorld(options: WorldOptions = {}) {
  const clock = { wall: START_WALL, mono: 0 };
  const camera = new FakeCameraService();
  const audio = options.audio ?? new FakeAudioService(true);
  const settingsStore = new InMemorySettingsStore({
    initial: options.settings,
    now: () => clock.wall,
  });
  const clients: FakeVisionClient[] = [];
  const view = renderWithRouter(<AppRoutes />, ['/session'], {
    cameraService: camera,
    audioService: audio,
    settingsStore,
    now: () => clock.wall,
    monotonicNow: () => clock.mono,
    createVisionClient: () => {
      const client = new FakeVisionClient();
      if (options.initGate) client.initGate = options.initGate;
      clients.push(client);
      return client;
    },
  });
  return {
    view,
    clock,
    camera,
    audio,
    settingsStore,
    clients,
    advance(ms: number) {
      clock.wall += ms;
      clock.mono += ms;
    },
  };
}

type World = ReturnType<typeof setupWorld>;

function observationWith(
  world: World,
  sessionId: string,
  overrides: Partial<FrameObservation> = {},
): FrameObservation {
  return makeObservation(world.clock.wall, {
    sessionId,
    face: openFace(),
    phone: phoneObservation(),
    ...overrides,
  });
}

const positivePhone = (score = 0.6) => phoneObservation({ maxScore: score, detected: true });

async function renderPage(options: WorldOptions = {}) {
  const world = setupWorld(options);
  await screen.findByRole('heading', { level: 1, name: page.title });
  const user = userEvent.setup();
  return { ...world, user };
}

async function submitDraft(
  user: ReturnType<typeof userEvent.setup>,
  values: { subject?: string; objective?: string; duration?: string } = {},
) {
  const subject = values.subject ?? 'Mathématiques';
  await user.clear(screen.getByLabelText(page.subjectLabel));
  await user.type(screen.getByLabelText(page.subjectLabel), subject);
  if (values.objective !== undefined) {
    await user.clear(screen.getByLabelText(page.objectiveLabel));
    await user.type(screen.getByLabelText(page.objectiveLabel), values.objective);
  }
  if (values.duration !== undefined) {
    await user.clear(screen.getByLabelText(page.durationLabel));
    await user.type(screen.getByLabelText(page.durationLabel), values.duration);
  }
  await user.click(screen.getByRole('button', { name: page.start }));
}

function sessionIdOf(world: World): string {
  const client = world.clients[0];
  if (!client || client.startCalls.length === 0) throw new Error('session did not start');
  return client.startCalls[0]!.sessionId;
}

function emit(world: World, sessionId: string, overrides: Partial<FrameObservation> = {}) {
  const client = world.clients.at(-1)!;
  act(() => {
    client.emitObservation(observationWith(world, sessionId, overrides));
  });
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('StudySessionPage — idle form, validation and start', () => {
  it('shows the real session form, validated demo scope and blocks invalid drafts before touching the camera', async () => {
    const world = await renderPage();
    expect(screen.getByTestId('session-scope-note')).toHaveTextContent(page.scopeTitle);
    expect(screen.getByTestId('session-scope-note')).toHaveTextContent(page.scopeBody);
    expect(screen.queryByTestId('demo-banner')).not.toBeInTheDocument();
    expect(screen.getByTestId('session-form-card')).toBeInTheDocument();
    expect(screen.getByTestId('session-explainer')).toHaveTextContent(page.explainTitle);
    expect(screen.getByTestId('session-camera-card')).toHaveTextContent(page.previewInactiveTitle);
    expect(screen.queryByTestId('session-active-card')).not.toBeInTheDocument();
    expect(screen.queryByTestId('live-panel')).not.toBeInTheDocument();
    expect(screen.queryByTestId('active-camera-indicator')).not.toBeInTheDocument();

    // Empty subject.
    await world.user.click(screen.getByRole('button', { name: page.start }));
    expect(await screen.findByTestId('session-form-error')).toHaveTextContent(
      page.validationSubject,
    );
    expect(world.camera.startCalls).toEqual([]);
    expect(world.clients).toEqual([]);

    // Invalid planned duration.
    await world.user.type(screen.getByLabelText(page.subjectLabel), 'Histoire');
    await world.user.type(screen.getByLabelText(page.durationLabel), '0');
    await world.user.click(screen.getByRole('button', { name: page.start }));
    expect(await screen.findByTestId('session-form-error')).toHaveTextContent(
      page.validationDuration,
    );
    expect(world.camera.startCalls).toEqual([]);

    // Valid draft -> camera + worker start; active UI + shell indicator appear.
    await world.user.clear(screen.getByLabelText(page.durationLabel));
    await world.user.type(screen.getByLabelText(page.durationLabel), '25');
    await world.user.type(screen.getByLabelText(page.objectiveLabel), 'Réviser le chapitre 4');
    await world.user.click(screen.getByRole('button', { name: page.start }));

    const activeCard = await screen.findByTestId('session-active-card');
    expect(activeCard).toHaveTextContent(page.activeTitle);
    expect(within(activeCard).getByTestId('session-monitoring-badge')).toHaveTextContent(
      page.monitoringActive,
    );
    expect(activeCard).toHaveTextContent('Histoire — Réviser le chapitre 4');
    expect(screen.queryByTestId('session-form-error')).not.toBeInTheDocument();
    expect(world.camera.startCalls).toEqual([null]);
    expect(world.clients).toHaveLength(1);
    expect(world.clients[0]?.initCalls).toBe(1);
    expect(world.clients[0]?.startCalls).toHaveLength(1);
    const preview = screen.getByTestId('session-camera-preview') as HTMLVideoElement;
    expect(preview.srcObject).toBe(world.camera.stream);
    expect(screen.getByTestId('session-camera-badge')).toHaveTextContent(page.monitoringActive);
    const shellIndicator = screen.getByTestId('active-camera-indicator');
    expect(shellIndicator).toHaveTextContent(copy.camera.globalIndicatorActive);
    expect(screen.getByTestId('live-panel')).toBeInTheDocument();
    expect(screen.getByTestId('score-panel')).toHaveTextContent(copy.score.insufficientBadge);
  });

  it('clears the validation error on a valid submit and resets the form after discard', async () => {
    const world = await renderPage();
    world.camera.failStartError = createAppError('CAMERA_PERMISSION_DENIED', 'denied', true);
    await world.user.type(screen.getByLabelText(page.subjectLabel), 'Maths');
    await world.user.type(screen.getByLabelText(page.durationLabel), '1.5');
    await world.user.click(screen.getByRole('button', { name: page.start }));
    expect(await screen.findByTestId('session-form-error')).toHaveTextContent(
      page.validationDuration,
    );

    await world.user.clear(screen.getByLabelText(page.durationLabel));
    await world.user.type(screen.getByLabelText(page.durationLabel), '30');
    await world.user.click(screen.getByRole('button', { name: page.start }));
    const errorCard = await screen.findByTestId('session-error-card');
    expect(errorCard).toHaveTextContent(page.errorTitle);
    expect(screen.getByTestId('session-error')).toHaveTextContent(
      copy.camera.errors.CAMERA_PERMISSION_DENIED,
    );
    expect(screen.getByTestId('session-error')).toHaveTextContent('CAMERA_PERMISSION_DENIED');
    expect(within(errorCard).getByRole('button', { name: page.errorRetry })).toBeInTheDocument();
    expect(screen.queryByTestId('active-camera-indicator')).not.toBeInTheDocument();

    await world.user.click(within(errorCard).getByRole('button', { name: page.errorDiscard }));
    const form = await screen.findByTestId('session-form-card');
    expect(form).toBeInTheDocument();
    expect(screen.getByLabelText(page.subjectLabel)).toHaveValue('');
    expect(screen.queryByTestId('session-error-card')).not.toBeInTheDocument();
    expect(screen.queryByTestId('live-panel')).not.toBeInTheDocument();
  });

  it('unlocks audio on the start-session click so alerts still sound after a reload', async () => {
    const audio = new FakeAudioService(false);
    const world = await renderPage({
      settings: { alerts: { audioEnabledByPreference: true, volume: 0.7 } },
      audio,
    });
    expect(audio.isUnlocked()).toBe(false);

    await submitDraft(world.user, { subject: 'Maths' });
    await screen.findByTestId('session-active-card');
    await waitFor(() => {
      expect(audio.unlockCalls).toBeGreaterThanOrEqual(1);
    });
    expect(audio.isUnlocked()).toBe(true);

    const sessionId = sessionIdOf(world);
    world.advance(250);
    emit(world, sessionId, { phone: positivePhone(0.6) });
    world.advance(250);
    emit(world, sessionId, { phone: positivePhone(0.6) });
    world.advance(250);
    emit(world, sessionId, { phone: positivePhone(0.6) });

    const alert = await screen.findByTestId('visual-alert');
    expect(alert).toHaveTextContent(copy.alerts.sound.played);
    expect(audio.calls).toHaveLength(1);
  });
});

describe('StudySessionPage — active monitoring, alerts, pause/resume and summary', () => {
  it('monitors, raises a dismissible phone alert, pauses/resumes cleanly and completes with a locally persisted summary', async () => {
    const audio = new FakeAudioService(true);
    const world = await renderPage({
      settings: { alerts: { audioEnabledByPreference: true, volume: 0.5 } },
      audio,
    });
    await submitDraft(world.user, {
      subject: 'Mathématiques',
      objective: 'Réviser le chapitre 4',
      duration: '25',
    });
    await screen.findByTestId('session-active-card');
    const sessionId = sessionIdOf(world);
    const client = world.clients[0]!;
    expect(screen.getByTestId('session-remaining')).toHaveTextContent('25:00');

    // Three positive phone frames across 750 ms confirm an event and issue one alert with sound.
    world.advance(250);
    emit(world, sessionId, { phone: positivePhone(0.6) });
    world.advance(250);
    emit(world, sessionId, { phone: positivePhone(0.6) });
    world.advance(250);
    emit(world, sessionId, { phone: positivePhone(0.6) });

    const alert = await screen.findByTestId('visual-alert');
    expect(alert).toHaveTextContent(copy.alerts.titles.phone_detected);
    expect(alert).toHaveTextContent(copy.alerts.messages.phone_detected);
    expect(alert).toHaveTextContent(copy.alerts.sound.played);
    expect(alert).toHaveAttribute('role', 'alert');
    expect(audio.calls).toHaveLength(1);
    expect(audio.calls[0]).toEqual({
      tone: expect.objectContaining({ eventType: 'phone_detected' }),
      volume: 0.5,
    });

    const liveEvents = screen.getByTestId('session-events');
    expect(liveEvents).toHaveTextContent(page.eventTypes.phone_detected);
    expect(liveEvents).toHaveTextContent(page.eventActive);
    expect(screen.getByTestId('score-panel')).toHaveTextContent(copy.score.liveNote);
    expect(screen.getByTestId('score-status-badge')).toHaveTextContent(
      copy.score.insufficientBadge,
    );
    expect(screen.getByTestId('score-event-counts')).toHaveTextContent('Phone 1');

    // Dismiss the visual alert with the accessible button.
    await world.user.click(within(alert).getByRole('button', { name: copy.alerts.closeLabel }));
    await waitFor(() => {
      expect(screen.queryByTestId('visual-alert')).not.toBeInTheDocument();
    });

    // Pause at active t=1000 ms: camera stops, timer freezes, event closes at the boundary.
    world.advance(250);
    await world.user.click(screen.getByTestId('session-pause'));
    const pausedCard = await screen.findByTestId('session-paused-card');
    expect(pausedCard).toHaveTextContent(page.pausedTitle);
    expect(pausedCard).toHaveTextContent(page.pauseReasons.user);
    expect(within(pausedCard).getByTestId('session-elapsed')).toHaveTextContent('00:01');
    expect(world.camera.stopCalls).toBe(1);
    expect(client.pauseCalls).toBe(1);
    expect(client.stopCalls).toBe(0);
    expect(screen.queryByTestId('active-camera-indicator')).not.toBeInTheDocument();
    expect(screen.getByTestId('session-camera-badge')).toHaveTextContent(page.pausedTitle);
    expect(screen.getByTestId('session-camera-card')).toHaveTextContent(page.previewPausedBody);
    expect(screen.getByTestId('session-events')).toHaveTextContent(page.eventEnded);

    // Paused time does not advance the active timer; resume requires an explicit click.
    world.advance(1000);
    await world.user.click(screen.getByTestId('session-resume'));
    await screen.findByTestId('session-active-card');
    expect(world.camera.startCalls).toHaveLength(2);
    expect(client.initCalls).toBe(1);
    expect(client.resumeCalls).toEqual([2]);
    expect((screen.getByTestId('session-camera-preview') as HTMLVideoElement).srcObject).toBe(
      world.camera.stream,
    );

    world.advance(1000);
    emit(world, sessionId);
    expect(screen.getByTestId('session-elapsed')).toHaveTextContent('00:02');

    await world.user.click(screen.getByTestId('session-end'));
    const summary = await screen.findByTestId('session-summary');
    expect(summary).toHaveTextContent(page.completedTitle);
    expect(summary).toHaveTextContent(page.completedDescription);
    expect(screen.getByTestId('session-save-status')).toHaveTextContent(page.savedTitle);
    expect(summary).toHaveTextContent('Mathématiques');
    expect(summary).toHaveTextContent('Réviser le chapitre 4');
    expect(summary).toHaveTextContent('00:02'); // active 2 s
    expect(summary).toHaveTextContent('00:01'); // paused 1 s
    expect(summary).toHaveTextContent('25 min');
    expect(screen.getByTestId('score-panel')).toHaveTextContent(copy.score.finalNote);
    expect(screen.getByTestId('score-status-badge')).toHaveTextContent(
      copy.score.insufficientBadge,
    );
    expect(screen.getByTestId('score-value')).toHaveTextContent('—');
    expect(screen.getByTestId('score-panel')).toHaveTextContent(copy.common.scoreDisclaimer);
    const summaryEvents = screen.getByTestId('summary-events');
    expect(summaryEvents).toHaveTextContent(page.eventTypes.phone_detected);
    expect(summaryEvents).toHaveTextContent(page.eventEnded);
    expect(summaryEvents).toHaveTextContent('0,8 s');
    const summaryAlerts = screen.getByTestId('summary-alerts');
    expect(summaryAlerts).toHaveTextContent(copy.alerts.titles.phone_detected);
    expect(summaryAlerts).toHaveTextContent(
      `${copy.alerts.channels.shown} · Sound: ${copy.alerts.channels.played}`,
    );
    expect(screen.getByTestId('summary-limits')).toHaveTextContent(page.summaryLimits);
    expect(client.stopCalls).toBe(1);
    expect(world.camera.stopCalls).toBe(2);
    expect(screen.queryByTestId('live-panel')).not.toBeInTheDocument();
    expect(screen.queryByTestId('session-active-card')).not.toBeInTheDocument();

    await world.user.click(screen.getByTestId('session-new'));
    expect(await screen.findByTestId('session-form-card')).toBeInTheDocument();
    expect(screen.getByLabelText(page.subjectLabel)).toHaveValue('');
    expect(screen.queryByTestId('session-summary')).not.toBeInTheDocument();
  });

  it('pauses the session when the shell camera stop control is used during active monitoring', async () => {
    const world = await renderPage();
    await submitDraft(world.user);
    await screen.findByTestId('session-active-card');
    const indicator = screen.getByTestId('active-camera-indicator');
    await world.user.click(within(indicator).getByRole('button', { name: copy.camera.globalStop }));
    const pausedCard = await screen.findByTestId('session-paused-card');
    expect(pausedCard).toHaveTextContent(page.pauseReasons.camera_stopped);
    expect(world.camera.stopCalls).toBe(1);
    expect(world.clients[0]?.stopCalls).toBe(0);
    expect(screen.queryByTestId('active-camera-indicator')).not.toBeInTheDocument();
  });

  it('auto-pauses on a hidden tab with the tab_hidden reason and does not auto-resume when visible again', async () => {
    const world = await renderPage();
    await submitDraft(world.user);
    await screen.findByTestId('session-active-card');

    const original = Object.getOwnPropertyDescriptor(Document.prototype, 'visibilityState');
    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      get: () => 'hidden',
    });
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    const pausedCard = await screen.findByTestId('session-paused-card');
    expect(pausedCard).toHaveTextContent(page.pauseReasons.tab_hidden);

    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      get: () => 'visible',
    });
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(screen.getByTestId('session-paused-card')).toBeInTheDocument();
    expect(screen.queryByTestId('session-active-card')).not.toBeInTheDocument();

    // Explicit resume restores active monitoring.
    await world.user.click(screen.getByTestId('session-resume'));
    expect(await screen.findByTestId('session-active-card')).toBeInTheDocument();
    expect(world.camera.startCalls).toHaveLength(2);

    // Restore jsdom's own visibilityState for other tests.
    if (original) Object.defineProperty(Document.prototype, 'visibilityState', original);
    else delete (document as unknown as Record<string, unknown>).visibilityState;
  });

  it('recovers from an error with retry in the same session and shows the error reason accessibly', async () => {
    const world = await renderPage();
    await submitDraft(world.user);
    await screen.findByTestId('session-active-card');
    const firstClient = world.clients[0]!;
    const sessionId = sessionIdOf(world);
    world.advance(600);

    act(() => {
      firstClient.emitError(createAppError('VISION_WORKER_CRASHED', 'worker crashed', true));
    });
    const errorCard = await screen.findByTestId('session-error-card');
    expect(errorCard).toHaveTextContent(page.errorTitle);
    expect(screen.getByTestId('session-error')).toHaveTextContent(
      copy.vision.errors.VISION_WORKER_CRASHED,
    );
    expect(screen.getByTestId('session-error')).toHaveTextContent('VISION_WORKER_CRASHED');
    expect(screen.queryByTestId('active-camera-indicator')).not.toBeInTheDocument();
    expect(screen.getByTestId('session-camera-badge')).toHaveTextContent(page.errorTitle);

    await world.user.click(screen.getByTestId('session-retry'));
    await screen.findByTestId('session-active-card');
    expect(world.clients).toHaveLength(2);
    expect(world.clients[1]?.startCalls[0]).toMatchObject({ sessionId, generation: 2 });
    expect(screen.getByTestId('session-elapsed')).toHaveTextContent('00:00');

    // The error time is excluded: only 600 ms were active before the crash.
    world.advance(400);
    await world.user.click(screen.getByTestId('session-end'));
    const summary = await screen.findByTestId('session-summary');
    expect(summary).toHaveTextContent('00:01'); // 1.0 s total active
  });

  it('cancels an initial start while the worker is loading and returns to the empty form without an error', async () => {
    let releaseInit!: () => void;
    const initGate = new Promise<void>((resolve) => {
      releaseInit = resolve;
    });
    const world = await renderPage({ initGate });
    await submitDraft(world.user, { subject: 'SVT' });
    const startingCard = await screen.findByTestId('session-starting-card');
    expect(startingCard).toHaveTextContent(page.startingTitle);
    expect(world.clients).toHaveLength(1);
    expect(screen.queryByTestId('session-active-card')).not.toBeInTheDocument();

    await world.user.click(within(startingCard).getByRole('button', { name: page.cancelStart }));
    expect(await screen.findByTestId('session-form-card')).toBeInTheDocument();
    expect(screen.queryByTestId('session-error-card')).not.toBeInTheDocument();
    expect(screen.queryByTestId('active-camera-indicator')).not.toBeInTheDocument();

    act(() => {
      releaseInit();
    });
    await waitFor(() => {
      expect(screen.getByTestId('session-form-card')).toBeInTheDocument();
    });
    expect(screen.queryByTestId('session-error-card')).not.toBeInTheDocument();

    // A fresh submit succeeds (the resolved gate is a no-op afterwards).
    await world.user.type(screen.getByLabelText(page.subjectLabel), 'SVT');
    await world.user.click(screen.getByRole('button', { name: page.start }));
    expect(await screen.findByTestId('session-active-card')).toBeInTheDocument();
  });
});

describe('StudySessionPage — live camera analysis overlay', () => {
  const contours = {
    left: [
      { x: 0.6, y: 0.4 },
      { x: 0.62, y: 0.39 },
      { x: 0.64, y: 0.4 },
      { x: 0.62, y: 0.41 },
    ],
    right: [
      { x: 0.36, y: 0.4 },
      { x: 0.38, y: 0.39 },
      { x: 0.4, y: 0.4 },
      { x: 0.38, y: 0.41 },
    ],
  };
  const openWithContours = () => openFace({ eyeContours: contours });
  const closedWithContours = () =>
    openFace({
      eyeBlinkLeft: 0.69,
      eyeBlinkRight: 0.69,
      eyeBlinkAvg: 0.69,
      earAvg: 0.05,
      earA: 0.05,
      earB: 0.05,
      eyeContours: contours,
    });
  const phoneBox = { xMin: 0.3, yMin: 0.2, xMax: 0.6, yMax: 0.8 };
  const phoneWithBox = (detected: boolean) =>
    phoneObservation({
      detected,
      maxScore: detected ? 0.8 : 0.05,
      box: detected ? phoneBox : null,
    });

  it('shows open eyes, turns closed after sustained closure, and shows/clears the phone status', async () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    vi.spyOn(window, 'matchMedia').mockImplementation(
      (query: string) =>
        ({
          matches: true,
          media: query,
          onchange: null,
          addListener: () => {},
          removeListener: () => {},
          addEventListener: () => {},
          removeEventListener: () => {},
          dispatchEvent: () => false,
        }) as unknown as MediaQueryList,
    );
    const world = await renderPage();
    await submitDraft(world.user, { subject: 'Maths' });
    await screen.findByTestId('session-active-card');
    const sessionId = sessionIdOf(world);

    // Selfie-mirrored preview + overlay canvas live in the camera card.
    expect(screen.getByTestId('session-camera-preview')).toHaveClass('[transform:scaleX(-1)]');
    expect(screen.getByTestId('session-camera-overlay')).toHaveClass('[transform:scaleX(-1)]');

    world.advance(250);
    emit(world, sessionId, { face: openWithContours() });
    const status = await screen.findByTestId('camera-overlay-status');
    expect(status).toHaveTextContent('Eyes open');
    expect(status).not.toHaveTextContent('Phone');

    // Sustained closure (4 closed frames at 4 Hz) turns the shared eye state red/closed.
    for (let index = 0; index < 4; index += 1) {
      world.advance(250);
      emit(world, sessionId, { face: closedWithContours() });
    }
    await waitFor(() => {
      expect(screen.getByTestId('camera-overlay-status')).toHaveTextContent('Eyes closed');
    });

    // Phone box appears after two consecutive detections and disappears after two misses.
    for (let index = 0; index < 2; index += 1) {
      world.advance(250);
      emit(world, sessionId, { face: closedWithContours(), phone: phoneWithBox(true) });
    }
    await waitFor(() => {
      expect(screen.getByTestId('camera-overlay-status')).toHaveTextContent('Phone');
    });
    for (let index = 0; index < 2; index += 1) {
      world.advance(250);
      emit(world, sessionId, { face: closedWithContours(), phone: phoneWithBox(false) });
    }
    await waitFor(() => {
      expect(screen.getByTestId('camera-overlay-status')).not.toHaveTextContent('Phone');
    });
  });
});

describe('StudySessionPage — summary Focus Score and limits', () => {
  it('shows an explainable available score in the completed summary with components and disclaimer', async () => {
    const world = await renderPage({
      settings: {
        focusScore: {
          minScorableActiveMs: 5000,
          minFaceObservedMs: 1000,
          minFaceCoverageRatio: 0.2,
        },
      },
    });
    await submitDraft(world.user, { subject: 'SVT', duration: '10' });
    await screen.findByTestId('session-active-card');
    const sessionId = sessionIdOf(world);

    // 5 s of active time, with 4 s of face-observed credit (first sample after start gives 0).
    for (let index = 0; index < 5; index += 1) {
      world.advance(1000);
      emit(world, sessionId);
    }
    expect(screen.getByTestId('score-status-badge')).toHaveTextContent(copy.score.availableBadge);
    expect(screen.getByTestId('score-value')).toHaveTextContent('100');
    expect(screen.getByTestId('score-active-time')).toHaveTextContent('00:05');
    expect(screen.getByTestId('score-face-observed')).toHaveTextContent('00:04');
    expect(screen.getByTestId('score-coverage')).toHaveTextContent('80,0 %');
    expect(screen.getByTestId('score-weights')).toHaveTextContent('Phone 60% · Eyes 40%');
    expect(screen.getByTestId('score-estimated-focus')).toHaveTextContent('00:05');
    expect(screen.getByTestId('score-panel')).toHaveTextContent(copy.common.scoreDisclaimer);

    await world.user.click(screen.getByTestId('session-end'));
    const summary = await screen.findByTestId('session-summary');
    expect(summary).toHaveTextContent(page.summaryEventsEmpty);
    expect(summary).toHaveTextContent(page.summaryAlertsEmpty);
    expect(screen.getByTestId('score-status-badge')).toHaveTextContent(copy.score.availableBadge);
    expect(screen.getByTestId('score-value')).toHaveTextContent('100');
    expect(screen.getByTestId('score-panel')).toHaveTextContent(copy.score.finalNote);
    expect(screen.getByTestId('score-panel')).toHaveTextContent('Formula focus-score-v1');
    expect(screen.getByTestId('score-total-penalty')).toHaveTextContent('0,00');
  });
});
