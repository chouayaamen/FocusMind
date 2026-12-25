import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { VisionWorkerClient, type VisionWorkerClientOptions } from './vision-worker-client';
import type { AppError } from '../domain/errors';
import {
  DEFAULT_VISION_WORKER_CONFIG,
  VISION_PROTOCOL,
  type FrameObservation,
  type ObservationMeta,
  type VisionWorkerInitInfo,
} from '../domain/vision';
import { FakeWorker, resetFakeWorkers } from '../test/fake-worker';
import { openFace, phoneObservation } from '../test/vision-fixtures';

const INIT_INFO: VisionWorkerInitInfo = {
  initMs: 120,
  faceInitMs: 80,
  phoneInitMs: 40,
  workerProtocol: 'classic',
};

const video = {} as HTMLVideoElement;

function makeClient(overrides: Partial<VisionWorkerClientOptions> = {}) {
  const clock = { time: 0 };
  const workers: FakeWorker[] = [];
  const bitmaps: Array<{ close: ReturnType<typeof vi.fn> }> = [];
  const captureFrame = vi.fn(async () => {
    const bitmap = { close: vi.fn(), width: 640, height: 360 };
    bitmaps.push(bitmap);
    return { bitmap: bitmap as unknown as ImageBitmap, width: 640, height: 360 };
  });
  const client = new VisionWorkerClient({
    createWorker: () => {
      const worker = new FakeWorker('/workers/vision.worker.js');
      workers.push(worker);
      return worker as unknown as Worker;
    },
    captureFrame,
    now: () => clock.time,
    ...overrides,
  });
  return { client, clock, workers, bitmaps, captureFrame };
}

type Ctx = ReturnType<typeof makeClient> & { worker: FakeWorker };

async function initializedClient(overrides: Partial<VisionWorkerClientOptions> = {}): Promise<Ctx> {
  const ctx = makeClient(overrides);
  const promise = ctx.client.init();
  const worker = ctx.workers[0]!;
  const initMessage = worker.lastMessage();
  expect(initMessage?.type).toBe('init');
  worker.emitMessage({
    protocol: VISION_PROTOCOL,
    type: 'ready',
    requestId: initMessage?.requestId,
    info: INIT_INFO,
  });
  await expect(promise).resolves.toEqual(INIT_INFO);
  return { ...ctx, worker };
}

async function advance(ctx: Pick<Ctx, 'clock'>, ms: number): Promise<void> {
  ctx.clock.time += ms;
  await vi.advanceTimersByTimeAsync(ms);
}

function frameMessages(worker: FakeWorker): Array<Record<string, unknown>> {
  return worker.posted
    .map((entry) => entry.message as Record<string, unknown>)
    .filter((message) => message.type === 'frame');
}

function emitObservation(
  worker: FakeWorker,
  args: {
    frameId: number;
    capturedAt: number;
    sessionId?: string;
    generation?: number;
    face?: FrameObservation['face'];
    phone?: FrameObservation['phone'];
    issues?: FrameObservation['issues'];
    meta?: Partial<{
      roundTripMs: number;
      lastFaceInferenceMs: number | null;
      lastPhoneInferenceMs: number | null;
    }>;
  },
): void {
  const sessionId = args.sessionId ?? 's1';
  const generation = args.generation ?? 1;
  worker.emitMessage({
    protocol: VISION_PROTOCOL,
    type: 'observation',
    observation: {
      protocol: VISION_PROTOCOL,
      sessionId,
      generation,
      frameId: args.frameId,
      capturedAt: args.capturedAt,
      processedAt: args.capturedAt + 60,
      processingMs: 55,
      face: args.face === undefined ? openFace() : args.face,
      phone: args.phone === undefined ? phoneObservation() : args.phone,
      issues: args.issues ?? [],
    },
    meta: {
      frameId: args.frameId,
      roundTripMs: 70,
      lastFaceInferenceMs: 16,
      lastPhoneInferenceMs: 48,
      ...args.meta,
    },
  });
}

async function stopClient(ctx: Pick<Ctx, 'client' | 'worker'>): Promise<void> {
  const stopPromise = ctx.client.stop();
  const shutdown = ctx.worker.lastMessage();
  if (shutdown?.type === 'shutdown') {
    ctx.worker.emitMessage({
      protocol: VISION_PROTOCOL,
      type: 'shutdown-complete',
      requestId: shutdown.requestId,
    });
  }
  await stopPromise;
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(0);
  resetFakeWorkers();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('VisionWorkerClient — initialization', () => {
  it('creates a classic worker at the local URL (no module type) and resolves init info', async () => {
    vi.stubGlobal('Worker', FakeWorker);
    const client = new VisionWorkerClient({ startupTimeoutMs: 1000 });
    const promise = client.init();
    const worker = FakeWorker.instances[0]!;
    expect(worker.url).toBe('/workers/vision.worker.js');
    expect(worker.options).toBeUndefined();
    const initMessage = worker.lastMessage() as Record<string, unknown>;
    expect(initMessage).toMatchObject({
      protocol: VISION_PROTOCOL,
      type: 'init',
      config: {
        ...DEFAULT_VISION_WORKER_CONFIG,
        faceConfidence: { detection: 0.5, presence: 0.5, tracking: 0.5 },
      },
    });
    expect(typeof initMessage.requestId).toBe('string');
    worker.emitMessage({
      protocol: VISION_PROTOCOL,
      type: 'ready',
      requestId: initMessage.requestId,
      info: INIT_INFO,
    });
    await expect(promise).resolves.toEqual(INIT_INFO);
    expect(client.getPhase()).toBe('ready');
    await stopClient({ client, worker });
    expect(worker.terminated).toBe(true);
    expect(client.getPhase()).toBe('stopped');
  });

  it('rejects with VISION_WORKER_NOT_READY when starting before init', async () => {
    const { client } = makeClient();
    await expect(client.start('s1', 1, {}, video)).rejects.toMatchObject({
      code: 'VISION_WORKER_NOT_READY',
    });
  });

  it('times out after startupTimeoutMs and terminates a hung worker', async () => {
    const { client, workers } = makeClient({ startupTimeoutMs: 15000 });
    const promise = client.init();
    const assertion = expect(promise).rejects.toMatchObject({ code: 'VISION_WORKER_TIMEOUT' });
    await vi.advanceTimersByTimeAsync(15000);
    await assertion;
    expect(workers[0]?.terminated).toBe(true);
    expect(client.getPhase()).toBe('stopped');
  });

  it('rejects init on a worker issue and terminates the worker', async () => {
    const { client, workers } = makeClient();
    const promise = client.init();
    const worker = workers[0]!;
    const requestId = worker.lastMessage()?.requestId;
    const assertion = expect(promise).rejects.toMatchObject({ code: 'VISION_MODEL_LOAD_FAILED' });
    worker.emitMessage({
      protocol: VISION_PROTOCOL,
      type: 'issue',
      requestId,
      error: { code: 'VISION_MODEL_LOAD_FAILED', message: 'missing model', recoverable: false },
    });
    await assertion;
    expect(worker.terminated).toBe(true);
    expect(client.getPhase()).toBe('stopped');
  });

  it('maps a blocked asset request during init to VISION_ASSET_NETWORK_BLOCKED', async () => {
    const { client, workers } = makeClient();
    const promise = client.init();
    const worker = workers[0]!;
    const requestId = worker.lastMessage()?.requestId;
    const assertion = expect(promise).rejects.toMatchObject({
      code: 'VISION_ASSET_NETWORK_BLOCKED',
    });
    worker.emitMessage({
      protocol: VISION_PROTOCOL,
      type: 'issue',
      requestId,
      error: { code: 'VISION_ASSET_NETWORK_BLOCKED', message: 'blocked', recoverable: false },
    });
    await assertion;
  });

  it('rejects init with VISION_WORKER_START_FAILED on a worker error event', async () => {
    const { client, workers } = makeClient();
    const promise = client.init();
    const assertion = expect(promise).rejects.toMatchObject({ code: 'VISION_WORKER_START_FAILED' });
    workers[0]!.emitError('Failed to load worker script');
    await assertion;
    expect(workers[0]?.terminated).toBe(true);
    expect(client.getPhase()).toBe('stopped');
  });
});

describe('VisionWorkerClient — sampling, backpressure and stale filtering', () => {
  it('transfers frames, keeps a single frame in flight, delivers accepted observations with counters, then continues', async () => {
    const ctx = await initializedClient();
    const received: Array<{ observation: FrameObservation; meta: ObservationMeta }> = [];
    const errors: AppError[] = [];
    ctx.client.onObservation((observation, meta) => received.push({ observation, meta }));
    ctx.client.onError((error) => errors.push(error));

    await ctx.client.start(
      's1',
      1,
      { analysisIntervalMs: 250, staleObservationThresholdMs: 1000 },
      video,
    );
    await vi.advanceTimersByTimeAsync(0);
    expect(ctx.client.getPhase()).toBe('running');

    let frames = frameMessages(ctx.worker);
    expect(frames).toHaveLength(1);
    expect(frames[0]).toMatchObject({
      protocol: VISION_PROTOCOL,
      type: 'frame',
      sessionId: 's1',
      generation: 1,
      frameId: 1,
      capturedAt: 0,
      width: 640,
      height: 360,
    });
    const firstFrameEntry = ctx.worker.posted.find(
      (entry) => (entry.message as Record<string, unknown>).type === 'frame',
    );
    expect(firstFrameEntry?.transfer).toEqual([ctx.bitmaps[0]]);

    // Tick at 250 ms while frame 1 is still in flight: skipped, no second frame posted.
    await advance(ctx, 250);
    expect(ctx.captureFrame).toHaveBeenCalledTimes(1);
    expect(frameMessages(ctx.worker)).toHaveLength(1);

    emitObservation(ctx.worker, { frameId: 1, capturedAt: 0 });
    expect(received).toHaveLength(1);
    expect(received[0]?.observation.face?.status).toBe('detected');
    expect(received[0]?.meta).toEqual({
      framesCaptured: 1,
      framesSkippedBackpressure: 1,
      staleObservations: 0,
      workerErrors: 0,
      lastRoundTripMs: 70,
      lastFaceInferenceMs: 16,
      lastPhoneInferenceMs: 48,
    });

    // The sampler is released only after the observation arrived: next tick sends frame 2.
    await advance(ctx, 250);
    frames = frameMessages(ctx.worker);
    expect(frames).toHaveLength(2);
    expect(frames[1]).toMatchObject({ frameId: 2, capturedAt: 500, generation: 1 });
    expect(ctx.captureFrame).toHaveBeenCalledTimes(2);
    expect(errors).toEqual([]);

    // Starting again while running is rejected.
    await expect(ctx.client.start('s1', 2, {}, video)).rejects.toMatchObject({
      code: 'VISION_WORKER_INVALID_STATE',
    });

    await stopClient(ctx);
    expect(ctx.worker.terminated).toBe(true);
  });

  it('discards observations older than staleObservationThresholdMs and counts them', async () => {
    const ctx = await initializedClient();
    const received: ObservationMeta[] = [];
    ctx.client.onObservation((_observation, meta) => received.push(meta));

    await ctx.client.start(
      's1',
      1,
      { analysisIntervalMs: 250, staleObservationThresholdMs: 1000 },
      video,
    );
    await vi.advanceTimersByTimeAsync(0);
    expect(frameMessages(ctx.worker)).toHaveLength(1);

    // Clock advances past the 1000 ms stale threshold before frame 1's result arrives.
    ctx.clock.time = 1500;
    emitObservation(ctx.worker, { frameId: 1, capturedAt: 0 });
    expect(received).toEqual([]);

    await advance(ctx, 250);
    const frames = frameMessages(ctx.worker);
    expect(frames).toHaveLength(2);
    const second = frames[1]!;
    expect(second.capturedAt).toBe(1750);
    emitObservation(ctx.worker, {
      frameId: second.frameId as number,
      capturedAt: second.capturedAt as number,
    });
    expect(received).toHaveLength(1);
    expect(received[0]).toMatchObject({ staleObservations: 1, framesCaptured: 2 });

    await stopClient(ctx);
  });

  it('pauses sampling, ignores late results from the old generation, and resumes with a new generation', async () => {
    const ctx = await initializedClient();
    const received: Array<{ generation: number; meta: ObservationMeta }> = [];
    ctx.client.onObservation((observation, meta) =>
      received.push({ generation: observation.generation, meta }),
    );

    await ctx.client.start('s1', 1, { analysisIntervalMs: 250 }, video);
    await vi.advanceTimersByTimeAsync(0);
    expect(frameMessages(ctx.worker)).toHaveLength(1);

    ctx.client.pause();
    expect(ctx.client.getPhase()).toBe('paused');
    // No new frames while paused.
    await advance(ctx, 1000);
    expect(frameMessages(ctx.worker)).toHaveLength(1);

    // In-flight result from generation 1 is ignored and counted as stale.
    emitObservation(ctx.worker, { frameId: 1, capturedAt: 0, generation: 1 });
    expect(received).toEqual([]);

    await ctx.client.resume(2);
    await vi.advanceTimersByTimeAsync(0);
    const frames = frameMessages(ctx.worker);
    expect(frames).toHaveLength(2);
    expect(frames[1]).toMatchObject({ generation: 2, sessionId: 's1' });
    emitObservation(ctx.worker, {
      frameId: frames[1]!.frameId as number,
      capturedAt: frames[1]!.capturedAt as number,
      generation: 2,
    });
    expect(received).toHaveLength(1);
    expect(received[0]).toMatchObject({ generation: 2, meta: { staleObservations: 1 } });

    await stopClient(ctx);
  });

  it('counts partial analyzer issues from accepted observations as workerErrors', async () => {
    const ctx = await initializedClient();
    const received: ObservationMeta[] = [];
    ctx.client.onObservation((_observation, meta) => received.push(meta));

    await ctx.client.start('s1', 1, { analysisIntervalMs: 250 }, video);
    await vi.advanceTimersByTimeAsync(0);
    emitObservation(ctx.worker, {
      frameId: 1,
      capturedAt: 0,
      face: null,
      issues: [{ code: 'FACE_INFERENCE_FAILED', recoverable: true, message: 'failed' }],
    });
    expect(received).toHaveLength(1);
    expect(received[0]?.workerErrors).toBe(1);

    await stopClient(ctx);
  });

  it('accepts existing observations from a different session id only when it matches the active session', async () => {
    const ctx = await initializedClient();
    const received: FrameObservation[] = [];
    ctx.client.onObservation((observation) => received.push(observation));

    await ctx.client.start('s1', 1, { analysisIntervalMs: 250 }, video);
    await vi.advanceTimersByTimeAsync(0);
    emitObservation(ctx.worker, { frameId: 1, capturedAt: 0, sessionId: 'other-session' });
    expect(received).toEqual([]);

    // Pending frame was released so the next tick can sample again.
    await advance(ctx, 250);
    const frames = frameMessages(ctx.worker);
    expect(frames).toHaveLength(2);
    emitObservation(ctx.worker, {
      frameId: frames[1]!.frameId as number,
      capturedAt: frames[1]!.capturedAt as number,
      sessionId: 's1',
    });
    expect(received).toHaveLength(1);
    expect(received[0]?.sessionId).toBe('s1');

    await stopClient(ctx);
  });
});

describe('VisionWorkerClient — errors and shutdown', () => {
  it('reports runtime crashes through onError, terminates the worker and becomes stopped after stop()', async () => {
    const ctx = await initializedClient();
    const errors: AppError[] = [];
    ctx.client.onError((error) => errors.push(error));

    await ctx.client.start('s1', 1, { analysisIntervalMs: 250 }, video);
    await vi.advanceTimersByTimeAsync(0);

    ctx.worker.emitError('boom');
    expect(errors).toHaveLength(1);
    expect(errors[0]).toMatchObject({ code: 'VISION_WORKER_CRASHED', causeName: 'WorkerError' });
    expect(ctx.worker.terminated).toBe(true);
    expect(ctx.client.getPhase()).toBe('crashed');

    await ctx.client.stop();
    expect(ctx.client.getPhase()).toBe('stopped');
    await vi.advanceTimersByTimeAsync(1000);
    expect(frameMessages(ctx.worker)).toHaveLength(1);
  });

  it('maps an unexpected message serialization failure to VISION_WORKER_PROTOCOL_ERROR', async () => {
    const ctx = await initializedClient();
    const errors: AppError[] = [];
    ctx.client.onError((error) => errors.push(error));

    ctx.worker.emitMessageError();
    expect(errors).toHaveLength(1);
    expect(errors[0]?.code).toBe('VISION_WORKER_PROTOCOL_ERROR');
    expect(ctx.worker.terminated).toBe(true);
    await ctx.client.stop();
  });

  it('sends shutdown, waits for shutdown-complete and is idempotent', async () => {
    const ctx = await initializedClient();
    const stopPromise = ctx.client.stop();
    expect(ctx.client.getPhase()).toBe('stopping');
    const shutdown = ctx.worker.lastMessage();
    expect(shutdown).toMatchObject({ protocol: VISION_PROTOCOL, type: 'shutdown' });
    expect(typeof shutdown?.requestId).toBe('string');
    expect(ctx.worker.terminated).toBe(false);

    // A second stop joins the pending shutdown without posting another shutdown message.
    const secondStop = ctx.client.stop();
    expect(
      ctx.worker.posted.filter(
        (entry) => (entry.message as Record<string, unknown>).type === 'shutdown',
      ),
    ).toHaveLength(1);

    ctx.worker.emitMessage({
      protocol: VISION_PROTOCOL,
      type: 'shutdown-complete',
      requestId: shutdown?.requestId,
    });
    await Promise.all([stopPromise, secondStop]);
    expect(ctx.worker.terminated).toBe(true);
    expect(ctx.client.getPhase()).toBe('stopped');

    await expect(ctx.client.stop()).resolves.toBeUndefined();
    await expect(ctx.client.resume(2)).rejects.toMatchObject({
      code: 'VISION_WORKER_INVALID_STATE',
    });
  });

  it('terminates the worker after the shutdown timeout when no reply arrives', async () => {
    const ctx = await initializedClient({ shutdownTimeoutMs: 2000 });
    const stopPromise = ctx.client.stop();
    expect(ctx.worker.terminated).toBe(false);
    await vi.advanceTimersByTimeAsync(1999);
    expect(ctx.worker.terminated).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    await stopPromise;
    expect(ctx.worker.terminated).toBe(true);
    expect(ctx.client.getPhase()).toBe('stopped');
  });

  it('cancels an in-flight init when stop() is called', async () => {
    const { client, workers } = makeClient();
    const promise = client.init();
    const worker = workers[0]!;
    const assertion = expect(promise).rejects.toMatchObject({
      code: 'VISION_WORKER_START_CANCELLED',
    });
    const stopPromise = client.stop();
    expect(worker.lastMessage()).toMatchObject({ type: 'shutdown' });
    worker.emitMessage({
      protocol: VISION_PROTOCOL,
      type: 'shutdown-complete',
      requestId: worker.lastMessage()?.requestId,
    });
    await assertion;
    await stopPromise;
    expect(worker.terminated).toBe(true);
  });
});
