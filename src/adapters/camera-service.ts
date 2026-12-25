import type { CameraDeviceInfo, CameraService, CameraStatus } from '../domain/camera';
import { createAppError, mapCameraError, type AppError, type AppErrorCode } from '../domain/errors';

type CameraListener = (status: CameraStatus) => void;

export interface BrowserCameraServiceOptions {
  /** Test seam; defaults to `navigator.mediaDevices` resolved lazily. */
  getMediaDevices?: () => MediaDevices | undefined;
  /** Test seam; defaults to `globalThis.isSecureContext`. */
  isSecureContext?: () => boolean;
}

const DEFAULT_VIDEO_CONSTRAINTS: MediaTrackConstraints = {
  width: { ideal: 640 },
  height: { ideal: 480 },
};

function defaultMediaDevices(): MediaDevices | undefined {
  if (typeof navigator === 'undefined') return undefined;
  return navigator.mediaDevices;
}

function defaultIsSecureContext(): boolean {
  return typeof globalThis !== 'undefined' && globalThis.isSecureContext === true;
}

function stopStream(stream: MediaStream | null): void {
  if (!stream) return;
  for (const track of stream.getTracks()) {
    try {
      track.stop();
    } catch {
      // Stopping an already-ended track must never throw into the UI.
    }
  }
}

/**
 * Browser adapter around `navigator.mediaDevices.getUserMedia` (ARCHITECTURE §4.1, §5.1).
 * - Permission is requested only when `start()` is called from an explicit user action.
 * - One video stream at a time (video-only, 640×480 ideal); no recording, no frame storage.
 * - Every exit path (stop, track ended/mute, newer request, failure) stops all tracks.
 */
export class BrowserCameraService implements CameraService {
  private readonly getMediaDevices: () => MediaDevices | undefined;
  private readonly isSecureContext: () => boolean;
  private status: CameraStatus = { phase: 'idle' };
  private readonly listeners = new Set<CameraListener>();
  private requestSeq = 0;
  private activeStream: MediaStream | null = null;
  private detachTrackListeners: (() => void) | null = null;

  constructor(options: BrowserCameraServiceOptions = {}) {
    this.getMediaDevices = options.getMediaDevices ?? defaultMediaDevices;
    this.isSecureContext = options.isSecureContext ?? defaultIsSecureContext;
  }

  getStatus(): CameraStatus {
    return this.status;
  }

  isSupported(): boolean {
    if (!this.isSecureContext()) return false;
    const mediaDevices = this.getMediaDevices();
    return typeof mediaDevices?.getUserMedia === 'function';
  }

  subscribe(listener: CameraListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  async listDevices(): Promise<CameraDeviceInfo[]> {
    const mediaDevices = this.getMediaDevices();
    if (!mediaDevices || typeof mediaDevices.enumerateDevices !== 'function') return [];
    try {
      const devices = await mediaDevices.enumerateDevices();
      return devices
        .filter((device) => device.kind === 'videoinput')
        .map((device) => ({
          deviceId: device.deviceId,
          label: device.label ?? '',
          hasLabel: Boolean(device.label),
          groupId: device.groupId ?? '',
        }));
    } catch {
      return [];
    }
  }

  async start(deviceId?: string | null): Promise<CameraStatus & { phase: 'active' }> {
    const mediaDevices = this.getMediaDevices();
    if (!this.isSupported() || !mediaDevices) {
      const insecure = !this.isSecureContext();
      const error: AppError = createAppError(
        insecure ? 'CAMERA_INSECURE_CONTEXT' : 'CAMERA_NOT_SUPPORTED',
        insecure
          ? 'Camera access requires a secure context (HTTPS or localhost).'
          : 'Camera capture is not supported in this browser.',
        false,
      );
      this.setStatus({ phase: 'error', error });
      throw error;
    }

    // Only one active monitoring stream: release any previous stream without notifying.
    this.releaseStream();
    const seq = ++this.requestSeq;
    this.setStatus({ phase: 'requesting' });

    const video: MediaTrackConstraints = deviceId
      ? { ...DEFAULT_VIDEO_CONSTRAINTS, deviceId: { exact: deviceId } }
      : { ...DEFAULT_VIDEO_CONSTRAINTS };
    const constraints: MediaStreamConstraints = { audio: false, video };

    let stream: MediaStream;
    try {
      stream = await mediaDevices.getUserMedia(constraints);
    } catch (cause) {
      if (seq !== this.requestSeq) {
        throw createAppError('CAMERA_ABORTED', 'The camera request was cancelled.', true);
      }
      const error = mapCameraError(cause);
      this.setStatus({ phase: 'error', error });
      throw error;
    }

    if (seq !== this.requestSeq) {
      // stop() or a newer start() superseded this request while permission was pending.
      stopStream(stream);
      throw createAppError('CAMERA_ABORTED', 'The camera request was cancelled.', true);
    }

    const track = stream.getVideoTracks()[0];
    if (!track) {
      stopStream(stream);
      const error = createAppError(
        'CAMERA_NOT_SUPPORTED',
        'The camera stream does not contain a video track.',
        true,
      );
      this.setStatus({ phase: 'error', error });
      throw error;
    }

    // Defensive: audio was not requested, but never keep any other track alive.
    for (const other of stream.getTracks()) {
      if (other !== track) {
        try {
          other.stop();
        } catch {
          // ignore
        }
      }
    }

    this.activeStream = stream;
    const onTrackLost = () => this.handleTrackLost(stream);
    track.addEventListener('ended', onTrackLost);
    track.addEventListener('mute', onTrackLost);
    this.detachTrackListeners = () => {
      track.removeEventListener('ended', onTrackLost);
      track.removeEventListener('mute', onTrackLost);
    };

    const settings = typeof track.getSettings === 'function' ? safeGetSettings(track) : {};
    const active: CameraStatus & { phase: 'active' } = {
      phase: 'active',
      stream,
      track,
      deviceLabel: track.label ?? '',
      settings,
    };
    this.setStatus(active);
    return active;
  }

  async stop(): Promise<void> {
    if (this.status.phase === 'idle' || this.status.phase === 'stopped') {
      return;
    }
    // Invalidate any pending request; a late getUserMedia resolution will stop its tracks.
    this.requestSeq += 1;
    this.releaseStream();
    this.setStatus({ phase: 'stopped' });
  }

  async attachPreview(video: HTMLVideoElement, stream: MediaStream): Promise<void> {
    video.muted = true;
    video.playsInline = true;
    video.srcObject = stream;
    try {
      const playResult = video.play();
      if (playResult && typeof playResult.then === 'function') {
        await playResult.catch(() => undefined);
      }
    } catch {
      // Autoplay rejection must not tear down monitoring; the next frame renders normally.
    }
  }

  private handleTrackLost(stream: MediaStream): void {
    if (
      this.status.phase !== 'active' ||
      this.status.stream !== stream ||
      this.activeStream !== stream
    ) {
      return;
    }
    this.requestSeq += 1;
    this.releaseStream();
    const error = createAppError(
      'CAMERA_TRACK_ENDED',
      'The camera track ended or was interrupted (device unplugged, permission revoked or busy).',
      true,
    );
    this.setStatus({ phase: 'error', error });
  }

  private releaseStream(): void {
    this.detachTrackListeners?.();
    this.detachTrackListeners = null;
    const stream = this.activeStream;
    this.activeStream = null;
    stopStream(stream);
  }

  private setStatus(next: CameraStatus): void {
    this.status = next;
    for (const listener of [...this.listeners]) {
      listener(next);
    }
  }
}

function safeGetSettings(track: MediaStreamTrack): MediaTrackSettings {
  try {
    return track.getSettings();
  } catch {
    return {};
  }
}

export const CAMERA_ERROR_CODES: readonly AppErrorCode[] = [
  'CAMERA_INSECURE_CONTEXT',
  'CAMERA_NOT_SUPPORTED',
  'CAMERA_PERMISSION_DENIED',
  'CAMERA_NOT_FOUND',
  'CAMERA_BUSY_OR_UNREADABLE',
  'CAMERA_CONSTRAINTS_UNSATISFIED',
  'CAMERA_TRACK_ENDED',
  'CAMERA_ABORTED',
  'CAMERA_INVALID_STATE',
  'CAMERA_UNKNOWN',
];
