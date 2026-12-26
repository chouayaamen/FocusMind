import { afterEach, describe, expect, it } from 'vitest';
import { IDBFactory } from 'fake-indexeddb';
import { IndexedDbPersistenceRepository } from '../adapters/indexeddb-repository';
import { PrivacyService, exportFilename, serializeExportBundle } from './privacy-service';
import { FORBIDDEN_MEDIA_KEYS, findForbiddenMediaKey } from '../domain/persistence';
import { makeAlertRecord, makeEventRecord, makeSessionRecord } from '../test/persistence-fixtures';

const NOW = new Date(2026, 11, 25, 14, 5, 9).getTime();
const DAY = 86_400_000;
const repos: IndexedDbPersistenceRepository[] = [];

async function setup(now: () => number = () => NOW) {
  const factory = new IDBFactory();
  const repository = new IndexedDbPersistenceRepository({ indexedDB: factory, now });
  repos.push(repository);
  await repository.open();
  const privacy = new PrivacyService({ repository, now, appVersion: '2.0.0' });
  return { repository, privacy };
}

afterEach(async () => {
  for (const repo of repos.splice(0)) await repo.close().catch(() => undefined);
});

describe('PrivacyService — local JSON export v1', () => {
  it('builds a local timestamped filename', () => {
    expect(exportFilename(new Date(2026, 0, 5, 7, 8, 9).getTime())).toBe(
      'focusmind-export-20260105-070809.json',
    );
  });

  it('builds a complete readable ExportBundleV1 with no media fields and no network', async () => {
    const { repository, privacy } = await setup();
    const event = makeEventRecord('phone_detected', {
      id: 'evt-export',
      sessionId: 'sess-export',
      startedAt: NOW - 60_000,
      endedAt: NOW - 58_000,
    });
    const alert = makeAlertRecord({
      id: 'alert-export',
      sessionId: 'sess-export',
      eventId: event.id,
      triggeredAt: NOW - 58_000,
    });
    const session = makeSessionRecord(
      {
        id: 'sess-export',
        draft: { subject: 'Mathématiques', objective: 'Réviser', plannedDurationMin: 25 },
        createdAt: NOW - 60_000,
        activeMs: 60_000,
      },
      { events: [event], alerts: [alert] },
    );
    await repository.commitCheckpoint(session, [event], [alert]);
    const settings = await repository.getSettings();
    await repository.putSettings({
      ...settings,
      updatedAt: NOW,
      settings: { ...settings.settings, privacy: { retentionDays: 30 } },
    });

    const result = await privacy.buildExport();
    expect(result.filename).toBe('focusmind-export-20261225-140509.json');
    expect(result.bundle.exportFormat).toBe('focusmind-export');
    expect(result.bundle.exportVersion).toBe(1);
    expect(result.bundle.exportedAt).toBe(NOW);
    expect(result.bundle.appVersion).toBe('2.0.0');
    expect(result.bundle.dbSchemaVersion).toBe(1);
    expect(result.bundle.settings.privacy.retentionDays).toBe(30);
    expect(result.bundle.sessions).toHaveLength(1);
    expect(result.bundle.sessions[0]).toMatchObject({
      id: 'sess-export',
      draft: { subject: 'Mathématiques', objective: 'Réviser' },
    });
    expect(result.bundle.sessions[0]?.events).toHaveLength(1);
    expect(result.bundle.sessions[0]?.alerts).toHaveLength(1);
    expect(result.blob.type).toBe('application/json');

    const text = await result.blob.text();
    expect(text).toBe(serializeExportBundle(result.bundle));
    const parsed = JSON.parse(text);
    expect(parsed).toEqual(result.bundle);
    expect(findForbiddenMediaKey(parsed)).toBeNull();

    const exported = await privacy.exportAll();
    expect(exported.filename).toBe(result.filename);
    expect(exported.blob).toBeInstanceOf(Blob);
    expect('importData' in privacy).toBe(false);
  });

  it('maps failing exports to EXPORT_FAILED without leaking raw errors', async () => {
    const { repository, privacy } = await setup();
    await repository.close();
    await expect(privacy.buildExport()).rejects.toMatchObject({
      code: 'EXPORT_FAILED',
      recoverable: true,
    });
  });

  it('forbidden media key list covers blobs, frames, landmarks and embeddings', () => {
    expect(FORBIDDEN_MEDIA_KEYS).toEqual(
      expect.arrayContaining([
        'image',
        'frame',
        'video',
        'audio',
        'blob',
        'blobData',
        'landmarks',
        'embedding',
        'blendshapes',
      ]),
    );
  });
});

describe('PrivacyService — deletion and retention', () => {
  it('deletes one session with its events/alerts, preserves other sessions/settings, and rejects active sessions', async () => {
    const { repository, privacy } = await setup();
    const done = makeSessionRecord({ id: 'sess-done' });
    const event = makeEventRecord('phone_detected', { id: 'evt-done', sessionId: 'sess-done' });
    const alert = makeAlertRecord({
      id: 'alert-done',
      sessionId: 'sess-done',
      eventId: 'evt-done',
    });
    const active = makeSessionRecord({
      id: 'sess-active',
      state: 'active',
      endedAt: null,
      endReason: null,
    });
    await repository.commitCheckpoint(done, [event], [alert]);
    await repository.putSession(active);
    const settings = await repository.getSettings();
    await repository.putSettings({
      ...settings,
      settings: { ...settings.settings, privacy: { retentionDays: 90 } },
    });

    await expect(privacy.deleteSession('sess-active')).rejects.toMatchObject({
      code: 'SESSION_INVALID_TRANSITION',
    });
    await privacy.deleteSession('sess-done');
    expect(await repository.getSession('sess-done')).toBeNull();
    expect(await repository.listEventsBySession('sess-done')).toEqual([]);
    expect(await repository.listAlertsBySession('sess-done')).toEqual([]);
    expect((await repository.getSettings()).settings.privacy.retentionDays).toBe(90);
    expect(await repository.getSession('sess-active')).not.toBeNull();
  });

  it('deletes all local data and resets settings/meta via the repository', async () => {
    const { repository, privacy } = await setup();
    await repository.putSession(makeSessionRecord({ id: 'sess-all' }));
    const settings = await repository.getSettings();
    await repository.putSettings({
      ...settings,
      settings: { ...settings.settings, privacy: { retentionDays: 30 } },
    });
    await privacy.deleteAll();
    expect(await repository.listSessions()).toEqual([]);
    expect((await repository.getSettings()).settings.privacy.retentionDays).toBeNull();
    expect((await repository.getMeta()).schemaVersion).toBe(1);
  });

  it('applies retention only when configured (default null keeps everything) and prunes old closed sessions', async () => {
    const { repository, privacy } = await setup();
    const old = makeSessionRecord({
      id: 'old',
      createdAt: NOW - 20 * DAY,
      endedAt: NOW - 8 * DAY,
      activeMs: 60_000,
    });
    const recent = makeSessionRecord({
      id: 'recent',
      createdAt: NOW - 5 * DAY,
      endedAt: NOW - 2 * DAY,
      activeMs: 60_000,
    });
    const nonTerminal = makeSessionRecord({
      id: 'paused',
      state: 'paused',
      createdAt: NOW - 30 * DAY,
      endedAt: null,
      endReason: null,
      activeMs: 60_000,
    });
    for (const session of [old, recent, nonTerminal]) {
      const event = makeEventRecord('phone_detected', {
        id: `evt-${session.id}`,
        sessionId: session.id,
      });
      const alert = makeAlertRecord({
        id: `alert-${session.id}`,
        sessionId: session.id,
        eventId: event.id,
      });
      await repository.commitCheckpoint(session, [event], [alert]);
    }

    const disabled = await privacy.applyRetention();
    expect(disabled).toEqual({ retentionDays: null, cutoff: null, deletedSessionIds: [] });
    expect(await repository.getSession('old')).not.toBeNull();

    const settings = await repository.getSettings();
    await repository.putSettings({
      ...settings,
      settings: { ...settings.settings, privacy: { retentionDays: 7 } },
    });
    const pruned = await privacy.applyRetention();
    expect(pruned.retentionDays).toBe(7);
    expect(pruned.cutoff).toBe(NOW - 7 * DAY);
    expect(pruned.deletedSessionIds).toEqual(['old']);
    expect(await repository.getSession('old')).toBeNull();
    expect(await repository.listEventsBySession('old')).toEqual([]);
    expect(await repository.listAlertsBySession('old')).toEqual([]);
    expect(await repository.getSession('recent')).not.toBeNull();
    expect(await repository.getSession('paused')).not.toBeNull();

    // Explicit override wins over the stored setting; values below 7 are clamped to 7 days.
    const override = await privacy.applyRetention({ retentionDays: 3, now: NOW + 10 * DAY });
    expect(override.retentionDays).toBe(7);
    expect(override.cutoff).toBe(NOW + 3 * DAY);
    expect(override.deletedSessionIds).toEqual(['recent']);

    const invalid = await privacy.applyRetention({ retentionDays: Number.NaN });
    expect(invalid).toEqual({ retentionDays: null, cutoff: null, deletedSessionIds: [] });
  });

  it('fails with a typed storage error when the repository is unavailable', async () => {
    const { repository, privacy } = await setup();
    await repository.putSession(makeSessionRecord({ id: 'sess-x' }));
    await repository.close();
    await expect(privacy.deleteSession('sess-x')).rejects.toMatchObject({
      code: 'STORAGE_UNAVAILABLE',
    });
    await expect(privacy.deleteAll()).rejects.toMatchObject({ code: 'STORAGE_UNAVAILABLE' });
    await expect(privacy.applyRetention()).rejects.toMatchObject({ code: 'STORAGE_UNAVAILABLE' });
  });
});
