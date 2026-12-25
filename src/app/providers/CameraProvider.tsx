import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { BrowserCameraService } from '../../adapters/camera-service';
import type { CameraDeviceInfo, CameraService, CameraStatus } from '../../domain/camera';
import { CameraContext, type CameraContextValue } from './camera-context';

interface CameraProviderProps {
  children: ReactNode;
  /** Optional injected service for tests; defaults to the browser adapter. */
  service?: CameraService;
}

/**
 * Application-level camera owner. One service instance for the app lifetime; the live
 * status is shared with the shell (global active indicator + stop button) and pages.
 */
export function CameraProvider({ children, service }: CameraProviderProps) {
  const [camera] = useState<CameraService>(() => service ?? new BrowserCameraService());
  const [status, setStatus] = useState<CameraStatus>(() => camera.getStatus());
  const [devices, setDevices] = useState<CameraDeviceInfo[]>([]);
  const [isSupported] = useState(() => camera.isSupported());
  const mountedRef = useRef(true);

  const refreshDevices = useCallback(async () => {
    const list = await camera.listDevices();
    if (mountedRef.current) setDevices(list);
  }, [camera]);

  useEffect(() => {
    mountedRef.current = true;
    const unsubscribe = camera.subscribe((next) => {
      if (mountedRef.current) setStatus(next);
    });
    void camera.listDevices().then((list) => {
      if (mountedRef.current) setDevices(list);
    });
    const onPageHide = () => {
      void camera.stop();
    };
    window.addEventListener('pagehide', onPageHide);
    return () => {
      mountedRef.current = false;
      unsubscribe();
      window.removeEventListener('pagehide', onPageHide);
      // Leaving the app (or unmounting the provider) must never leave the camera on.
      void camera.stop();
    };
  }, [camera]);

  const startCamera = useCallback(
    async (deviceId?: string | null) => {
      try {
        await camera.start(deviceId);
        // Re-enumerate after permission is granted so labels become available.
        const list = await camera.listDevices();
        if (mountedRef.current) setDevices(list);
        return true;
      } catch {
        // The service already published a precise error status when relevant; cancellations
        // (stop while requesting) intentionally do not surface an error.
        return false;
      }
    },
    [camera],
  );

  const stopCamera = useCallback(async () => {
    await camera.stop();
  }, [camera]);

  const attachPreview = useCallback(
    async (video: HTMLVideoElement, stream: MediaStream) => {
      await camera.attachPreview(video, stream);
    },
    [camera],
  );

  const subscribe = useCallback(
    (listener: (next: CameraStatus) => void) => camera.subscribe(listener),
    [camera],
  );

  const value = useMemo<CameraContextValue>(
    () => ({
      status,
      devices,
      isSupported,
      startCamera,
      stopCamera,
      refreshDevices,
      attachPreview,
      subscribe,
    }),
    [
      status,
      devices,
      isSupported,
      startCamera,
      stopCamera,
      refreshDevices,
      attachPreview,
      subscribe,
    ],
  );

  return <CameraContext.Provider value={value}>{children}</CameraContext.Provider>;
}
