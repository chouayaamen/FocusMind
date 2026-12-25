export type AppErrorCode =
  // camera
  | 'CAMERA_INSECURE_CONTEXT'
  | 'CAMERA_NOT_SUPPORTED'
  | 'CAMERA_PERMISSION_DENIED'
  | 'CAMERA_NOT_FOUND'
  | 'CAMERA_BUSY_OR_UNREADABLE'
  | 'CAMERA_CONSTRAINTS_UNSATISFIED'
  | 'CAMERA_TRACK_ENDED'
  | 'CAMERA_ABORTED'
  | 'CAMERA_INVALID_STATE'
  | 'CAMERA_UNKNOWN'
  // vision/worker
  | 'VISION_WORKER_START_FAILED'
  | 'VISION_WORKER_TIMEOUT'
  | 'VISION_WORKER_CRASHED'
  | 'VISION_WORKER_NOT_READY'
  | 'VISION_WORKER_INVALID_STATE'
  | 'VISION_WORKER_START_CANCELLED'
  | 'VISION_WORKER_PROTOCOL_ERROR'
  | 'VISION_WORKER_SHUTDOWN_TIMEOUT'
  | 'VISION_MODEL_UNAVAILABLE'
  | 'VISION_MODEL_LOAD_FAILED'
  | 'VISION_MODEL_INVALID'
  | 'VISION_FRAME_FAILED'
  | 'VISION_INFERENCE_FAILED'
  | 'VISION_ASSET_NETWORK_BLOCKED'
  // persistence/domain
  | 'STORAGE_UNAVAILABLE'
  | 'STORAGE_OPEN_FAILED'
  | 'STORAGE_MIGRATION_FAILED'
  | 'STORAGE_QUOTA_EXCEEDED'
  | 'STORAGE_WRITE_FAILED'
  | 'STORAGE_READ_FAILED'
  | 'STORAGE_DELETE_FAILED'
  | 'EXPORT_FAILED'
  | 'SESSION_INVALID_DRAFT'
  | 'SESSION_INVALID_TRANSITION'
  | 'SESSION_ALREADY_ACTIVE'
  | 'SESSION_LOCKED_BY_OTHER_TAB'
  | 'SESSION_VIDEO_UNAVAILABLE'
  | 'SESSION_INTERRUPTED_RECOVERED'
  | 'AUDIO_NOT_UNLOCKED'
  | 'ASSET_LOAD_FAILED'
  | 'NETWORK_BLOCKED'
  | 'UNEXPECTED_ERROR';

export interface AppError {
  code: AppErrorCode;
  message: string;
  recoverable: boolean;
  causeName?: string;
  context?: Record<string, string | number | boolean>;
}

function errorName(error: unknown): string {
  if (error && typeof error === 'object' && 'name' in error) {
    return String((error as { name?: unknown }).name ?? 'Error');
  }
  return 'Error';
}

function errorMessage(error: unknown): string {
  if (error && typeof error === 'object' && 'message' in error) {
    return String((error as { message?: unknown }).message ?? '');
  }
  return String(error ?? '');
}

export function createAppError(
  code: AppErrorCode,
  message: string,
  recoverable: boolean,
  extra?: Pick<AppError, 'causeName' | 'context'>,
): AppError {
  return { code, message, recoverable, ...extra };
}

export function mapCameraError(error: unknown): AppError {
  const causeName = errorName(error);
  const detail = errorMessage(error);
  const base = { causeName, ...(detail ? { context: { detail: detail.slice(0, 200) } } : {}) };
  switch (causeName) {
    case 'NotAllowedError':
      return createAppError(
        'CAMERA_PERMISSION_DENIED',
        'Camera permission was denied or blocked by the browser.',
        true,
        base,
      );
    case 'NotFoundError':
      return createAppError(
        'CAMERA_NOT_FOUND',
        'No camera matching the request was found.',
        true,
        base,
      );
    case 'NotReadableError':
      return createAppError(
        'CAMERA_BUSY_OR_UNREADABLE',
        'The camera is in use or could not be read by the browser.',
        true,
        base,
      );
    case 'OverconstrainedError':
      return createAppError(
        'CAMERA_CONSTRAINTS_UNSATISFIED',
        'The requested camera constraints could not be satisfied.',
        true,
        base,
      );
    case 'SecurityError':
      return createAppError(
        'CAMERA_INSECURE_CONTEXT',
        'Camera access is unavailable in this context (secure context required).',
        false,
        base,
      );
    case 'AbortError':
      return createAppError('CAMERA_ABORTED', 'The camera request was aborted.', true, base);
    case 'InvalidStateError':
      return createAppError('CAMERA_INVALID_STATE', 'The page is not fully active.', true, base);
    case 'NotSupportedError':
      return createAppError(
        'CAMERA_NOT_SUPPORTED',
        'Camera capture is not supported in this browser/context.',
        false,
        base,
      );
    case 'TypeError':
      return createAppError(
        'CAMERA_NOT_SUPPORTED',
        'Invalid camera request or insecure context (camera API unavailable).',
        false,
        base,
      );
    default:
      return createAppError('CAMERA_UNKNOWN', 'Camera error.', true, base);
  }
}

export function toAppError(
  error: unknown,
  fallbackCode: AppErrorCode = 'UNEXPECTED_ERROR',
): AppError {
  if (
    error &&
    typeof error === 'object' &&
    'code' in error &&
    'message' in error &&
    'recoverable' in error
  ) {
    return error as AppError;
  }
  const name = errorName(error);
  const message = errorMessage(error) || 'Unexpected error';
  if (name === 'NotReadableError' || name === 'NotFoundError' || name === 'NotAllowedError') {
    return mapCameraError(error);
  }
  return createAppError(fallbackCode, message, true, { causeName: name });
}
