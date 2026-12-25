import { useEffect, useRef, type ReactNode } from 'react';
import type { AudioService } from '../../application/audio-service';
import type { SessionManager } from '../../application/session-manager';
import { AlertHost } from '../../components/alerts/AlertHost';
import { AudioServiceContext, SessionManagerContext } from './session-context';

interface SessionProviderProps {
  manager: SessionManager;
  audioService: AudioService;
  children: ReactNode;
}

/**
 * App-level session runtime host: provides the SessionManager, keeps the hidden sampling
 * video mounted across pages/routes, forwards tab-visibility changes (auto-pause) and hosts
 * global visual alerts. `attachRuntime()` makes mount/cleanup safe under React StrictMode.
 */
export function SessionProvider({ manager, audioService, children }: SessionProviderProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    manager.attachRuntime();
    manager.setSamplingVideo(videoRef.current);
    const onVisibility = () => {
      manager.handleVisibilityChange(document.visibilityState === 'hidden');
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      manager.setSamplingVideo(null);
      manager.dispose();
    };
  }, [manager]);

  return (
    <SessionManagerContext.Provider value={manager}>
      <AudioServiceContext.Provider value={audioService}>
        {children}
        <video
          ref={videoRef}
          data-testid="sampling-video"
          className="sr-only"
          aria-hidden="true"
          tabIndex={-1}
          muted
          playsInline
        />
        <AlertHost />
      </AudioServiceContext.Provider>
    </SessionManagerContext.Provider>
  );
}
