import type { AppError, AppErrorCode } from '../domain/errors';
import { fr as copy } from './fr';

const cameraErrors: Partial<Record<AppErrorCode, string>> = copy.camera.errors;
const visionErrors: Partial<Record<AppErrorCode, string>> = copy.vision.errors;
const sessionErrors: Partial<Record<AppErrorCode, string>> = copy.sessionErrors;
const storageErrors: Partial<Record<AppErrorCode, string>> = copy.storageErrors;

export function cameraErrorMessage(code: AppErrorCode): string {
  return cameraErrors[code] ?? copy.camera.errors.CAMERA_UNKNOWN;
}

export function visionErrorMessage(code: AppErrorCode): string {
  return visionErrors[code] ?? copy.vision.errors.VISION_INFERENCE_FAILED;
}

export function storageErrorMessage(error: Pick<AppError, 'code'>): string {
  return storageErrors[error.code] ?? copy.storageErrors.STORAGE_WRITE_FAILED;
}

export function describeAppError(error: AppError, scope: 'camera' | 'vision'): string {
  return scope === 'camera' ? cameraErrorMessage(error.code) : visionErrorMessage(error.code);
}

export function sessionErrorMessage(error: AppError): string {
  const direct = sessionErrors[error.code];
  if (direct) return direct;
  if (error.code in cameraErrors) return cameraErrorMessage(error.code);
  if (error.code in visionErrors) return visionErrorMessage(error.code);
  if (error.code in storageErrors) return storageErrorMessage(error);
  return copy.sessionErrors.UNEXPECTED_ERROR;
}

export function sessionErrorMessageForCode(code: AppErrorCode): string {
  const direct = sessionErrors[code];
  if (direct) return direct;
  if (code in cameraErrors) return cameraErrorMessage(code);
  if (code in visionErrors) return visionErrorMessage(code);
  if (code in storageErrors) return storageErrorMessage({ code });
  return copy.sessionErrors.UNEXPECTED_ERROR;
}

export function appErrorMessage(error: AppError): string {
  return sessionErrorMessage(error);
}
