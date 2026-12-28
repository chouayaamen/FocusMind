import { afterEach, describe, expect, it, vi } from 'vitest';
import { IDBFactory } from 'fake-indexeddb';
import { IndexedDbPersistenceRepository } from '../adapters/indexeddb-repository';
import { PersistentSettingsStore } from './settings-store';
import type { SettingsRecord } from '../domain/persistence';
import { makeSessionRecord } from '../test/persistence-fixtures';

const NOW = new Date(2026, 11, 25, 12, 0, 0).getTime();
const repos: IndexedDbPersistenceRepository[] = [];

function track(repo: IndexedDbPersistenceRepository): IndexedDbPersistenceRepository {
  repos.push(repo);
  return repo;
}

afterEach(async () => {
  for (const repo of repos.splice(0)) await repo.close().catch(() => undefined);
});

describe('PersistentSettingsStore', () => {
  it('loads, validates and persists updates that survive a repository/store reload', async () => {
    const factory = new IDBFactory();
    let now = NOW;
    const repo1 = track(new IndexedDbPersistenceRepository({ indexedDB: factory, now: () => now }));
    await repo1.open();
    const store1 = new PersistentSettingsStore({ repository: repo1, now: () => now });
    await store1.load();
    expect(store1.getSettings().privacy.retentionDays).toBeNull();

    now = NOW + 1_000;
    store1.updateSettings({
      vision: { prolongedClosureMs: 2200 },
      privacy: { retentionDays: 30 },
      alerts: { volume: 0.35 },
    });
    expect(store1.getSettings().vision.prolongedClosureMs).toBe(2200);
    await store1.flush();
    await repo1.close();

    const repo2 = track(new IndexedDbPersistenceRepository({ indexedDB: factory, now: () => now }));
    await repo2.open();
    const onRepair = vi.fn();
    const store2 = new PersistentSettingsStore({
      repository: repo2,
      now: () => now,
      onRepair,
    });
    await store2.load();
    expect(store2.getSettings()).toMatchObject({
      vision: { prolongedClosureMs: 2200 },
      privacy: { retentionDays: 30 },
      alerts: { volume: 0.35 },
      updatedAt: NOW + 1_000,
    });
    expect(onRepair).not.toHaveBeenCalled();
  });

  it('repairs corrupted stored settings to defaults with a warning and leaves sessions untouched', async () => {
    const factory = new IDBFactory();
    const now = NOW;
    const repo = track(new IndexedDbPersistenceRepository({ indexedDB: factory, now: () => now }));
    await repo.open();
    await repo.putSession(makeSessionRecord({ id: 'sess-untouched' }));
    const bad: SettingsRecord = {
      key: 'app',
      schemaVersion: 1,
      updatedAt: NOW,
      settings: { foo: 'corrupted' } as never,
    };
    await repo.putSettings(bad);
    const onRepair = vi.fn();
    const store = new PersistentSettingsStore({ repository: repo, now: () => now, onRepair });
    await store.load();
    expect(store.getSettings()).toMatchObject({
      camera: { preferredDeviceId: null },
      privacy: { retentionDays: null },
      alerts: { audioEnabledByPreference: false },
      updatedAt: NOW,
    });
    expect(onRepair).toHaveBeenCalledTimes(1);
    expect(onRepair.mock.calls[0]?.[0]).toContain('defaults were restored');
    const repaired = await repo.getSettings();
    expect(repaired.settings.privacy.retentionDays).toBeNull();
    expect(repaired.settings.vision.prolongedClosureMs).toBe(1500);
    expect(await repo.getSession('sess-untouched')).not.toBeNull();
  });

  it('normalizes out-of-range stored values, warns and persists the repaired record', async () => {
    const factory = new IDBFactory();
    let now = NOW;
    const repo = track(new IndexedDbPersistenceRepository({ indexedDB: factory, now: () => now }));
    await repo.open();
    const valid = await repo.getSettings();
    const outOfRange: SettingsRecord = {
      ...valid,
      updatedAt: NOW,
      settings: {
        ...valid.settings,
        vision: { ...valid.settings.vision, prolongedClosureMs: 9999 },
        privacy: { retentionDays: 2 },
        updatedAt: NOW,
      },
    };
    await repo.putSettings(outOfRange);
    now = NOW + 5_000;
    const onRepair = vi.fn();
    const store = new PersistentSettingsStore({ repository: repo, now: () => now, onRepair });
    await store.load();
    expect(store.getSettings().vision.prolongedClosureMs).toBe(5000);
    expect(store.getSettings().privacy.retentionDays).toBe(7);
    expect(store.getSettings().updatedAt).toBe(NOW + 5_000);
    expect(onRepair).toHaveBeenCalledTimes(1);
    const persisted = await repo.getSettings();
    expect(persisted.settings.vision.prolongedClosureMs).toBe(5000);
    expect(persisted.settings.privacy.retentionDays).toBe(7);
    expect(persisted.updatedAt).toBe(NOW + 5_000);
  });

  it('upgrades the legacy 15 s worker startup timeout to the current default', async () => {
    const factory = new IDBFactory();
    let now = NOW;
    const repo = track(new IndexedDbPersistenceRepository({ indexedDB: factory, now: () => now }));
    await repo.open();
    const valid = await repo.getSettings();
    const legacy: SettingsRecord = {
      ...valid,
      updatedAt: NOW,
      settings: {
        ...valid.settings,
        vision: { ...valid.settings.vision, workerStartupTimeoutMs: 15000 },
        updatedAt: NOW,
      },
    };
    await repo.putSettings(legacy);
    now = NOW + 5_000;
    const onRepair = vi.fn();
    const store = new PersistentSettingsStore({ repository: repo, now: () => now, onRepair });
    await store.load();
    expect(store.getSettings().vision.workerStartupTimeoutMs).toBe(60000);
    expect(onRepair).toHaveBeenCalledTimes(1);
    const persisted = await repo.getSettings();
    expect(persisted.settings.vision.workerStartupTimeoutMs).toBe(60000);
  });

  it('reset() persists defaults and persistence failures are reported without losing memory state', async () => {
    const factory = new IDBFactory();
    const repo = track(new IndexedDbPersistenceRepository({ indexedDB: factory, now: () => NOW }));
    await repo.open();
    const onError = vi.fn();
    const store = new PersistentSettingsStore({ repository: repo, now: () => NOW, onError });
    await store.load();
    store.updateSettings({ privacy: { retentionDays: 90 }, alerts: { volume: 0.2 } });
    await store.flush();
    store.reset();
    await store.flush();
    expect(store.getSettings().privacy.retentionDays).toBeNull();
    expect((await repo.getSettings()).settings.alerts.volume).toBe(0.7);

    await repo.close();
    const updated = store.updateSettings({ privacy: { retentionDays: 30 } });
    expect(updated.privacy.retentionDays).toBe(30);
    await store.flush();
    expect(onError).toHaveBeenCalled();
    expect(onError.mock.calls[0]?.[0]).toMatchObject({ code: 'STORAGE_UNAVAILABLE' });
    expect(store.getSettings().privacy.retentionDays).toBe(30);
  });

  it('rejects load with a typed storage error and notifies onError when the repository read fails', async () => {
    const repo = track(new IndexedDbPersistenceRepository({ indexedDB: null }));
    const onError = vi.fn();
    const store = new PersistentSettingsStore({ repository: repo, onError, now: () => NOW });
    await expect(store.load()).rejects.toMatchObject({ code: 'STORAGE_UNAVAILABLE' });
    expect(onError).toHaveBeenCalled();
    expect(store.getSettings().privacy.retentionDays).toBeNull();
  });
});
