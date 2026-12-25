import { afterEach, describe, expect, it, vi } from 'vitest';
import { IDBFactory } from 'fake-indexeddb';
import { IndexedDbPersistenceRepository } from '../adapters/indexeddb-repository';
import { AlertManager } from './alert-manager';
import { SessionManager, type SessionManagerOptions } from './session-manager';
import { BrowserSessionLock, type SessionLock } from './session-lock';
import { InMemorySettingsStore } from './settings-store';
import { createAppError } from '../domain/errors';
import type { AppSettingsInput } from '../domain/settings';
import type { FrameObservation } from '../domain/vision';
import {
  FakeAudioService,
  FakeCameraService,
  FakeVisionClient,
  fakeSamplingVideo,
} from '../test/session-fakes';
import {
  makeAlertRecord,
  makeConfigSnapshot,
  makeEventRecord,
  makeSessionRecord,
} from '../test/persistence-fixtures';
import { makeObservation, openFace, phoneObservation } from '../test/vision-fixtures';

const START_WALL = new Date(2026, 11, 25, 10, 0, 0).getTime();

const managers: SessionManager[] = [];
const repos: IndexedDbPersistenceRepository[] = [];

function memoryStorage() {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => {
      data.set(key, value);
    },
    removeItem: (key: string) => {
      data.delete(key);
    },
  };
}

async function waitUntil(check: () => boolean | Promise<boolean>, timeoutMs = 2000): Promise<void> {
  const started = Date.now();
  for (;;) {
    if (await check()) return;
    if (Date.now() - started > timeoutMs) throw new Error('waitUntil timed out');
    await new Promise((resolve) => setTimeout(resolve, 5));
  }
}

interface WorldOptions {
  settings?: AppSettingsInput;
  checkpointIntervalMs?: number;
  lock?: SessionLock;
  repository?: IndexedDbPersistenceRepository;
  onSessionFinalized?: SessionManagerOptions['onSessionFinalized'];
  configureClient?: (client: FakeVisionClient) => void;
}

async function createWorld(options: WorldOptions = {}) {
  let wall = START_WALL;
  let mono = 0;
  let seq = 0;
  let alertSeq = 0;
  const repository =
    options.repository ??
    new IndexedDbPersistenceRepository({
      indexedDB: new IDBFactory(),
      now: () => wall,
    });
  if (!options.repository) repos.push(repository);
  await repository.open();
  const settingsStore = new InMemorySettingsStore({
    initial: options.settings,
    now: () => wall,
  });
  const camera = new FakeCameraService();
  const audio = new FakeAudioService(true);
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
      options.configureClient?.(client);
      clients.push(client);
      return client;
    },
    now: () => wall,
    monotonicNow: () => mono,
    idFactory: () => `session-or-event-${++seq}`,
    repository,
    lock: options.lock,
    checkpointIntervalMs: options.checkpointIntervalMs,
    onSessionFinalized: options.onSessionFinalized,
  });
  manager.setSamplingVideo(fakeSamplingVideo());
  managers.push(manager);
  return {
    manager,
    repository,
    settingsStore,
    camera,
    clients,
    advance(ms: number) {
      wall += ms;
      mono += ms;
    },
    getWall: () => wall,
  };
}

type World = Awaited<ReturnType<typeof createWorld>>;

const positivePhone = (score = 0.6) => phoneObservation({ maxScore: score, detected: true });

function observationWith(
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

function emitPhoneBurst(world: World, sessionId: string, score = 0.6): void {
  const client = world.clients.at(-1)!;
  for (let index = 0; index < 3; index += 1) {
    world.advance(250);
    client.emitObservation(observationWith(world, sessionId, { phone: positivePhone(score) }));
  }
}

afterEach(async () => {
  for (const manager of managers.splice(0)) manager.dispose();
  for (const repo of repos.splice(0)) await repo.close().catch(() => undefined);
});

describe('SessionManager persistence — checkpoints, events, alerts and completion', () => {
  it('persists starting/active/paused/completed states with events and alerts, visible from a new repository instance', async () => {
    const factory = new IDBFactory();
    const repository = new IndexedDbPersistenceRepository({
      indexedDB: factory,
      now: () => START_WALL,
    });
    repos.push(repository);
    const finalized: string[] = [];
    const world = await createWorld({
      repository,
      onSessionFinalized: (session) => {
        finalized.push(session.id);
      },
    });
    await world.manager.start({
      subject: 'Mathématiques',
      objective: 'Réviser',
      plannedDurationMin: 25,
    });
    const sessionId = world.manager.getSnapshot().sessionId!;
    expect(world.manager.getSnapshot()).toMatchObject({ state: 'active', persisted: true });
    expect(await repository.getSession(sessionId)).toMatchObject({
      id: sessionId,
      state: 'active',
      subjectKey: 'mathématiques',
      startedAt: START_WALL,
      appVersion: '1.0.0',
      source: 'user',
    });

    emitPhoneBurst(world, sessionId);
    await waitUntil(async () => {
      const record = await repository.getSession(sessionId);
      return (
        world.manager.getSnapshot().alerts.length === 1 &&
        record?.metrics.eventCounts.phone_detected === 1 &&
        record.metrics.alertCount === 1 &&
        world.manager.getSnapshot().persisted
      );
    });
    const storedEvents = await repository.listEventsBySession(sessionId);
    expect(storedEvents).toHaveLength(1);
    expect(storedEvents[0]).toMatchObject({
      type: 'phone_detected',
      certainty: 'confirmed',
      lifecycle: 'active',
    });
    const storedAlerts = await repository.listAlertsBySession(sessionId);
    expect(storedAlerts).toHaveLength(1);
    expect(storedAlerts[0]).toMatchObject({
      eventId: storedEvents[0]?.id,
      eventType: 'phone_detected',
      channels: { visual: 'shown', sound: 'not_configured' },
    });

    world.advance(250);
    await world.manager.pause('user');
    let record = await repository.getSession(sessionId);
    expect(record).toMatchObject({
      state: 'paused',
      activeMs: 1000,
      metrics: { alertCount: 1, phoneDetectedMs: 750 },
    });
    expect(record?.endedAt).toBeNull();
    expect(world.manager.getSnapshot()).toMatchObject({ state: 'paused', persisted: true });
    const pausedEvents = await repository.listEventsBySession(sessionId);
    expect(pausedEvents[0]).toMatchObject({ lifecycle: 'ended', durationMs: 750 });

    world.advance(500);
    await world.manager.resume();
    expect(world.manager.getSnapshot()).toMatchObject({ state: 'active', persisted: true });
    expect((await repository.getSession(sessionId))?.state).toBe('active');

    world.advance(1000);
    await world.manager.stop();
    const summary = world.manager.getSnapshot().lastSummary!;
    expect(summary.persisted).toBe(true);
    expect(summary.storageError).toBeNull();
    record = await repository.getSession(sessionId);
    expect(record).toMatchObject({
      state: 'completed',
      endReason: 'user',
      endedAt: START_WALL + 2500,
      activeMs: 2000,
      pausedMs: 500,
      metrics: {
        activeMs: 2000,
        pausedMs: 500,
        phoneDetectedMs: 750,
        alertCount: 1,
        eventCounts: { phone_detected: 1 },
      },
    });
    expect(record?.metrics).toEqual(summary.metrics);
    expect(finalized).toEqual([sessionId]);

    await repository.close();
    const reopened = new IndexedDbPersistenceRepository({
      indexedDB: factory,
      now: () => START_WALL + 86_400_000,
    });
    repos.push(reopened);
    await reopened.open();
    const list = await reopened.listSessions({ states: ['completed'] });
    expect(list.map((item) => item.id)).toEqual([sessionId]);
    expect(await reopened.listEventsBySession(sessionId)).toHaveLength(1);
    expect(await reopened.listAlertsBySession(sessionId)).toHaveLength(1);
    const bundle = await reopened.readExportData();
    expect(bundle.sessions[0]?.id).toBe(sessionId);
    expect(bundle.sessions[0]?.events).toHaveLength(1);
    expect(bundle.sessions[0]?.alerts).toHaveLength(1);
  });

  it('writes periodic checkpoints while active and stops the timer on pause', async () => {
    const world = await createWorld({ checkpointIntervalMs: 40 });
    await world.manager.start({ subject: 'Physique' });
    const sessionId = world.manager.getSnapshot().sessionId!;
    world.advance(1500);
    await waitUntil(async () => {
      const record = await world.repository.getSession(sessionId);
      return (
        record?.lastCheckpointAt === START_WALL + 1500 &&
        record.metrics.activeMs === 1500 &&
        record.state === 'active'
      );
    });

    world.advance(250);
    await world.manager.pause('user');
    const paused = await world.repository.getSession(sessionId);
    expect(paused).toMatchObject({
      state: 'paused',
      activeMs: 1750,
      lastCheckpointAt: START_WALL + 1750,
    });
    world.advance(2000);
    await new Promise((resolve) => setTimeout(resolve, 100));
    const afterWait = await world.repository.getSession(sessionId);
    expect(afterWait?.lastCheckpointAt).toBe(START_WALL + 1750);
    expect(afterWait?.activeMs).toBe(1750);
  });

  it('cancelStart deletes the never-active starting record', async () => {
    let releaseInit!: () => void;
    const initGate = new Promise<void>((resolve) => {
      releaseInit = resolve;
    });
    const world = await createWorld({
      configureClient: (client) => {
        client.initGate = initGate;
      },
    });
    const startPromise = world.manager.start({ subject: 'SVT' });
    await waitUntil(
      () => world.manager.getSnapshot().state === 'starting' && world.clients.length === 1,
    );
    const sessionId = world.manager.getSnapshot().sessionId!;
    await waitUntil(
      async () => (await world.repository.getSession(sessionId))?.state === 'starting',
    );

    await world.manager.cancelStart();
    releaseInit();
    await startPromise;
    expect(world.manager.getSnapshot().state).toBe('idle');
    expect(await world.repository.getSession(sessionId)).toBeNull();
    expect(await world.repository.listSessions()).toEqual([]);
  });
});

describe('SessionManager persistence — errors, lock and storage degradation', () => {
  it('persists error snapshots, keeps the same record across retry and releases the cross-tab lock on stop', async () => {
    const storage = memoryStorage();
    const lock = new BrowserSessionLock({ ownerId: 'tab-a', locks: null, storage });
    const world = await createWorld({ lock });
    await world.manager.start({ subject: 'Histoire' });
    const sessionId = world.manager.getSnapshot().sessionId!;
    const startedAt = world.getWall();
    world.advance(600);

    world.clients[0]!.emitError(createAppError('VISION_WORKER_CRASHED', 'worker crashed', true));
    await waitUntil(async () => {
      const record = await world.repository.getSession(sessionId);
      return record?.state === 'error' && world.manager.getSnapshot().persisted;
    });
    const failed = await world.repository.getSession(sessionId);
    expect(failed).toMatchObject({
      state: 'error',
      endedAt: START_WALL + 600,
      activeMs: 600,
      endReason: null,
      error: {
        code: 'VISION_WORKER_CRASHED',
        message: 'worker crashed',
        recoverable: true,
        occurredAt: START_WALL + 600,
      },
    });
    expect(lock.isHeld()).toBe(true);

    await world.manager.retryFromError();
    expect(world.manager.getSnapshot()).toMatchObject({
      state: 'active',
      persisted: true,
      storageError: null,
    });
    expect((await world.repository.getSession(sessionId))?.state).toBe('active');
    expect((await world.repository.getSession(sessionId))?.error).toBeNull();

    world.advance(400);
    await world.manager.stop();
    expect(world.manager.getSnapshot().lastSummary).toMatchObject({
      sessionId,
      startedAt,
      activeMs: 1000,
      persisted: true,
    });
    expect(lock.isHeld()).toBe(false);
    expect((await world.repository.getSession(sessionId))?.state).toBe('completed');
  });

  it('keeps persisted error records on discardError and releases the lock', async () => {
    const storage = memoryStorage();
    const lock = new BrowserSessionLock({ ownerId: 'tab-a', locks: null, storage });
    const world = await createWorld({ lock });
    await world.manager.start({ subject: 'Anglais' });
    const sessionId = world.manager.getSnapshot().sessionId!;
    world.advance(500);
    world.clients[0]!.emitError(createAppError('CAMERA_TRACK_ENDED', 'track ended', true));
    await waitUntil(async () => {
      const record = await world.repository.getSession(sessionId);
      return record?.state === 'error' && world.manager.getSnapshot().persisted;
    });
    await world.manager.discardError();
    expect(world.manager.getSnapshot().state).toBe('idle');
    expect(lock.isHeld()).toBe(false);
    const record = await world.repository.getSession(sessionId);
    expect(record).toMatchObject({ state: 'error', activeMs: 500 });
    expect((await world.repository.listSessions({ states: ['error'] })).map((s) => s.id)).toEqual([
      sessionId,
    ]);
  });

  it('rejects a second manager while another tab holds the active-session lock', async () => {
    const storage = memoryStorage();
    const lockA = new BrowserSessionLock({ ownerId: 'tab-a', locks: null, storage });
    const lockB = new BrowserSessionLock({ ownerId: 'tab-b', locks: null, storage });
    const world = await createWorld({ lock: lockA });
    await world.manager.start({ subject: 'Mathématiques' });

    const cameraB = new FakeCameraService();
    const managerB = new SessionManager({
      camera: cameraB,
      alertManager: new AlertManager({ audio: new FakeAudioService(true) }),
      getSettings: () => world.settingsStore.getSettings(),
      createVisionClient: () => new FakeVisionClient(),
      now: world.getWall,
      idFactory: () => 'session-b',
      repository: world.repository,
      lock: lockB,
    });
    managerB.setSamplingVideo(fakeSamplingVideo());
    managers.push(managerB);

    await expect(managerB.start({ subject: 'Physique' })).rejects.toMatchObject({
      code: 'SESSION_LOCKED_BY_OTHER_TAB',
    });
    expect(managerB.getSnapshot().state).toBe('idle');
    expect(cameraB.startCalls).toEqual([]);
    expect((await world.repository.listSessions()).map((s) => s.subjectKey)).toEqual([
      'mathématiques',
    ]);

    await world.manager.stop();
    await managerB.start({ subject: 'Physique' });
    expect(managerB.getSnapshot().state).toBe('active');
    await managerB.stop();
  });

  it('degrades on storage write failure, never marks the session persisted and keeps the in-memory summary', async () => {
    const world = await createWorld({
      settings: {
        focusScore: {
          minScorableActiveMs: 5000,
          minFaceObservedMs: 1000,
          minFaceCoverageRatio: 0.2,
        },
      },
    });
    const failure = createAppError('STORAGE_QUOTA_EXCEEDED', 'quota full', true);
    vi.spyOn(world.repository, 'putSession').mockRejectedValue(failure);
    vi.spyOn(world.repository, 'commitCheckpoint').mockRejectedValue(failure);

    await world.manager.start({ subject: 'SVT' });
    expect(world.manager.getSnapshot().state).toBe('active');
    expect(world.manager.getSnapshot().persisted).toBe(false);
    expect(world.manager.getSnapshot().storageError).toMatchObject({
      code: 'STORAGE_QUOTA_EXCEEDED',
    });
    const sessionId = world.manager.getSnapshot().sessionId!;
    const client = world.clients[0]!;
    for (let index = 0; index < 5; index += 1) {
      world.advance(1000);
      client.emitObservation(observationWith(world, sessionId));
    }
    await world.manager.stop();
    const snapshot = world.manager.getSnapshot();
    expect(snapshot.state).toBe('completed');
    expect(snapshot.persisted).toBe(false);
    expect(snapshot.storageError).toMatchObject({ code: 'STORAGE_QUOTA_EXCEEDED' });
    expect(snapshot.lastSummary).toMatchObject({
      persisted: false,
      storageError: { code: 'STORAGE_QUOTA_EXCEEDED' },
      activeMs: 5000,
      metrics: {
        faceObservedMs: 4000,
        score: { status: 'available', score: 100, estimatedFocusMs: 5000 },
      },
    });
    expect(await world.repository.getSession(sessionId)).toBeNull();
  });
});

describe('SessionManager recovery of interrupted sessions (ADR-0010)', () => {
  async function setupRecovery() {
    const factory = new IDBFactory();
    let now = START_WALL + 86_400_000;
    const repository = new IndexedDbPersistenceRepository({
      indexedDB: factory,
      now: () => now,
    });
    repos.push(repository);
    await repository.open();
    return { repository, setNow: (value: number) => (now = value), now: () => now };
  }

  function makeRecoverer(
    repository: IndexedDbPersistenceRepository,
    now: () => number,
  ): SessionManager {
    const manager = new SessionManager({
      camera: new FakeCameraService(),
      alertManager: new AlertManager({ audio: new FakeAudioService(true), now }),
      getSettings: () => new InMemorySettingsStore({ now }).getSettings(),
      createVisionClient: () => new FakeVisionClient(),
      now,
      idFactory: () => 'unused',
      repository,
    });
    manager.setSamplingVideo(fakeSamplingVideo());
    managers.push(manager);
    return manager;
  }

  it('finalizes active/paused/starting records as completed interrupted from the last checkpoint without extrapolation', async () => {
    const { repository, now, setNow } = await setupRecovery();
    const checkpointAt = START_WALL + 5_000;
    const configSnapshot = makeConfigSnapshot({
      focusScore: { minScorableActiveMs: 5000, minFaceObservedMs: 1000, minFaceCoverageRatio: 0.2 },
    });
    const openPhone = makeEventRecord('phone_detected', {
      id: 'evt-open-phone',
      sessionId: 'sess-active',
      startedAt: START_WALL + 1_000,
      confirmedAt: START_WALL + 2_500,
      lifecycle: 'active',
      endedAt: null,
      durationMs: null,
    });
    const closedEyes = makeEventRecord('eyes_closed_prolonged', {
      id: 'evt-closed-eyes',
      sessionId: 'sess-active',
      startedAt: START_WALL + 200,
      confirmedAt: START_WALL + 1_700,
      endedAt: START_WALL + 1_200 + 200,
      durationMs: 1_000,
    });
    const alert = makeAlertRecord({
      id: 'alert-recovery',
      sessionId: 'sess-active',
      eventId: openPhone.id,
      triggeredAt: START_WALL + 2_500,
    });
    // Checkpoint metrics do not yet include the still-open phone interval.
    const activeSession = makeSessionRecord(
      {
        id: 'sess-active',
        draft: { subject: 'Mathématiques', objective: 'Récupération', plannedDurationMin: null },
        state: 'active',
        createdAt: START_WALL,
        startedAt: START_WALL,
        updatedAt: checkpointAt,
        lastCheckpointAt: checkpointAt,
        endedAt: null,
        endReason: null,
        activeMs: 5_000,
        pausedMs: 0,
        configSnapshot,
      },
      { events: [closedEyes], alerts: [alert], faceObservedMs: 4_000, framesCaptured: 20 },
    );
    await repository.commitCheckpoint(activeSession, [openPhone, closedEyes], [alert]);

    const pausedSession = makeSessionRecord({
      id: 'sess-paused',
      state: 'paused',
      createdAt: START_WALL - 60_000,
      startedAt: START_WALL - 60_000,
      updatedAt: START_WALL - 30_000,
      lastCheckpointAt: START_WALL - 30_000,
      endedAt: null,
      endReason: null,
      activeMs: 30_000,
      pausedMs: 1_000,
      configSnapshot,
    });
    await repository.putSession(pausedSession);

    const startingSession = makeSessionRecord({
      id: 'sess-starting',
      state: 'starting',
      createdAt: START_WALL - 10_000,
      startedAt: null,
      updatedAt: START_WALL - 9_500,
      lastCheckpointAt: START_WALL - 9_500,
      endedAt: null,
      endReason: null,
      activeMs: 0,
      pausedMs: 0,
    });
    await repository.putSession(startingSession);

    const recoveryTime = START_WALL + 86_400_000;
    setNow(recoveryTime);
    const first = makeRecoverer(repository, now);
    const recovered = await first.recoverOnStartup();
    expect(recovered.map((session) => session.id).sort()).toEqual([
      'sess-active',
      'sess-paused',
      'sess-starting',
    ]);

    const recoveredActive = await repository.getSession('sess-active');
    expect(recoveredActive).toMatchObject({
      state: 'completed',
      endReason: 'interrupted',
      endedAt: checkpointAt,
      recoveredAt: recoveryTime,
      updatedAt: recoveryTime,
      lastCheckpointAt: checkpointAt,
      activeMs: 5_000, // preserved, not extrapolated to now
      pausedMs: 0,
      error: null,
      metrics: {
        activeMs: 5_000,
        pausedMs: 0,
        faceObservedMs: 4_000,
        phoneDetectedMs: 4_000,
        eventCounts: { phone_detected: 1, eyes_closed_prolonged: 1 },
        alertCount: 1,
        framesCaptured: 20,
        computedAt: checkpointAt,
        score: {
          status: 'available',
          score: 42,
          estimatedFocusMs: 2_100,
          formulaVersion: 'focus-score-v1',
        },
      },
    });
    const events = await repository.listEventsBySession('sess-active');
    expect(events.find((event) => event.id === 'evt-open-phone')).toMatchObject({
      lifecycle: 'ended',
      startedAt: START_WALL + 1_000,
      endedAt: checkpointAt,
      durationMs: 4_000,
    });
    expect(events.find((event) => event.id === 'evt-closed-eyes')).toMatchObject({
      lifecycle: 'ended',
      durationMs: 1_000,
    });

    const recoveredPaused = await repository.getSession('sess-paused');
    expect(recoveredPaused).toMatchObject({
      state: 'completed',
      endReason: 'interrupted',
      endedAt: START_WALL - 30_000,
      recoveredAt: recoveryTime,
      metrics: { activeMs: 30_000, pausedMs: 1_000, computedAt: START_WALL - 30_000 },
    });
    const recoveredStarting = await repository.getSession('sess-starting');
    expect(recoveredStarting).toMatchObject({
      state: 'completed',
      endReason: 'interrupted',
      endedAt: START_WALL - 9_500,
      recoveredAt: recoveryTime,
      metrics: { activeMs: 0, score: { status: 'insufficient_data', score: null } },
    });

    // Idempotent: a second startup finds no non-terminal records and changes nothing.
    const second = makeRecoverer(repository, now);
    expect(await second.recoverOnStartup()).toEqual([]);
    expect(await repository.getSession('sess-active')).toEqual(recoveredActive);
    const list = await repository.listSessions({
      states: ['starting', 'active', 'paused', 'stopping'],
    });
    expect(list).toEqual([]);
  });

  it('skips recovery when another tab holds the active-session lock, then recovers once released', async () => {
    const { repository, now } = await setupRecovery();
    await repository.putSession(
      makeSessionRecord({
        id: 'sess-live-elsewhere',
        state: 'active',
        startedAt: START_WALL,
        createdAt: START_WALL,
        updatedAt: START_WALL + 1_000,
        lastCheckpointAt: START_WALL + 1_000,
        endedAt: null,
        endReason: null,
      }),
    );
    const shared = memoryStorage();
    const held = new BrowserSessionLock({ ownerId: 'other-tab', locks: null, storage: shared });
    expect(await held.acquire()).toBe(true);
    const blocked = new BrowserSessionLock({ ownerId: 'this-tab', locks: null, storage: shared });
    const manager = new SessionManager({
      camera: new FakeCameraService(),
      alertManager: new AlertManager({ audio: new FakeAudioService(true), now }),
      getSettings: () => new InMemorySettingsStore({ now }).getSettings(),
      now,
      idFactory: () => 'unused',
      repository,
      lock: blocked,
    });
    manager.setSamplingVideo(fakeSamplingVideo());
    managers.push(manager);

    expect(await manager.recoverOnStartup()).toEqual([]);
    expect((await repository.getSession('sess-live-elsewhere'))?.state).toBe('active');

    await held.release();
    const recovered = await manager.recoverOnStartup();
    expect(recovered.map((session) => session.id)).toEqual(['sess-live-elsewhere']);
    expect((await repository.getSession('sess-live-elsewhere'))?.state).toBe('completed');
  });
});
