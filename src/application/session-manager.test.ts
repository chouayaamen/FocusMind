import { afterEach, describe, expect, it } from 'vitest';
import { AlertManager } from './alert-manager';
import { InMemorySettingsStore } from './settings-store';
import { SessionManager } from './session-manager';
import { createAppError } from '../domain/errors';
import type { AppSettingsInput } from '../domain/settings';
import type { FrameObservation } from '../domain/vision';
import {
  FakeAudioService,
  FakeCameraService,
  FakeVisionClient,
  fakeSamplingVideo,
} from '../test/session-fakes';
import { makeObservation, openFace, phoneObservation } from '../test/vision-fixtures';

const START_WALL = 1_700_000_000_000;
const activeManagers: SessionManager[] = [];

function flushAsync(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

interface WorldOptions {
  settings?: AppSettingsInput;
  audioUnlocked?: boolean;
}

function createWorld(options: WorldOptions = {}) {
  let wall = START_WALL;
  let mono = 0;
  let idSeq = 0;
  let alertSeq = 0;
  const settingsStore = new InMemorySettingsStore({
    initial: options.settings,
    now: () => wall,
  });
  const camera = new FakeCameraService();
  const audio = new FakeAudioService(options.audioUnlocked ?? true);
  const alertManager = new AlertManager({
    audio,
    now: () => wall,
    idFactory: () => `alert-${++alertSeq}`,
  });
  const clients: FakeVisionClient[] = [];
  const manager = new SessionManager({
    camera,
    alertManager,
    getSettings: () => settingsStore.getSettings(),
    createVisionClient: () => {
      const client = new FakeVisionClient();
      clients.push(client);
      return client;
    },
    now: () => wall,
    monotonicNow: () => mono,
    idFactory: () => `session-or-event-${++idSeq}`,
  });
  const video = fakeSamplingVideo();
  manager.setSamplingVideo(video);
  activeManagers.push(manager);
  return {
    manager,
    camera,
    audio,
    alertManager,
    settingsStore,
    clients,
    video,
    advance(ms: number) {
      wall += ms;
      mono += ms;
    },
    getWall: () => wall,
    getMono: () => mono,
  };
}

type World = ReturnType<typeof createWorld>;

function observation(
  world: World,
  sessionId: string,
  overrides: Partial<FrameObservation> = {},
): FrameObservation {
  return makeObservation(world.getWall(), {
    sessionId,
    face: openFace(),
    phone: phoneObservation(),
    ...overrides,
  });
}

const positivePhone = (score = 0.6) => phoneObservation({ maxScore: score, detected: true });

function sessionIdOf(world: World): string {
  const id = world.manager.getSnapshot().sessionId;
  if (!id) throw new Error('session not started');
  return id;
}

afterEach(() => {
  for (const manager of activeManagers.splice(0)) manager.dispose();
});

describe('SessionManager — start, config snapshot and validation', () => {
  it('snapshots settings at start, starts camera/worker once and enters active with monitoring', async () => {
    const world = createWorld();
    world.settingsStore.updateSettings({
      camera: { preferredDeviceId: 'cam-9' },
      vision: { prolongedClosureMs: 2000, analysisIntervalMs: 500 },
      alerts: { audioEnabledByPreference: false },
    });
    world.manager.setDraft({
      subject: '  Maths  ',
      objective: ' Chapitre 1 ',
      plannedDurationMin: 25,
    });
    expect(world.manager.getSnapshot().draft).toEqual({
      subject: 'Maths',
      objective: 'Chapitre 1',
      plannedDurationMin: 25,
    });
    const snapshots: ReturnType<SessionManager['getSnapshot']>[] = [];
    const unsubscribe = world.manager.subscribe((snapshot) => snapshots.push(snapshot));

    await world.manager.start();

    expect(snapshots.map((snapshot) => snapshot.state)).toEqual(['starting', 'active']);
    const starting = snapshots[0]!;
    expect(starting.monitoring).toBe(false);
    expect(starting.sessionId).toBe('session-or-event-1');
    expect(starting.draft).toEqual({
      subject: 'Maths',
      objective: 'Chapitre 1',
      plannedDurationMin: 25,
    });

    const snapshot = world.manager.getSnapshot();
    expect(snapshot.state).toBe('active');
    expect(snapshot.monitoring).toBe(true);
    expect(snapshot.startedAt).toBe(START_WALL);
    expect(snapshot.error).toBeNull();
    expect(snapshot.pausedReason).toBeNull();
    expect(snapshot.activeMs).toBe(0);
    expect(snapshot.configSnapshot).toMatchObject({
      configVersion: 'config-v1',
      appVersion: '2.0.0',
      preferredCameraDeviceId: 'cam-9',
      sampleMaxDimension: 640,
      temporal: { prolongedClosureMs: 2000, analysisIntervalMs: 500 },
      sampler: { analysisIntervalMs: 500, sampleMaxDimension: 640 },
      alerts: { audioEnabledByPreference: false },
    });
    expect(snapshot.metrics).not.toBeNull();
    expect(snapshot.metrics?.score.status).toBe('insufficient_data');
    expect(snapshot.metrics?.score.score).toBeNull();
    expect(snapshot.events).toEqual([]);
    expect(snapshot.alerts).toEqual([]);
    expect(snapshot.lastSummary).toBeNull();

    expect(world.camera.startCalls).toEqual(['cam-9']);
    expect(world.camera.attachCalls).toHaveLength(1);
    expect(world.camera.attachCalls[0]?.video).toBe(world.video);
    expect(world.video.srcObject).toBe(world.camera.stream);
    expect(world.clients).toHaveLength(1);
    const client = world.clients[0]!;
    expect(client.initCalls).toBe(1);
    expect(client.initConfigs[0]).toMatchObject({
      phoneScoreThreshold: 0.2,
      faceConfidence: { detection: 0.5, presence: 0.5, tracking: 0.5 },
    });
    expect(client.startCalls).toHaveLength(1);
    expect(client.startCalls[0]).toMatchObject({
      sessionId: 'session-or-event-1',
      generation: 1,
      video: world.video,
      sampler: snapshot.configSnapshot?.sampler,
    });

    // Settings changed mid-session do not mutate the immutable session snapshot.
    world.settingsStore.updateSettings({ vision: { prolongedClosureMs: 4000 } });
    expect(world.manager.getSnapshot().configSnapshot?.temporal.prolongedClosureMs).toBe(2000);
    unsubscribe();
  });

  it('rejects invalid drafts and invalid/concurrent transitions without side effects', async () => {
    const world = createWorld();
    await expect(world.manager.start({ subject: '   ' })).rejects.toMatchObject({
      code: 'SESSION_INVALID_DRAFT',
    });
    expect(world.manager.getSnapshot().state).toBe('idle');
    expect(world.camera.startCalls).toEqual([]);
    expect(world.clients).toEqual([]);
    await expect(world.manager.pause()).rejects.toMatchObject({
      code: 'SESSION_INVALID_TRANSITION',
    });
    await expect(world.manager.resume()).rejects.toMatchObject({
      code: 'SESSION_INVALID_TRANSITION',
    });
    await expect(world.manager.stop()).rejects.toMatchObject({
      code: 'SESSION_INVALID_TRANSITION',
    });
    await expect(world.manager.retryFromError()).rejects.toMatchObject({
      code: 'SESSION_INVALID_TRANSITION',
    });

    await world.manager.start({ subject: 'Histoire' });
    await expect(world.manager.start({ subject: 'Maths' })).rejects.toMatchObject({
      code: 'SESSION_ALREADY_ACTIVE',
    });
    await expect(world.manager.resume()).rejects.toMatchObject({
      code: 'SESSION_INVALID_TRANSITION',
    });
    await expect(world.manager.retryFromError()).rejects.toMatchObject({
      code: 'SESSION_INVALID_TRANSITION',
    });
    expect(() => world.manager.setDraft({ subject: 'Maths' })).toThrowError(
      expect.objectContaining({ code: 'SESSION_INVALID_TRANSITION' }),
    );
    expect(world.manager.getSnapshot().state).toBe('active');
    expect(world.clients).toHaveLength(1);
  });

  it('rejects starting when no video element is attached and enters an explicit error state', async () => {
    const world = createWorld();
    world.manager.setSamplingVideo(null);
    await world.manager.start({ subject: 'Maths' });
    const snapshot = world.manager.getSnapshot();
    expect(snapshot.state).toBe('error');
    expect(snapshot.error).toMatchObject({ code: 'SESSION_VIDEO_UNAVAILABLE' });
    expect(snapshot.monitoring).toBe(false);
    expect(world.camera.startCalls).toEqual([]);
    expect(world.clients).toEqual([]);
  });
});

describe('SessionManager — pause, resume, alerts and completion', () => {
  it('closes events on pause, keeps the worker resident, resumes with a new generation and completes with final timings', async () => {
    const world = createWorld();
    await world.manager.start({ subject: 'Maths' });
    const sessionId = sessionIdOf(world);
    const startedAt = world.getWall();
    const client = world.clients[0]!;

    // Three positive phone frames confirm one event at active t=750 ms.
    world.advance(250);
    client.emitObservation(observation(world, sessionId, { phone: positivePhone(0.6) }));
    world.advance(250);
    client.emitObservation(observation(world, sessionId, { phone: positivePhone(0.6) }));
    world.advance(250);
    client.emitObservation(observation(world, sessionId, { phone: positivePhone(0.6) }));
    await flushAsync();

    let snapshot = world.manager.getSnapshot();
    expect(snapshot.events).toHaveLength(1);
    expect(snapshot.events[0]).toMatchObject({
      type: 'phone_detected',
      certainty: 'confirmed',
      lifecycle: 'active',
      startedAt: startedAt + 250,
      confirmedAt: startedAt + 750,
      endedAt: null,
    });
    expect(snapshot.alerts).toHaveLength(1);
    expect(snapshot.alerts[0]).toMatchObject({
      eventId: snapshot.events[0]?.id,
      eventType: 'phone_detected',
      triggeredAt: startedAt + 750,
      channels: { visual: 'shown', sound: 'not_configured' },
    });
    expect(world.alertManager.getState().activeVisualAlerts).toHaveLength(1);
    expect(snapshot.metrics?.eventCounts.phone_detected).toBe(1);

    // Pause at active t=1000 ms: camera stops, sampler pauses, worker stays resident.
    world.advance(250);
    const pausedAt = world.getWall();
    await world.manager.pause('user');
    snapshot = world.manager.getSnapshot();
    expect(snapshot.state).toBe('paused');
    expect(snapshot.monitoring).toBe(false);
    expect(snapshot.pausedReason).toBe('user');
    expect(snapshot.activeMs).toBe(1000);
    expect(snapshot.events[0]).toMatchObject({
      lifecycle: 'ended',
      endedAt: pausedAt,
      durationMs: 750,
    });
    expect(snapshot.metrics?.phoneDetectedMs).toBe(750);
    expect(snapshot.metrics?.eventCounts.phone_detected).toBe(1);
    expect(world.camera.stopCalls).toBe(1);
    expect(world.video.srcObject).toBeNull();
    expect(client.pauseCalls).toBe(1);
    expect(client.stopCalls).toBe(0);
    expect(world.alertManager.getState().activeVisualAlerts).toEqual([]);

    // Paused wall/monotonic time does not inflate active time; resume needs explicit call.
    world.advance(500);
    expect(world.manager.getElapsedActiveMs()).toBe(1000);
    await world.manager.resume();
    snapshot = world.manager.getSnapshot();
    expect(snapshot.state).toBe('active');
    expect(snapshot.monitoring).toBe(true);
    expect(snapshot.pausedReason).toBeNull();
    expect(snapshot.activeMs).toBe(1000);
    expect(snapshot.pausedMs).toBe(500);
    expect(world.camera.startCalls).toEqual([null, null]);
    expect(world.camera.attachCalls).toHaveLength(2);
    expect(world.video.srcObject).toBe(world.camera.stream);
    expect(client.initCalls).toBe(1);
    expect(client.resumeCalls).toEqual([2]);
    expect(client.startCalls).toHaveLength(1);
    expect(world.clients).toHaveLength(1);

    // Active time continues from the previous segment.
    world.advance(1000);
    expect(world.manager.getElapsedActiveMs()).toBe(2000);
    client.emitObservation(observation(world, sessionId));
    expect(world.manager.getSnapshot().activeMs).toBe(2000);

    await world.manager.stop();
    snapshot = world.manager.getSnapshot();
    expect(snapshot.state).toBe('completed');
    expect(snapshot.monitoring).toBe(false);
    expect(snapshot.activeMs).toBe(2000);
    expect(snapshot.pausedMs).toBe(500);
    expect(snapshot.lastSummary).not.toBeNull();
    expect(snapshot.lastSummary).toMatchObject({
      sessionId,
      endReason: 'user',
      startedAt,
      activeMs: 2000,
      pausedMs: 500,
    });
    expect(snapshot.lastSummary?.endedAt).toBe(world.getWall());
    expect(snapshot.lastSummary?.events).toHaveLength(1);
    expect(snapshot.lastSummary?.events[0]).toMatchObject({ lifecycle: 'ended' });
    expect(snapshot.lastSummary?.alerts).toHaveLength(1);
    expect(snapshot.lastSummary?.metrics).toMatchObject({
      activeMs: 2000,
      pausedMs: 500,
      phoneDetectedMs: 750,
      alertCount: 1,
    });
    expect(snapshot.lastSummary?.metrics.score.status).toBe('insufficient_data');
    expect(world.camera.stopCalls).toBe(2);
    expect(client.stopCalls).toBe(1);
    expect(world.alertManager.getState().sessionId).toBeNull();

    // Completed -> idle clears the in-memory summary/draft for the next session.
    world.manager.returnToIdle();
    expect(world.manager.getSnapshot()).toMatchObject({
      state: 'idle',
      sessionId: null,
      draft: null,
      events: [],
      alerts: [],
      metrics: null,
      lastSummary: null,
    });
    await world.manager.start({ subject: 'Physique' });
    expect(world.manager.getSnapshot().state).toBe('active');
    expect(world.manager.getSnapshot().sessionId).not.toBe(sessionId);
  });

  it('computes an available Focus Score in the completed in-memory summary (>= threshold, good face coverage)', async () => {
    const world = createWorld({
      settings: {
        focusScore: {
          minScorableActiveMs: 5000,
          minFaceObservedMs: 1000,
          minFaceCoverageRatio: 0.2,
        },
      },
    });
    await world.manager.start({ subject: 'SVT' });
    const sessionId = sessionIdOf(world);
    const client = world.clients[0]!;
    // First observation credits no face time; the next four credit 1000 ms each.
    for (let index = 0; index < 5; index += 1) {
      world.advance(1000);
      client.emitObservation(observation(world, sessionId));
    }
    const live = world.manager.getSnapshot();
    expect(live.activeMs).toBe(5000);
    expect(live.metrics?.score).toMatchObject({
      status: 'available',
      score: 100,
      estimatedFocusMs: 5000,
      faceCoverageRatio: 0.8,
    });
    expect(live.metrics?.faceObservedMs).toBe(4000);
    expect(live.events).toEqual([]);
    expect(live.alerts).toEqual([]);

    await world.manager.stop();
    const summary = world.manager.getSnapshot().lastSummary!;
    expect(summary.activeMs).toBe(5000);
    expect(summary.metrics.faceObservedMs).toBe(4000);
    expect(summary.metrics.score).toMatchObject({
      status: 'available',
      score: 100,
      estimatedFocusMs: 5000,
      formulaVersion: 'focus-score-v1',
    });
    expect(summary.metrics.score.coverage.faceComponentAvailable).toBe(true);
    expect(summary.metrics.score.faceCoverageRatio).toBe(0.8);
    expect(summary.metrics.score.penalty.totalPoints).toBe(0);
    expect(summary.metrics.score.computedAt).toBe(world.getWall());
    expect(summary.metrics.framesCaptured).toBe(5);
    expect(summary.metrics.alertCount).toBe(0);
  });

  it('produces a partial Focus Score when face observation is unavailable and a phone event is issued with a visual alert', async () => {
    const world = createWorld({
      settings: {
        focusScore: {
          minScorableActiveMs: 5000,
          minFaceObservedMs: 1000,
          minFaceCoverageRatio: 0.2,
        },
      },
    });
    await world.manager.start({ subject: 'Maths' });
    const sessionId = sessionIdOf(world);
    const client = world.clients[0]!;
    const startWall = world.getWall();

    // No face in any observation -> faceObservedMs stays 0 -> partial score later.
    world.advance(1000);
    client.emitObservation(
      observation(world, sessionId, { face: null, phone: positivePhone(0.6) }),
    );
    world.advance(1000);
    client.emitObservation(
      observation(world, sessionId, { face: null, phone: positivePhone(0.6) }),
    );
    world.advance(1000);
    client.emitObservation(
      observation(world, sessionId, { face: null, phone: positivePhone(0.6) }),
    );
    await flushAsync();
    expect(world.manager.getSnapshot().alerts).toHaveLength(1);

    world.advance(2000);
    await world.manager.stop();
    const summary = world.manager.getSnapshot().lastSummary!;
    expect(summary.activeMs).toBe(5000);
    expect(summary.metrics.faceObservedMs).toBe(0);
    expect(summary.metrics.phoneDetectedMs).toBe(4000);
    expect(summary.metrics.score).toMatchObject({
      status: 'partial',
      score: 20,
      formulaVersion: 'focus-score-v1',
      effectiveWeights: { phone: 100, eyes: 0 },
      phoneExposure: 0.8,
      eyeClosureExposure: null,
      estimatedFocusMs: 1000,
      penalty: { phonePoints: 80, eyePoints: 0, totalPoints: 80 },
      coverage: {
        faceComponentAvailable: false,
        faceComponentReasons: ['face_observed_below_min_ms', 'face_coverage_below_min_ratio'],
      },
    });
    expect(summary.metrics.eventCounts.phone_detected).toBe(1);
    expect(summary.events[0]).toMatchObject({
      type: 'phone_detected',
      lifecycle: 'ended',
      startedAt: startWall + 1000,
      endedAt: startWall + 5000,
      durationMs: 4000,
    });
    expect(summary.alerts[0]).toMatchObject({
      eventId: summary.events[0]?.id,
      channels: { visual: 'shown', sound: 'not_configured' },
    });
  });

  it('auto-pauses on hidden tab with tab_hidden reason and never auto-resumes', async () => {
    const world = createWorld();
    await world.manager.start({ subject: 'Anglais' });
    world.advance(1000);
    world.manager.handleVisibilityChange(true);
    await flushAsync();
    let snapshot = world.manager.getSnapshot();
    expect(snapshot.state).toBe('paused');
    expect(snapshot.pausedReason).toBe('tab_hidden');
    expect(snapshot.monitoring).toBe(false);
    expect(world.camera.stopCalls).toBe(1);
    expect(world.video.srcObject).toBeNull();

    world.manager.handleVisibilityChange(false);
    await flushAsync();
    snapshot = world.manager.getSnapshot();
    expect(snapshot.state).toBe('paused');
    expect(snapshot.pausedReason).toBe('tab_hidden');

    await world.manager.resume();
    snapshot = world.manager.getSnapshot();
    expect(snapshot.state).toBe('active');
    expect(snapshot.pausedReason).toBeNull();
    expect(world.camera.startCalls).toHaveLength(2);
  });

  it('immediate stop-camera control pauses an active session with camera_stopped and is a no-op when already paused', async () => {
    const world = createWorld();
    await world.manager.start({ subject: 'Anglais' });
    world.advance(500);
    await world.manager.stopCameraImmediately();
    let snapshot = world.manager.getSnapshot();
    expect(snapshot.state).toBe('paused');
    expect(snapshot.pausedReason).toBe('camera_stopped');
    expect(snapshot.monitoring).toBe(false);
    expect(snapshot.activeMs).toBe(500);
    expect(world.camera.stopCalls).toBe(1);
    expect(world.video.srcObject).toBeNull();

    await world.manager.stopCameraImmediately();
    expect(world.manager.getSnapshot().state).toBe('paused');
    expect(world.camera.stopCalls).toBe(1);

    // Stopping from paused completes with the user end reason.
    await world.manager.stop();
    snapshot = world.manager.getSnapshot();
    expect(snapshot.state).toBe('completed');
    expect(snapshot.lastSummary).toMatchObject({ activeMs: 500, endReason: 'user' });
    expect(snapshot.events).toEqual([]);
  });

  it('supports sound alerts after explicit preference + unlock with a new AlertRecord channel status', async () => {
    const world = createWorld({
      settings: {
        alerts: { audioEnabledByPreference: true, volume: 0.4 },
        focusScore: { minScorableActiveMs: 5000 },
      },
    });
    await world.audio.unlock();
    await world.manager.start({ subject: 'Maths' });
    const sessionId = sessionIdOf(world);
    const client = world.clients[0]!;
    world.advance(250);
    client.emitObservation(observation(world, sessionId, { phone: positivePhone(0.7) }));
    world.advance(250);
    client.emitObservation(observation(world, sessionId, { phone: positivePhone(0.7) }));
    world.advance(250);
    client.emitObservation(observation(world, sessionId, { phone: positivePhone(0.7) }));
    await flushAsync();
    const alerts = world.manager.getSnapshot().alerts;
    expect(alerts).toHaveLength(1);
    expect(alerts[0]?.channels).toEqual({ visual: 'shown', sound: 'played' });
    expect(world.audio.calls).toHaveLength(1);
    expect(world.audio.calls[0]).toEqual({
      tone: expect.objectContaining({ eventType: 'phone_detected' }),
      volume: 0.4,
    });
  });
});

describe('SessionManager — errors, retries and cancellation', () => {
  it('enters error when camera start fails, releases resources, and retries in the same session', async () => {
    const world = createWorld();
    world.camera.failStartError = createAppError(
      'CAMERA_PERMISSION_DENIED',
      'Permission denied',
      true,
    );
    const states: string[] = [];
    world.manager.subscribe((snapshot) => states.push(snapshot.state));
    await world.manager.start({ subject: 'Maths' });
    let snapshot = world.manager.getSnapshot();
    expect(states).toEqual(['starting', 'error']);
    expect(snapshot.state).toBe('error');
    expect(snapshot.error).toMatchObject({ code: 'CAMERA_PERMISSION_DENIED', recoverable: true });
    expect(snapshot.monitoring).toBe(false);
    expect(snapshot.startedAt).toBeNull();
    expect(snapshot.activeMs).toBe(0);
    const sessionId = snapshot.sessionId!;
    expect(sessionId).toBeTruthy();
    expect(world.camera.startCalls).toEqual([null]);
    expect(world.clients).toHaveLength(1);
    expect(world.clients[0]?.initCalls).toBe(0);
    expect(world.clients[0]?.stopCalls).toBe(1);
    expect(world.alertManager.getState().sessionId).toBe(sessionId);

    // Error → idle is not allowed implicitly; retryFromError restarts in the same session.
    world.camera.failStartError = null;
    await world.manager.retryFromError();
    snapshot = world.manager.getSnapshot();
    expect(snapshot.state).toBe('active');
    expect(snapshot.monitoring).toBe(true);
    expect(snapshot.error).toBeNull();
    expect(snapshot.sessionId).toBe(sessionId);
    expect(snapshot.startedAt).toBe(world.getWall());
    expect(snapshot.activeMs).toBe(0);
    expect(world.camera.startCalls).toEqual([null, null]);
    expect(world.clients).toHaveLength(2);
    expect(world.clients[1]?.initCalls).toBe(1);
    expect(world.clients[1]?.startCalls[0]).toMatchObject({ sessionId, generation: 1 });
    expect(world.video.srcObject).toBe(world.camera.stream);
  });

  it('enters error when worker initialization fails and discards cleanly to idle', async () => {
    const world = createWorld();
    const startPromise = world.manager.start({ subject: 'Maths' });
    world.clients[0]!.failInit = createAppError('VISION_MODEL_LOAD_FAILED', 'missing model', true);
    await startPromise;
    let snapshot = world.manager.getSnapshot();
    expect(snapshot.state).toBe('error');
    expect(snapshot.error).toMatchObject({ code: 'VISION_MODEL_LOAD_FAILED' });
    expect(snapshot.metrics).not.toBeNull();
    expect(world.camera.stopCalls).toBe(1);
    expect(world.video.srcObject).toBeNull();
    expect(world.clients[0]?.stopCalls).toBe(1);

    await world.manager.discardError();
    snapshot = world.manager.getSnapshot();
    expect(snapshot).toMatchObject({
      state: 'idle',
      sessionId: null,
      draft: null,
      configSnapshot: null,
      error: null,
      events: [],
      alerts: [],
      metrics: null,
      lastSummary: null,
    });
    expect(world.alertManager.getState().sessionId).toBeNull();

    // A fresh start after discard gets a new session id.
    await world.manager.start({ subject: 'Philosophie' });
    expect(world.manager.getSnapshot().state).toBe('active');
    expect(world.manager.getSnapshot().sessionId).toBe('session-or-event-2');
  });

  it('handles a runtime worker crash, excludes error time from activeMs, preserves accumulated state on retry', async () => {
    const world = createWorld();
    await world.manager.start({ subject: 'Maths' });
    const sessionId = sessionIdOf(world);
    const startedAt = world.getWall();
    const firstClient = world.clients[0]!;
    world.advance(1000);

    firstClient.emitError(createAppError('VISION_WORKER_CRASHED', 'worker crashed', true));
    let snapshot = world.manager.getSnapshot();
    expect(snapshot.state).toBe('error');
    expect(snapshot.error).toMatchObject({ code: 'VISION_WORKER_CRASHED' });
    expect(snapshot.monitoring).toBe(false);
    expect(snapshot.activeMs).toBe(1000);
    expect(snapshot.startedAt).toBe(startedAt);
    expect(world.camera.stopCalls).toBe(1);
    expect(world.video.srcObject).toBeNull();
    expect(firstClient.stopCalls).toBe(1);

    // Error time (5 s) is excluded from active time.
    world.advance(5000);
    expect(world.manager.getSnapshot().activeMs).toBe(1000);
    expect(world.manager.getSnapshot().sessionId).toBe(sessionId);

    await world.manager.retryFromError();
    snapshot = world.manager.getSnapshot();
    expect(snapshot.state).toBe('active');
    expect(snapshot.error).toBeNull();
    expect(snapshot.sessionId).toBe(sessionId);
    expect(snapshot.startedAt).toBe(startedAt);
    expect(snapshot.activeMs).toBe(1000);
    expect(world.clients).toHaveLength(2);
    expect(world.clients[1]?.startCalls[0]).toMatchObject({ sessionId, generation: 2 });
    expect(world.camera.startCalls).toHaveLength(2);

    world.advance(500);
    await world.manager.stop();
    snapshot = world.manager.getSnapshot();
    expect(snapshot.state).toBe('completed');
    expect(snapshot.lastSummary).toMatchObject({
      sessionId,
      startedAt,
      activeMs: 1500,
      pausedMs: 0,
      endReason: 'user',
    });
  });

  it('moves to error when the camera fails asynchronously during active monitoring; discard returns to idle', async () => {
    const world = createWorld();
    await world.manager.start({ subject: 'Maths' });
    const client = world.clients[0]!;
    world.advance(700);
    world.camera.emitCameraError(createAppError('CAMERA_TRACK_ENDED', 'track ended', true));
    const snapshot = world.manager.getSnapshot();
    expect(snapshot.state).toBe('error');
    expect(snapshot.error).toMatchObject({ code: 'CAMERA_TRACK_ENDED' });
    expect(snapshot.monitoring).toBe(false);
    expect(snapshot.activeMs).toBe(700);
    expect(client.stopCalls).toBe(1);
    await world.manager.discardError();
    expect(world.manager.getSnapshot().state).toBe('idle');
  });

  it('moves to error when resume fails and can retry the same session', async () => {
    const world = createWorld();
    await world.manager.start({ subject: 'Maths' });
    const sessionId = sessionIdOf(world);
    world.advance(1000);
    await world.manager.pause('user');
    world.advance(300);
    const firstClient = world.clients[0]!;
    firstClient.failResume = createAppError('VISION_WORKER_CRASHED', 'resume failed', true);
    await world.manager.resume();
    let snapshot = world.manager.getSnapshot();
    expect(snapshot.state).toBe('error');
    expect(snapshot.error).toMatchObject({ code: 'VISION_WORKER_CRASHED' });
    expect(snapshot.activeMs).toBe(1000);
    expect(snapshot.pausedMs).toBe(300);
    expect(firstClient.stopCalls).toBe(1);
    expect(world.camera.stopCalls).toBeGreaterThanOrEqual(2);

    await world.manager.retryFromError();
    snapshot = world.manager.getSnapshot();
    expect(snapshot.state).toBe('active');
    expect(snapshot.sessionId).toBe(sessionId);
    expect(snapshot.activeMs).toBe(1000);
    expect(world.clients).toHaveLength(2);

    world.advance(500);
    await world.manager.stop();
    expect(world.manager.getSnapshot().lastSummary).toMatchObject({
      sessionId,
      activeMs: 1500,
      pausedMs: 300,
    });
  });

  it('cancels an initial start while the worker is still initializing, returning to idle without error', async () => {
    const world = createWorld();
    let releaseInit!: () => void;
    const gate = new Promise<void>((resolve) => {
      releaseInit = resolve;
    });
    const states: string[] = [];
    world.manager.subscribe((snapshot) => states.push(snapshot.state));
    const startPromise = world.manager.start({ subject: 'Maths' });
    world.clients[0]!.initGate = gate;
    // Let camera.start resolve and worker.init reach the pending gate.
    await flushAsync();
    expect(world.manager.getSnapshot().state).toBe('starting');
    expect(world.manager.getSnapshot().monitoring).toBe(false);
    expect(world.clients[0]?.initCalls).toBe(1);

    await world.manager.cancelStart();
    let snapshot = world.manager.getSnapshot();
    expect(snapshot.state).toBe('idle');
    expect(snapshot.sessionId).toBeNull();
    expect(snapshot.error).toBeNull();
    expect(world.clients[0]?.stopCalls).toBeGreaterThanOrEqual(1);
    expect(world.camera.stopCalls).toBeGreaterThanOrEqual(1);
    expect(world.alertManager.getState().sessionId).toBeNull();

    // The pending init resolves late and unwinds silently.
    releaseInit();
    await startPromise;
    snapshot = world.manager.getSnapshot();
    expect(snapshot.state).toBe('idle');
    expect(snapshot.error).toBeNull();
    expect(snapshot.sessionId).toBeNull();
    expect(states).toContain('idle');
    expect(states).not.toContain('error');

    // A new session can start normally afterwards.
    await world.manager.start({ subject: 'SVT' });
    expect(world.manager.getSnapshot().state).toBe('active');
    expect(world.clients).toHaveLength(2);
  });
});
