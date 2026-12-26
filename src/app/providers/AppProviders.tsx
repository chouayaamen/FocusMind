import { useState, type ReactNode } from 'react';
import { BrowserCameraService } from '../../adapters/camera-service';
import { IndexedDbPersistenceRepository } from '../../adapters/indexeddb-repository';
import { AlertManager } from '../../application/alert-manager';
import { WebAudioService, type AudioService } from '../../application/audio-service';
import { PrivacyService } from '../../application/privacy-service';
import { SessionManager, type SessionManagerOptions } from '../../application/session-manager';
import { createBrowserSessionLock, type SessionLock } from '../../application/session-lock';
import { PersistentSettingsStore, type SettingsStore } from '../../application/settings-store';
import type { CameraService } from '../../domain/camera';
import type { PersistenceRepository } from '../../domain/persistence';
import { CameraProvider } from './CameraProvider';
import { userDbName } from '../../lib/user-db';
import { AppServicesPresentContext } from './app-services-context';
import { DataChangeBus } from './persistence-context';
import { PersistenceProvider } from './PersistenceProvider';
import { SessionProvider } from './SessionProvider';
import { SettingsProvider } from './SettingsProvider';

export interface AppProvidersProps {
  children: ReactNode;
  /** Authenticated account id; namespaces local IndexedDB per user (PRIVACY_ARCHITECTURE §3). */
  userId?: string | null;
  cameraService?: CameraService;
  settingsStore?: SettingsStore;
  audioService?: AudioService;
  createVisionClient?: SessionManagerOptions['createVisionClient'];
  repository?: PersistenceRepository;
  privacyService?: PrivacyService;
  sessionLock?: SessionLock;
  now?: () => number;
  monotonicNow?: () => number;
  idFactory?: () => string;
}

interface AppServices {
  camera: CameraService;
  store: SettingsStore;
  audio: AudioService;
  repository: PersistenceRepository;
  privacy: PrivacyService;
  manager: SessionManager;
  bus: DataChangeBus;
  now: () => number;
  resolveInitGate: () => void;
}

/**
 * Creates app-lifetime services once: camera adapter, IndexedDB repository (or injected fake),
 * persistent settings store (or injected store), privacy service, synchronized Web Audio,
 * AlertManager, cross-tab session lock and SessionManager. Tests may inject fakes.
 */
export function AppProviders({
  children,
  userId,
  cameraService,
  settingsStore,
  audioService,
  createVisionClient,
  repository,
  privacyService,
  sessionLock,
  now,
  monotonicNow,
  idFactory,
}: AppProvidersProps) {
  const [services] = useState<AppServices>(() => {
    const nowFn = now ?? (() => Date.now());
    const bus = new DataChangeBus();
    let resolveGate!: () => void;
    const gate = new Promise<void>((resolve) => {
      resolveGate = resolve;
    });
    let gateResolved = false;
    const resolveInitGate = () => {
      if (gateResolved) return;
      gateResolved = true;
      resolveGate();
    };
    const camera = cameraService ?? new BrowserCameraService();
    // Per-account local history: one IndexedDB database per authenticated user.
    const dbName = userId ? userDbName(userId) : undefined;
    const repo =
      repository ??
      new IndexedDbPersistenceRepository({ now: nowFn, ...(dbName ? { dbName } : {}) });
    const store = settingsStore ?? new PersistentSettingsStore({ repository: repo, now: nowFn });
    const audio = audioService ?? new WebAudioService();
    const privacy = privacyService ?? new PrivacyService({ repository: repo, now: nowFn });
    const lock = sessionLock ?? createBrowserSessionLock();
    const manager = new SessionManager({
      camera,
      alertManager: new AlertManager({ audio, now }),
      getSettings: () => store.getSettings(),
      createVisionClient,
      now,
      monotonicNow,
      idFactory,
      repository: repo,
      lock,
      waitForPersistenceInit: () => gate,
      onSessionFinalized: async () => {
        try {
          await privacy.applyRetention({
            retentionDays: store.getSettings().privacy.retentionDays,
          });
        } catch {
          // Retention pruning failure must not affect the completed session; storage status shows errors.
        }
        bus.emit();
      },
    });
    return {
      camera,
      store,
      audio,
      repository: repo,
      privacy,
      manager,
      bus,
      now: nowFn,
      resolveInitGate,
    };
  });

  return (
    <AppServicesPresentContext.Provider value={true}>
      <PersistenceProvider
        repository={services.repository}
        privacy={services.privacy}
        store={services.store}
        manager={services.manager}
        bus={services.bus}
        now={services.now}
        onInitialAttempted={services.resolveInitGate}
      >
        <CameraProvider service={services.camera}>
          <SettingsProvider store={services.store}>
            <SessionProvider manager={services.manager} audioService={services.audio}>
              {children}
            </SessionProvider>
          </SettingsProvider>
        </CameraProvider>
      </PersistenceProvider>
    </AppServicesPresentContext.Provider>
  );
}
