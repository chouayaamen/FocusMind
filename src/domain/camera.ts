import type { AppError } from './errors';

export interface CameraDeviceInfo {
  deviceId: string;
  label: string;
  hasLabel: boolean;
  groupId: string;
}

export type CameraStatus =
  | { phase: 'idle' }
  | { phase: 'requesting' }
  | {
      phase: 'active';
      stream: MediaStream;
      track: MediaStreamTrack;
      deviceLabel: string;
      settings: MediaTrackSettings;
    }
  | { phase: 'stopped' }
  | { phase: 'error'; error: AppError };

/**
 * Camera lifecycle adapter contract (ARCHITECTURE §4.1). One active camera at a time.
 * Implementations must not request permission on construction and must release every
 * MediaStreamTrack immediately on stop, track loss or fatal error.
 */
export interface CameraService {
  getStatus(): CameraStatus;
  /** Secure context + mediaDevices.getUserMedia availability. */
  isSupported(): boolean;
  listDevices(): Promise<CameraDeviceInfo[]>;
  /** Must be invoked from an explicit user action. Starts a video-only 640×480 (ideal) stream. */
  start(deviceId?: string | null): Promise<CameraStatus & { phase: 'active' }>;
  /** Stops all tracks immediately; idempotent. */
  stop(): Promise<void>;
  subscribe(listener: (status: CameraStatus) => void): () => void;
  /** Binds a stream to the preview element (muted, inline, best-effort play). */
  attachPreview(video: HTMLVideoElement, stream: MediaStream): Promise<void>;
}
