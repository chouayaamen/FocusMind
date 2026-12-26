import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { IDBFactory } from 'fake-indexeddb';
import { AppRoutes } from '../app/router';
import { IndexedDbPersistenceRepository } from '../adapters/indexeddb-repository';
import { InMemorySettingsStore } from '../application/settings-store';
import type { AppSettingsInput } from '../domain/settings';
import { copy } from '../i18n';
import { renderWithRouter } from '../test/test-utils';
import { makeAlertRecord, makeEventRecord, makeSessionRecord } from '../test/persistence-fixtures';
import { FakeAudioService, FakeCameraService, FakeVisionClient } from '../test/session-fakes';

const text = copy.pages.settings;

async function renderSettings(
  options: { audio?: FakeAudioService; settings?: AppSettingsInput } = {},
) {
  const audio = options.audio ?? new FakeAudioService(false);
  const store = new InMemorySettingsStore({
    initial: options.settings,
    now: () => 1_700_000_000_000,
  });
  renderWithRouter(<AppRoutes />, ['/settings'], { settingsStore: store, audioService: audio });
  await screen.findByRole('heading', { level: 1, name: text.title });
  const user = userEvent.setup();
  return { audio, store, user };
}

describe('SettingsPage — persisted rules and local data controls', () => {
  it('shows active experimental rules, default values and scoped demo previews only for future cards', async () => {
    const { audio } = await renderSettings();
    expect(screen.queryByTestId('demo-banner')).not.toBeInTheDocument();
    const card = screen.getByTestId('session-rules-settings');
    expect(card).toHaveTextContent(text.rulesTitle);
    expect(card).toHaveTextContent(text.rulesDescription);
    expect(card).toHaveTextContent(text.soundHint);
    expect(screen.getByTestId('settings-persistence-note')).toHaveTextContent(
      text.rulesPersistenceNote,
    );
    expect(screen.getByTestId('sound-state')).toHaveTextContent(text.soundLocked);
    expect(screen.getByTestId('settings-sound-toggle')).not.toBeChecked();
    expect(audio.unlockCalls).toBe(0);

    // Default alert matrix.
    const phone = text.ruleLabels.phone_detected;
    expect(
      screen.getByRole('checkbox', { name: `${phone} — ${text.columns.enabled}` }),
    ).toBeChecked();
    expect(
      screen.getByRole('checkbox', { name: `${phone} — ${text.columns.visual}` }),
    ).toBeChecked();
    expect(
      screen.getByRole('checkbox', { name: `${phone} — ${text.columns.sound}` }),
    ).toBeChecked();
    expect(screen.getByLabelText(`${phone} — ${text.columns.cooldown}`)).toHaveValue('60');

    const face = text.ruleLabels.face_absent;
    expect(
      screen.getByRole('checkbox', { name: `${face} — ${text.columns.enabled}` }),
    ).not.toBeChecked();
    expect(
      screen.getByRole('checkbox', { name: `${face} — ${text.columns.visual}` }),
    ).not.toBeChecked();
    expect(
      screen.getByRole('checkbox', { name: `${face} — ${text.columns.sound}` }),
    ).not.toBeChecked();
    expect(screen.getByLabelText(`${face} — ${text.columns.cooldown}`)).toHaveValue('120');

    const head = text.ruleLabels.head_orientation_changed;
    expect(
      screen.getByRole('checkbox', { name: `${head} — ${text.columns.enabled}` }),
    ).not.toBeChecked();

    // Default experimental thresholds and score settings.
    expect(screen.getByLabelText(text.thresholdLabels.prolongedClosureMs)).toHaveValue(1500);
    expect(screen.getByLabelText(text.thresholdLabels.faceAbsentConfirmMs)).toHaveValue(1500);
    expect(screen.getByLabelText(text.thresholdLabels.phoneScoreThreshold)).toHaveValue(0.2);
    expect(screen.getByLabelText(text.thresholdLabels.minScorableActiveMs)).toHaveValue(30000);
    expect(screen.getByTestId('settings-head-orientation')).not.toBeChecked();
  });

  it('enables sound only through an explicit click gesture and persists the preference in memory', async () => {
    const { audio, store, user } = await renderSettings();
    const toggle = screen.getByTestId('settings-sound-toggle');

    await user.click(toggle);
    await waitFor(() => {
      expect(screen.getByTestId('sound-state')).toHaveTextContent(text.soundUnlocked);
    });
    expect(audio.unlockCalls).toBe(1);
    expect(toggle).toBeChecked();
    expect(store.getSettings().alerts.audioEnabledByPreference).toBe(true);
    expect(screen.queryByTestId('settings-sound-unlock')).not.toBeInTheDocument();

    // Volume slider updates the alert config used by future sessions.
    fireEvent.change(screen.getByLabelText(text.volumeLabel), { target: { value: '0.35' } });
    expect(store.getSettings().alerts.volume).toBe(0.35);
    expect(screen.getByText('0.35')).toBeInTheDocument();

    // Turning the preference off does not need audio.
    await user.click(toggle);
    expect(toggle).not.toBeChecked();
    expect(store.getSettings().alerts.audioEnabledByPreference).toBe(false);
    expect(audio.unlockCalls).toBe(1);
  });

  it('reports audio unlock failure without enabling sound, and allows a later explicit retry', async () => {
    const audio = new FakeAudioService(false);
    audio.unlockOutcome = false;
    const { store, user } = await renderSettings({ audio });
    const toggle = screen.getByTestId('settings-sound-toggle');

    await user.click(toggle);
    expect(await screen.findByTestId('sound-error')).toHaveTextContent(text.soundUnlockFailed);
    expect(toggle).not.toBeChecked();
    expect(store.getSettings().alerts.audioEnabledByPreference).toBe(false);
    expect(screen.getByTestId('sound-state')).toHaveTextContent(text.soundLocked);
    expect(audio.unlockCalls).toBe(1);
    expect(screen.getByTestId('settings-sound-unlock')).toBeInTheDocument();

    audio.unlockOutcome = true;
    await user.click(screen.getByTestId('settings-sound-unlock'));
    await waitFor(() => {
      expect(screen.getByTestId('sound-state')).toHaveTextContent(text.soundUnlocked);
    });
    expect(audio.unlockCalls).toBe(2);
    // Unlocking alone leaves the user preference OFF until they enable it.
    expect(store.getSettings().alerts.audioEnabledByPreference).toBe(false);
    expect(toggle).not.toBeChecked();

    await user.click(toggle);
    await waitFor(() => {
      expect(toggle).toBeChecked();
    });
    expect(store.getSettings().alerts.audioEnabledByPreference).toBe(true);
    expect(audio.unlockCalls).toBe(3);
  });

  it('updates alert rules: enabling, channels, cooldown presets and optional rules', async () => {
    const { store, user } = await renderSettings();
    const face = text.ruleLabels.face_absent;
    const enabled = screen.getByRole('checkbox', { name: `${face} — ${text.columns.enabled}` });
    const visual = screen.getByRole('checkbox', { name: `${face} — ${text.columns.visual}` });
    const sound = screen.getByRole('checkbox', { name: `${face} — ${text.columns.sound}` });

    // Enabling a rule with no channel selected turns the visual channel on by default.
    await user.click(enabled);
    expect(enabled).toBeChecked();
    expect(visual).toBeChecked();
    expect(sound).not.toBeChecked();
    expect(store.getSettings().alerts.rules.face_absent).toMatchObject({
      enabledForAlerts: true,
      visual: true,
      sound: false,
    });

    await user.click(visual);
    expect(visual).not.toBeChecked();
    expect(store.getSettings().alerts.rules.face_absent.visual).toBe(false);

    await user.click(sound);
    expect(store.getSettings().alerts.rules.face_absent.sound).toBe(true);
    await user.click(enabled);
    expect(store.getSettings().alerts.rules.face_absent).toMatchObject({
      enabledForAlerts: false,
      visual: false,
      sound: true,
    });

    // Cooldown select commits seconds -> ms and keeps other rules untouched.
    const phone = text.ruleLabels.phone_detected;
    const cooldown = screen.getByLabelText(`${phone} — ${text.columns.cooldown}`);
    await user.selectOptions(cooldown, '30');
    expect(store.getSettings().alerts.rules.phone_detected.cooldownMs).toBe(30_000);
    expect(store.getSettings().alerts.rules.eyes_closed_prolonged.cooldownMs).toBe(60_000);

    // Phone sound channel can be disabled independently.
    await user.click(screen.getByRole('checkbox', { name: `${phone} — ${text.columns.sound}` }));
    expect(store.getSettings().alerts.rules.phone_detected).toMatchObject({
      enabledForAlerts: true,
      visual: true,
      sound: false,
      cooldownMs: 30_000,
    });

    // Optional head-orientation rule can be enabled but stays off by default.
    const head = text.ruleLabels.head_orientation_changed;
    const headEnabled = screen.getByRole('checkbox', {
      name: `${head} — ${text.columns.enabled}`,
    });
    await user.click(headEnabled);
    expect(headEnabled).toBeChecked();
    expect(store.getSettings().alerts.rules.head_orientation_changed.enabledForAlerts).toBe(true);
  });

  it('commits threshold drafts on blur, clamps out-of-range values, enforces invariants and toggles head orientation', async () => {
    const { store, user } = await renderSettings();
    const stored = () => store.getSettings();

    const prolonged = screen.getByLabelText(text.thresholdLabels.prolongedClosureMs);
    await user.clear(prolonged);
    await user.type(prolonged, '2000');
    await user.tab();
    expect(stored().vision.prolongedClosureMs).toBe(2000);
    expect(screen.getByLabelText(text.thresholdLabels.prolongedClosureMs)).toHaveValue(2000);

    // Out-of-range values are clamped by the normalizer and the input shows the clamped value.
    const phoneThreshold = screen.getByLabelText(text.thresholdLabels.phoneScoreThreshold);
    await user.clear(phoneThreshold);
    await user.type(phoneThreshold, '5');
    await user.tab();
    expect(stored().vision.phoneScoreThreshold).toBe(0.9);
    expect(screen.getByLabelText(text.thresholdLabels.phoneScoreThreshold)).toHaveValue(0.9);

    // Invalid/empty input reverts without changing the stored value.
    const absent = screen.getByLabelText(text.thresholdLabels.faceAbsentConfirmMs);
    await user.clear(absent);
    await user.tab();
    expect(stored().vision.faceAbsentConfirmMs).toBe(1500);
    expect(screen.getByLabelText(text.thresholdLabels.faceAbsentConfirmMs)).toHaveValue(1500);

    // Changing closed blink threshold enforces open < closed invariant.
    const closedBlink = screen.getByLabelText(text.thresholdLabels.eyeBlinkClosedThreshold);
    await user.clear(closedBlink);
    await user.type(closedBlink, '0.3');
    await user.tab();
    expect(stored().vision.eyeBlinkClosedThreshold).toBe(0.3);
    expect(stored().vision.eyeBlinkOpenThreshold).toBeLessThan(0.3);
    expect(stored().vision.eyeBlinkOpenThreshold).toBe(0.25);

    // Phone persistence invariants hold when the window is made smaller than min positives.
    const windowInput = screen.getByLabelText(text.thresholdLabels.phoneWindowSamples);
    await user.clear(windowInput);
    await user.type(windowInput, '3');
    await user.tab();
    expect(stored().vision.phoneWindowSamples).toBe(3);
    expect(stored().vision.phoneMinPositiveSamples).toBeLessThanOrEqual(3);
    expect(stored().vision.phoneClearSamples).toBeLessThanOrEqual(3);

    // Focus score thresholds are configurable in memory.
    const minActive = screen.getByLabelText(text.thresholdLabels.minScorableActiveMs);
    await user.clear(minActive);
    await user.type(minActive, '10000');
    await user.tab();
    expect(stored().focusScore.minScorableActiveMs).toBe(10_000);

    const coverage = screen.getByLabelText(text.thresholdLabels.minFaceCoverageRatio);
    await user.clear(coverage);
    await user.type(coverage, '2');
    await user.tab();
    expect(stored().focusScore.minFaceCoverageRatio).toBe(1);
    expect(screen.getByLabelText(text.thresholdLabels.minFaceCoverageRatio)).toHaveValue(1);

    const headToggle = screen.getByTestId('settings-head-orientation');
    expect(headToggle).not.toBeChecked();
    await user.click(headToggle);
    expect(headToggle).toBeChecked();
    expect(stored().vision.headOrientation.enabled).toBe(true);
    expect(headToggle.closest('label')).toHaveTextContent(text.headOrientationNote);
  });

  it('shows the redesigned account, appearance, camera/privacy sections and real data controls', async () => {
    await renderSettings();
    expect(screen.getByLabelText(copy.pages.settings.cameraSelectLabel)).toBeDisabled();
    await waitFor(() => {
      expect(screen.getByRole('button', { name: copy.pages.settings.exportLabel })).toBeEnabled();
    });
    expect(screen.getByLabelText(copy.pages.settings.retentionLabel)).toBeEnabled();
    expect(screen.getByRole('button', { name: copy.pages.settings.deleteAllLabel })).toBeEnabled();
    expect(screen.getByRole('heading', { name: 'Account & profile' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Appearance' })).toBeInTheDocument();
    expect(screen.getByRole('radiogroup', { name: 'Theme' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Camera & privacy' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Security' })).toBeInTheDocument();
    expect(screen.queryByText(copy.demo.badge)).not.toBeInTheDocument();
  });

  it('persists rules and retention in IndexedDB through the default persistent store', async () => {
    const now = () => 1_700_000_000_000;
    const repository = new IndexedDbPersistenceRepository({
      indexedDB: new IDBFactory(),
      now,
    });
    const user = userEvent.setup();
    renderWithRouter(<AppRoutes />, ['/settings'], {
      repository,
      audioService: new FakeAudioService(false),
      now,
    });
    await screen.findByRole('heading', { level: 1, name: text.title });
    await waitFor(() => expect(screen.getByTestId('settings-export')).toBeEnabled());

    await user.selectOptions(screen.getByLabelText(text.retentionLabel), '30');
    await waitFor(async () => {
      const record = await repository.getSettings();
      expect(record.settings.privacy.retentionDays).toBe(30);
    });

    const prolonged = screen.getByLabelText(text.thresholdLabels.prolongedClosureMs);
    await user.clear(prolonged);
    await user.type(prolonged, '2000');
    await user.tab();
    await waitFor(async () => {
      const record = await repository.getSettings();
      expect(record.settings.vision.prolongedClosureMs).toBe(2000);
    });
    expect(screen.getByLabelText(text.thresholdLabels.prolongedClosureMs)).toHaveValue(2000);
  });

  it('exports a JSON download from the data card and reports the generated filename', async () => {
    const nowMs = 1_700_000_000_000;
    const repository = new IndexedDbPersistenceRepository({
      indexedDB: new IDBFactory(),
      now: () => nowMs,
    });
    await repository.open();
    const event = makeEventRecord('phone_detected', {
      id: 'event-export',
      sessionId: 'session-export',
      startedAt: nowMs - 60_000,
      endedAt: nowMs - 58_000,
    });
    const alert = makeAlertRecord({
      id: 'alert-export',
      sessionId: 'session-export',
      eventId: event.id,
      triggeredAt: nowMs - 58_500,
    });
    await repository.putSession(
      makeSessionRecord(
        {
          id: 'session-export',
          draft: { subject: 'Physique', objective: 'Fiches', plannedDurationMin: 10 },
          createdAt: nowMs - 60_000,
          activeMs: 60_000,
        },
        { events: [event], alerts: [alert] },
      ),
    );
    await repository.putEvents([event]);
    await repository.putAlert(alert);

    const createObjectURL = vi.fn((blob: Blob) => {
      void blob;
      return 'blob:mock-export';
    });
    const revokeObjectURL = vi.fn();
    Object.defineProperty(URL, 'createObjectURL', {
      configurable: true,
      writable: true,
      value: createObjectURL,
    });
    Object.defineProperty(URL, 'revokeObjectURL', {
      configurable: true,
      writable: true,
      value: revokeObjectURL,
    });
    const clickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => undefined);
    try {
      const user = userEvent.setup();
      renderWithRouter(<AppRoutes />, ['/settings'], {
        repository,
        audioService: new FakeAudioService(false),
        now: () => nowMs,
      });
      await screen.findByRole('heading', { level: 1, name: text.title });
      const exportButton = screen.getByTestId('settings-export');
      await waitFor(() => expect(exportButton).toBeEnabled());
      await user.click(exportButton);

      const success = await screen.findByTestId('settings-export-success');
      expect(success).toHaveTextContent(text.exportSuccessTitle);
      expect(success.textContent).toMatch(/focusmind-export-\d{8}-\d{6}\.json/);
      expect(createObjectURL).toHaveBeenCalledTimes(1);
      expect(clickSpy).toHaveBeenCalledTimes(1);
      const blob = createObjectURL.mock.calls[0]?.[0];
      expect(blob).toBeInstanceOf(Blob);
      const parsed = JSON.parse(await blob!.text());
      expect(parsed.exportFormat).toBe('focusmind-export');
      expect(parsed.exportVersion).toBe(1);
      expect(parsed.sessions).toHaveLength(1);
      expect(parsed.sessions[0].id).toBe('session-export');
      expect(parsed.sessions[0].events).toHaveLength(1);
      expect(parsed.sessions[0].alerts).toHaveLength(1);
      expect(parsed.sessions[0].draft.subject).toBe('Physique');
    } finally {
      delete (URL as unknown as Record<string, unknown>).createObjectURL;
      delete (URL as unknown as Record<string, unknown>).revokeObjectURL;
    }
  });

  it('requires confirmation before deleting all local data and resets settings to defaults', async () => {
    const now = () => 1_700_000_000_000;
    const repository = new IndexedDbPersistenceRepository({
      indexedDB: new IDBFactory(),
      now,
    });
    await repository.open();
    await repository.putSession(makeSessionRecord({ id: 'session-delete-all' }));
    const user = userEvent.setup();
    renderWithRouter(<AppRoutes />, ['/settings'], {
      repository,
      audioService: new FakeAudioService(false),
      now,
    });
    await screen.findByRole('heading', { level: 1, name: text.title });
    const deleteButton = screen.getByTestId('settings-delete-all');
    await waitFor(() => expect(deleteButton).toBeEnabled());

    await user.click(deleteButton);
    const confirm = await screen.findByTestId('settings-delete-all-confirm');
    expect(confirm).toHaveTextContent(text.deleteAllConfirmTitle);
    expect(confirm).toHaveTextContent(text.deleteAllConfirmBody);
    await user.click(screen.getByTestId('settings-delete-all-cancel'));
    expect(screen.queryByTestId('settings-delete-all-confirm')).not.toBeInTheDocument();
    expect(await repository.getSession('session-delete-all')).not.toBeNull();

    await user.click(deleteButton);
    await user.click(await screen.findByTestId('settings-delete-all-confirm-action'));
    expect(await screen.findByTestId('settings-delete-all-success')).toHaveTextContent(
      text.deleteAllSuccess,
    );
    expect(await repository.getSession('session-delete-all')).toBeNull();
    const fresh = await repository.getSettings();
    expect(fresh.settings.privacy.retentionDays).toBeNull();
    expect(screen.getByLabelText(text.retentionLabel)).toHaveValue('keep');
  });

  it('blocks delete-all while a session is active in the app', async () => {
    const wall = 1_700_000_000_000;
    const store = new InMemorySettingsStore({ now: () => wall });
    const camera = new FakeCameraService();
    const client = new FakeVisionClient();
    const user = userEvent.setup();
    renderWithRouter(<AppRoutes />, ['/session'], {
      cameraService: camera,
      audioService: new FakeAudioService(true),
      settingsStore: store,
      createVisionClient: () => client,
      now: () => wall,
      monotonicNow: () => 0,
    });
    await screen.findByRole('heading', { level: 1, name: copy.pages.session.title });
    await user.type(screen.getByLabelText(copy.pages.session.subjectLabel), 'Histoire');
    await user.click(screen.getByRole('button', { name: copy.pages.session.start }));
    await screen.findByTestId('session-active-card');

    await user.click(screen.getByRole('link', { name: copy.nav.settings }));
    await screen.findByRole('heading', { level: 1, name: text.title });
    expect(await screen.findByTestId('settings-delete-all-blocked')).toHaveTextContent(
      text.deleteAllBlockedActive,
    );
    expect(screen.getByTestId('settings-delete-all')).toBeDisabled();
  });
});
