import { vi } from 'vitest';

export class FakeMediaStreamTrack extends EventTarget {
  readonly kind: 'video' | 'audio';
  readonly id: string;
  label: string;
  enabled = true;
  muted = false;
  readyState: 'live' | 'ended' = 'live';
  stopCalls = 0;
  private readonly settings: MediaTrackSettings;

  constructor(
    options: {
      label?: string;
      kind?: 'video' | 'audio';
      id?: string;
      settings?: MediaTrackSettings;
    } = {},
  ) {
    super();
    this.kind = options.kind ?? 'video';
    this.label = options.label ?? 'Caméra factice';
    this.id = options.id ?? `track-${Math.random().toString(36).slice(2)}`;
    this.settings = options.settings ?? {
      width: 640,
      height: 480,
      frameRate: 30,
      deviceId: 'cam-1',
    };
  }

  stop(): void {
    this.stopCalls += 1;
    this.readyState = 'ended';
  }

  getSettings(): MediaTrackSettings {
    return { ...this.settings };
  }

  emitEnded(): void {
    this.readyState = 'ended';
    this.dispatchEvent(new Event('ended'));
  }

  emitMute(): void {
    this.muted = true;
    this.dispatchEvent(new Event('mute'));
  }
}

export class FakeMediaStream {
  readonly tracks: FakeMediaStreamTrack[];

  constructor(tracks?: FakeMediaStreamTrack[]) {
    this.tracks = tracks ?? [new FakeMediaStreamTrack()];
  }

  getTracks(): FakeMediaStreamTrack[] {
    return [...this.tracks];
  }

  getVideoTracks(): FakeMediaStreamTrack[] {
    return this.tracks.filter((track) => track.kind === 'video');
  }

  getAudioTracks(): FakeMediaStreamTrack[] {
    return this.tracks.filter((track) => track.kind === 'audio');
  }
}

export function asMediaStream(stream: FakeMediaStream): MediaStream {
  return stream as unknown as MediaStream;
}

export interface FakeDeviceInput {
  deviceId: string;
  label?: string;
  groupId?: string;
  kind?: string;
}

export interface FakeMediaDevicesSetup {
  request?: (constraints: MediaStreamConstraints) => Promise<FakeMediaStream>;
  enumerate?: FakeDeviceInput[];
  isSecureContext?: boolean;
  withoutMediaDevices?: boolean;
}

/**
 * Installs a fake `navigator.mediaDevices` and secure-context flag for jsdom tests.
 * Call `restore()` in afterEach/finally.
 */
export function installFakeMediaDevices(setup: FakeMediaDevicesSetup = {}) {
  const calls: MediaStreamConstraints[] = [];
  let request =
    setup.request ?? (() => Promise.resolve(new FakeMediaStream([new FakeMediaStreamTrack()])));
  let devices = setup.enumerate ?? [
    { deviceId: 'cam-1', label: 'Caméra intégrée', groupId: 'group-1' },
  ];

  const getUserMedia = vi.fn((constraints: MediaStreamConstraints) => {
    calls.push(constraints);
    return request(constraints);
  });
  const enumerateDevices = vi.fn(async () =>
    devices.map(
      (device) =>
        ({
          deviceId: device.deviceId,
          label: device.label ?? '',
          groupId: device.groupId ?? '',
          kind: device.kind ?? 'videoinput',
          toJSON: () => ({}),
        }) as unknown as MediaDeviceInfo,
    ),
  );
  const fakeMediaDevices = { getUserMedia, enumerateDevices } as unknown as MediaDevices;

  const originalMediaDevices = Object.getOwnPropertyDescriptor(navigator, 'mediaDevices');
  const originalSecure = Object.getOwnPropertyDescriptor(globalThis, 'isSecureContext');
  Object.defineProperty(navigator, 'mediaDevices', {
    configurable: true,
    value: setup.withoutMediaDevices ? undefined : fakeMediaDevices,
  });
  Object.defineProperty(globalThis, 'isSecureContext', {
    configurable: true,
    value: setup.isSecureContext ?? true,
  });

  return {
    getUserMedia,
    enumerateDevices,
    calls,
    setRequest(next: (constraints: MediaStreamConstraints) => Promise<FakeMediaStream>) {
      request = next;
    },
    setDevices(next: FakeDeviceInput[]) {
      devices = next;
    },
    restore() {
      if (originalMediaDevices) {
        Object.defineProperty(navigator, 'mediaDevices', originalMediaDevices);
      } else {
        delete (navigator as unknown as Record<string, unknown>).mediaDevices;
      }
      if (originalSecure) {
        Object.defineProperty(globalThis, 'isSecureContext', originalSecure);
      } else {
        delete (globalThis as unknown as Record<string, unknown>).isSecureContext;
      }
    },
  };
}

/** Creates a manually-resolvable promise, e.g. to hold getUserMedia pending. */
export function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}
