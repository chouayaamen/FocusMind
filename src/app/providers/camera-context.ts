import { createContext, useContext } from 'react';
import type { CameraDeviceInfo, CameraStatus } from '../../domain/camera';

export interface CameraContextValue {
  status: CameraStatus;
  devices: CameraDeviceInfo[];
  isSupported: boolean;
  startCamera: (deviceId?: string | null) => Promise<boolean>;
  stopCamera: () => Promise<void>;
  refreshDevices: () => Promise<void>;
  attachPreview: (video: HTMLVideoElement, stream: MediaStream) => Promise<void>;
  subscribe: (listener: (status: CameraStatus) => void) => () => void;
}

export const CameraContext = createContext<CameraContextValue | null>(null);

export function useCamera(): CameraContextValue {
  const value = useContext(CameraContext);
  if (!value) {
    throw new Error('useCamera must be used inside a CameraProvider.');
  }
  return value;
}
