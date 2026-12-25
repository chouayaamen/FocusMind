import { afterEach, describe, expect, it, vi } from 'vitest';
import { BrowserCameraService } from './camera-service';
import {
  FakeMediaStream,
  FakeMediaStreamTrack,
  asMediaStream,
  deferred,
  installFakeMediaDevices,
  type FakeMediaDevicesSetup,
} from '../test/fake-media';
import type { CameraStatus } from '../domain/camera';

let env: ReturnType<typeof installFakeMediaDevices> | null = null;

function setup(setupOptions: FakeMediaDevicesSetup = {}) {
  env = installFakeMediaDevices(setupOptions);
  return env;
}

afterEach(() => {
  env?.restore();
  env = null;
});

describe('BrowserCameraService', () => {
  it('does not request camera permission on construction and reports support only in a secure context', () => {
    const secure = setup();
    const service = new BrowserCameraService();
    expect(service.getStatus()).toEqual({ phase: 'idle' });
    expect(service.isSupported()).toBe(true);
    expect(secure.getUserMedia).not.toHaveBeenCalled();
    secure.restore();
    env = null;

    const insecure = setup({ isSecureContext: false });
    expect(new BrowserCameraService().isSupported()).toBe(false);
    insecure.restore();
    env = null;

    const noMedia = setup({ withoutMediaDevices: true });
    expect(new BrowserCameraService().isSupported()).toBe(false);
    noMedia.restore();
    env = null;
  });

  it('starts a video-only 640×480 ideal stream after an explicit click and publishes requesting -> active', async () => {
    const fake = setup();
    const service = new BrowserCameraService();
    const phases: string[] = [];
    service.subscribe((status) => phases.push(status.phase));

    const status = await service.start();
    expect(fake.getUserMedia).toHaveBeenCalledTimes(1);
    expect(fake.calls[0]).toEqual({
      audio: false,
      video: { width: { ideal: 640 }, height: { ideal: 480 } },
    });
    expect(status.phase).toBe('active');
    if (status.phase !== 'active') throw new Error('expected active');
    expect(status.deviceLabel).toBe('Caméra factice');
    expect(status.settings).toMatchObject({ width: 640, height: 480 });
    expect(status.track).toBeInstanceOf(FakeMediaStreamTrack);
    expect(phases).toEqual(['requesting', 'active']);
    expect(service.getStatus().phase).toBe('active');
  });

  it('requests a specific device with an exact deviceId and releases the previous stream on restart', async () => {
    const first = new FakeMediaStream([new FakeMediaStreamTrack({ label: 'Caméra A' })]);
    const second = new FakeMediaStream([new FakeMediaStreamTrack({ label: 'Caméra B' })]);
    const fake = setup({ request: () => Promise.resolve(first) });
    const service = new BrowserCameraService();

    await service.start('cam-A');
    expect(fake.calls[0]).toEqual({
      audio: false,
      video: { width: { ideal: 640 }, height: { ideal: 480 }, deviceId: { exact: 'cam-A' } },
    });

    fake.setRequest(() => Promise.resolve(second));
    const active = await service.start('cam-B');
    expect(fake.calls[1]?.video).toMatchObject({ deviceId: { exact: 'cam-B' } });
    expect(first.tracks[0]?.stopCalls).toBe(1);
    expect(second.tracks[0]?.stopCalls).toBe(0);
    expect(active.stream).toBe(asMediaStream(second));
  });

  it.each([
    ['NotAllowedError', 'CAMERA_PERMISSION_DENIED'],
    ['NotFoundError', 'CAMERA_NOT_FOUND'],
    ['NotReadableError', 'CAMERA_BUSY_OR_UNREADABLE'],
    ['OverconstrainedError', 'CAMERA_CONSTRAINTS_UNSATISFIED'],
    ['NotSupportedError', 'CAMERA_NOT_SUPPORTED'],
    ['SecurityError', 'CAMERA_INSECURE_CONTEXT'],
    ['AbortError', 'CAMERA_ABORTED'],
    ['InvalidStateError', 'CAMERA_INVALID_STATE'],
    ['Error', 'CAMERA_UNKNOWN'],
  ])('maps getUserMedia %s to %s and publishes an error status', async (name, expectedCode) => {
    setup({ request: () => Promise.reject(new DOMException('simulated', name)) });
    const service = new BrowserCameraService();
    const statuses: CameraStatus[] = [];
    service.subscribe((status) => statuses.push(status));

    await expect(service.start()).rejects.toMatchObject({ code: expectedCode });
    const status = service.getStatus();
    expect(status.phase).toBe('error');
    if (status.phase === 'error') {
      expect(status.error.code).toBe(expectedCode);
      expect(status.error.causeName).toBe(name);
    }
    expect(statuses.map((entry) => entry.phase)).toEqual(['requesting', 'error']);
  });

  it('refuses to call getUserMedia in an insecure context', async () => {
    const fake = setup({ isSecureContext: false });
    const service = new BrowserCameraService();
    await expect(service.start()).rejects.toMatchObject({ code: 'CAMERA_INSECURE_CONTEXT' });
    expect(fake.getUserMedia).not.toHaveBeenCalled();
    expect(service.getStatus()).toMatchObject({
      phase: 'error',
      error: { code: 'CAMERA_INSECURE_CONTEXT', recoverable: false },
    });
  });

  it('stops all tracks immediately, clears status, and is idempotent', async () => {
    const stream = new FakeMediaStream([new FakeMediaStreamTrack()]);
    setup({ request: () => Promise.resolve(stream) });
    const service = new BrowserCameraService();
    await service.start();

    const statuses: string[] = [];
    service.subscribe((status) => statuses.push(status.phase));
    await service.stop();
    expect(stream.tracks[0]?.stopCalls).toBe(1);
    expect(service.getStatus()).toEqual({ phase: 'stopped' });
    expect(statuses).toEqual(['stopped']);

    await service.stop();
    expect(stream.tracks[0]?.stopCalls).toBe(1);
    expect(statuses).toEqual(['stopped']);

    // Track listeners were removed: a later ended event cannot flip status to error.
    stream.tracks[0]?.emitEnded();
    expect(service.getStatus()).toEqual({ phase: 'stopped' });
  });

  it('reports camera loss when the active track ends or is muted', async () => {
    const stream = new FakeMediaStream([new FakeMediaStreamTrack()]);
    setup({ request: () => Promise.resolve(stream) });
    const service = new BrowserCameraService();
    await service.start();

    stream.tracks[0]?.emitEnded();
    expect(stream.tracks[0]?.stopCalls).toBe(1);
    expect(service.getStatus()).toMatchObject({
      phase: 'error',
      error: { code: 'CAMERA_TRACK_ENDED', recoverable: true },
    });

    const secondStream = new FakeMediaStream([new FakeMediaStreamTrack()]);
    env?.setRequest(() => Promise.resolve(secondStream));
    await service.start();
    secondStream.tracks[0]?.emitMute();
    expect(secondStream.tracks[0]?.stopCalls).toBe(1);
    expect(service.getStatus()).toMatchObject({
      phase: 'error',
      error: { code: 'CAMERA_TRACK_ENDED' },
    });

    // An error state can be cleared by an explicit stop.
    await service.stop();
    expect(service.getStatus()).toEqual({ phase: 'stopped' });
  });

  it('cancels a pending permission request and stops the late stream when stop() is called', async () => {
    const pending = deferred<FakeMediaStream>();
    const fake = setup({ request: () => pending.promise });
    const service = new BrowserCameraService();
    const startPromise = service.start();
    // Prevent unhandled rejection while the request is held open.
    const assertion = expect(startPromise).rejects.toMatchObject({ code: 'CAMERA_ABORTED' });
    expect(service.getStatus()).toEqual({ phase: 'requesting' });

    await service.stop();
    expect(service.getStatus()).toEqual({ phase: 'stopped' });

    const late = new FakeMediaStream([new FakeMediaStreamTrack()]);
    pending.resolve(late);
    await assertion;
    expect(late.tracks[0]?.stopCalls).toBe(1);
    expect(service.getStatus()).toEqual({ phase: 'stopped' });
    expect(fake.getUserMedia).toHaveBeenCalledTimes(1);
  });

  it('rejects and stops the stream when no video track is returned', async () => {
    const audioOnly = new FakeMediaStream([new FakeMediaStreamTrack({ kind: 'audio' })]);
    setup({ request: () => Promise.resolve(audioOnly) });
    const service = new BrowserCameraService();
    await expect(service.start()).rejects.toMatchObject({ code: 'CAMERA_NOT_SUPPORTED' });
    expect(audioOnly.tracks[0]?.stopCalls).toBe(1);
    expect(service.getStatus()).toMatchObject({ phase: 'error' });
  });

  it('lists only video input devices, tolerates empty labels and enumeration failures', async () => {
    const fake = setup({
      enumerate: [
        { deviceId: 'cam-1', label: 'Caméra intégrée', groupId: 'g1' },
        { deviceId: 'mic-1', label: 'Micro', groupId: 'g1', kind: 'audioinput' },
        { deviceId: 'cam-2', label: '', groupId: 'g2' },
      ],
    });
    const service = new BrowserCameraService();
    await expect(service.listDevices()).resolves.toEqual([
      { deviceId: 'cam-1', label: 'Caméra intégrée', hasLabel: true, groupId: 'g1' },
      { deviceId: 'cam-2', label: '', hasLabel: false, groupId: 'g2' },
    ]);

    fake.enumerateDevices.mockRejectedValueOnce(new Error('enumeration failed'));
    await expect(service.listDevices()).resolves.toEqual([]);
  });

  it('binds the stream to the preview element, mutes it and starts playback', async () => {
    const stream = new FakeMediaStream();
    setup();
    const service = new BrowserCameraService();
    const video = document.createElement('video');
    const playSpy = vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);

    await service.attachPreview(video, asMediaStream(stream));
    expect(video.srcObject).toBe(stream);
    expect(video.muted).toBe(true);
    expect(video.playsInline).toBe(true);
    expect(playSpy).toHaveBeenCalledTimes(1);
  });
});
