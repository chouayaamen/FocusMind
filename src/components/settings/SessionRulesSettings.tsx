import { useState } from 'react';
import {
  ALERTABLE_EVENT_TYPES,
  ALERT_TONES,
  type AlertableEventType,
  type EventAlertRuleInput,
} from '../../domain/alerts';
import { copy } from '../../i18n';
import { useAppSettings, useSettingsStore } from '../../app/providers/settings-context';
import { useAudioService } from '../../app/providers/session-context';
import { Alert } from '../ui/alert';
import { Button } from '../ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '../ui/card';

const text = copy.pages.settings;

const inputClass =
  'h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700';

interface ThresholdFieldProps {
  id: string;
  label: string;
  value: number;
  step?: number;
  onCommit: (value: number) => void;
}

/**
 * Numeric setting that keeps a local text draft and commits on blur/Enter so partial
 * input never fights the normalizer. Parent re-keys the field by normalized value.
 */
function ThresholdField({ id, label, value, step = 1, onCommit }: ThresholdFieldProps) {
  const [textValue, setTextValue] = useState(String(value));

  const commit = () => {
    const trimmed = textValue.trim();
    const parsed = trimmed === '' ? Number.NaN : Number(trimmed);
    if (!Number.isFinite(parsed) || parsed === value) {
      setTextValue(String(value));
      return;
    }
    onCommit(parsed);
  };

  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-medium text-slate-800">
        {label}
      </label>
      <input
        id={id}
        type="number"
        step={step}
        value={textValue}
        onChange={(event) => setTextValue(event.target.value)}
        onBlur={commit}
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            event.preventDefault();
            event.currentTarget.blur();
          }
        }}
        className={inputClass}
      />
    </div>
  );
}

/**
 * Settings: experimental temporal/score thresholds and alert rules persisted locally through
 * the repository-backed SettingsStore. Sound enabling always calls AudioService.unlock() from
 * this click.
 */
export function SessionRulesSettings() {
  const settings = useAppSettings();
  const store = useSettingsStore();
  const audioService = useAudioService();
  const [audioUnlocked, setAudioUnlocked] = useState(() => audioService.isUnlocked());
  const [audioBusy, setAudioBusy] = useState(false);
  const [audioMessage, setAudioMessage] = useState<string | null>(null);
  const [testMessage, setTestMessage] = useState<string | null>(null);

  const soundReady = settings.alerts.audioEnabledByPreference && audioUnlocked;

  const handleTestSound = async () => {
    setTestMessage(null);
    let unlocked = audioService.isUnlocked();
    if (!unlocked) {
      try {
        unlocked = await audioService.unlock();
      } catch {
        unlocked = false;
      }
      setAudioUnlocked(unlocked);
    }
    if (!unlocked) {
      setAudioMessage(text.soundUnlockFailed);
      return;
    }
    const outcome = await audioService.playAlertTone(
      ALERT_TONES.phone_detected,
      store.getSettings().alerts.volume,
    );
    setTestMessage(
      outcome === 'played'
        ? 'Test sound played — you should hear the alert tone.'
        : 'Could not play the test tone. Check that sound is enabled and your device is not muted.',
    );
  };

  const attemptUnlock = async (enablePreference: boolean) => {
    setAudioBusy(true);
    setAudioMessage(null);
    let unlocked: boolean;
    try {
      unlocked = await audioService.unlock();
    } catch {
      unlocked = false;
    }
    setAudioUnlocked(unlocked);
    setAudioBusy(false);
    if (enablePreference) {
      store.updateSettings({ alerts: { audioEnabledByPreference: unlocked } });
    }
    if (!unlocked) setAudioMessage(text.soundUnlockFailed);
  };

  const handleSoundToggle = (enabled: boolean) => {
    if (!enabled) {
      setAudioMessage(null);
      store.updateSettings({ alerts: { audioEnabledByPreference: false } });
      return;
    }
    void attemptUnlock(true);
  };

  const updateRule = (eventType: AlertableEventType, patch: EventAlertRuleInput) => {
    const rules: Partial<Record<AlertableEventType, EventAlertRuleInput>> = {};
    rules[eventType] = patch;
    store.updateSettings({ alerts: { rules } });
  };

  const cooldownOptions: number[] = [...text.cooldownOptions];

  return (
    <Card data-testid="session-rules-settings" aria-labelledby="session-rules-title">
      <CardHeader>
        <CardTitle id="session-rules-title">{text.rulesTitle}</CardTitle>
        <CardDescription>{text.rulesDescription}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <section aria-labelledby="sound-settings-title" className="space-y-3">
          <h3 id="sound-settings-title" className="text-sm font-semibold text-slate-900">
            {text.soundTitle}
          </h3>
          <label className="flex items-start gap-2.5 text-sm text-slate-800">
            <input
              type="checkbox"
              checked={soundReady}
              disabled={audioBusy}
              onChange={(event) => handleSoundToggle(event.target.checked)}
              className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 accent-blue-700"
              data-testid="settings-sound-toggle"
            />
            <span>
              <span className="font-medium">{text.soundEnableLabel}</span>
              <span className="mt-0.5 block text-xs text-slate-500">{text.soundHint}</span>
            </span>
          </label>
          <div className="flex flex-wrap items-center gap-3">
            <p className="text-xs text-slate-600" data-testid="sound-state" role="status">
              {audioUnlocked ? text.soundUnlocked : text.soundLocked}
            </p>
            {!audioUnlocked ? (
              <Button
                variant="secondary"
                size="sm"
                disabled={audioBusy}
                onClick={() => void attemptUnlock(settings.alerts.audioEnabledByPreference)}
                data-testid="settings-sound-unlock"
              >
                {text.soundUnlockNow}
              </Button>
            ) : null}
            <Button
              variant="secondary"
              size="sm"
              disabled={audioBusy}
              onClick={() => void handleTestSound()}
              data-testid="settings-sound-test"
            >
              Play test sound
            </Button>
          </div>
          {audioMessage ? (
            <Alert variant="warning" role="alert" data-testid="sound-error">
              {audioMessage}
            </Alert>
          ) : null}
          {testMessage ? (
            <Alert variant="info" role="status" data-testid="sound-test-status">
              {testMessage}
            </Alert>
          ) : null}
          <div className="space-y-1.5">
            <label htmlFor="settings-volume" className="block text-sm font-medium text-slate-800">
              {text.volumeLabel}
            </label>
            <div className="flex items-center gap-3">
              <input
                id="settings-volume"
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={settings.alerts.volume}
                onChange={(event) =>
                  store.updateSettings({ alerts: { volume: Number(event.target.value) } })
                }
                className="w-full max-w-xs accent-blue-700"
              />
              <output htmlFor="settings-volume" className="font-mono text-sm text-slate-700">
                {settings.alerts.volume.toFixed(2)}
              </output>
            </div>
          </div>
        </section>

        <section aria-labelledby="alert-rules-title" className="space-y-2">
          <h3 id="alert-rules-title" className="text-sm font-semibold text-slate-900">
            {text.alertRulesTitle}
          </h3>
          <p className="text-xs text-slate-600">{text.alertRulesNote}</p>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs text-slate-500">
                  <th scope="col" className="py-2 pr-3 font-medium">
                    {text.columns.event}
                  </th>
                  <th scope="col" className="px-2 py-2 text-center font-medium">
                    {text.columns.enabled}
                  </th>
                  <th scope="col" className="px-2 py-2 text-center font-medium">
                    {text.columns.visual}
                  </th>
                  <th scope="col" className="px-2 py-2 text-center font-medium">
                    {text.columns.sound}
                  </th>
                  <th scope="col" className="py-2 pl-3 font-medium">
                    {text.columns.cooldown}
                  </th>
                </tr>
              </thead>
              <tbody>
                {ALERTABLE_EVENT_TYPES.map((eventType) => {
                  const rule = settings.alerts.rules[eventType];
                  const label = text.ruleLabels[eventType];
                  const cooldownSeconds = Math.round(rule.cooldownMs / 1000);
                  const options = cooldownOptions.includes(cooldownSeconds)
                    ? cooldownOptions
                    : [...cooldownOptions, cooldownSeconds].sort((a, b) => a - b);
                  return (
                    <tr key={eventType} className="border-b border-slate-100 last:border-0">
                      <th scope="row" className="py-2.5 pr-3 font-medium text-slate-800">
                        {label}
                      </th>
                      <td className="px-2 py-2.5 text-center">
                        <input
                          type="checkbox"
                          checked={rule.enabledForAlerts}
                          onChange={(event) =>
                            updateRule(eventType, {
                              enabledForAlerts: event.target.checked,
                              ...(event.target.checked && !rule.visual && !rule.sound
                                ? { visual: true }
                                : {}),
                            })
                          }
                          aria-label={`${label} — ${text.columns.enabled}`}
                          className="h-4 w-4 rounded border-slate-300 accent-blue-700"
                        />
                      </td>
                      <td className="px-2 py-2.5 text-center">
                        <input
                          type="checkbox"
                          checked={rule.visual}
                          onChange={(event) =>
                            updateRule(eventType, { visual: event.target.checked })
                          }
                          aria-label={`${label} — ${text.columns.visual}`}
                          className="h-4 w-4 rounded border-slate-300 accent-blue-700"
                        />
                      </td>
                      <td className="px-2 py-2.5 text-center">
                        <input
                          type="checkbox"
                          checked={rule.sound}
                          onChange={(event) =>
                            updateRule(eventType, { sound: event.target.checked })
                          }
                          aria-label={`${label} — ${text.columns.sound}`}
                          className="h-4 w-4 rounded border-slate-300 accent-blue-700"
                        />
                      </td>
                      <td className="py-2.5 pl-3">
                        <select
                          id={`settings-cooldown-${eventType}`}
                          aria-label={`${label} — ${text.columns.cooldown}`}
                          value={String(cooldownSeconds)}
                          onChange={(event) =>
                            updateRule(eventType, { cooldownMs: Number(event.target.value) * 1000 })
                          }
                          className="h-9 rounded-lg border border-slate-300 bg-white px-2 text-sm text-slate-900 shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
                        >
                          {options.map((seconds) => (
                            <option key={seconds} value={String(seconds)}>
                              {seconds} {text.cooldownUnit}
                            </option>
                          ))}
                        </select>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        <section aria-labelledby="thresholds-title" className="space-y-3">
          <div>
            <h3 id="thresholds-title" className="text-sm font-semibold text-slate-900">
              {text.thresholdsTitle}
            </h3>
            <p className="text-xs text-slate-600">{text.thresholdsDescription}</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <ThresholdField
              key={`prolongedClosureMs-${settings.vision.prolongedClosureMs}`}
              id="settings-prolonged-closure"
              label={text.thresholdLabels.prolongedClosureMs}
              value={settings.vision.prolongedClosureMs}
              step={100}
              onCommit={(value) => store.updateSettings({ vision: { prolongedClosureMs: value } })}
            />
            <ThresholdField
              key={`faceAbsentConfirmMs-${settings.vision.faceAbsentConfirmMs}`}
              id="settings-face-absent"
              label={text.thresholdLabels.faceAbsentConfirmMs}
              value={settings.vision.faceAbsentConfirmMs}
              step={100}
              onCommit={(value) => store.updateSettings({ vision: { faceAbsentConfirmMs: value } })}
            />
            <ThresholdField
              key={`analysisIntervalMs-${settings.vision.analysisIntervalMs}`}
              id="settings-analysis-interval"
              label={text.thresholdLabels.analysisIntervalMs}
              value={settings.vision.analysisIntervalMs}
              step={50}
              onCommit={(value) => store.updateSettings({ vision: { analysisIntervalMs: value } })}
            />
            <ThresholdField
              key={`eyeBlinkClosedThreshold-${settings.vision.eyeBlinkClosedThreshold}`}
              id="settings-eye-blink-closed"
              label={text.thresholdLabels.eyeBlinkClosedThreshold}
              value={settings.vision.eyeBlinkClosedThreshold}
              step={0.01}
              onCommit={(value) =>
                store.updateSettings({ vision: { eyeBlinkClosedThreshold: value } })
              }
            />
            <ThresholdField
              key={`eyeClosureEarThreshold-${settings.vision.eyeClosureEarThreshold}`}
              id="settings-eye-ear-closed"
              label={text.thresholdLabels.eyeClosureEarThreshold}
              value={settings.vision.eyeClosureEarThreshold}
              step={0.01}
              onCommit={(value) =>
                store.updateSettings({ vision: { eyeClosureEarThreshold: value } })
              }
            />
            <ThresholdField
              key={`phoneScoreThreshold-${settings.vision.phoneScoreThreshold}`}
              id="settings-phone-threshold"
              label={text.thresholdLabels.phoneScoreThreshold}
              value={settings.vision.phoneScoreThreshold}
              step={0.01}
              onCommit={(value) => store.updateSettings({ vision: { phoneScoreThreshold: value } })}
            />
            <ThresholdField
              key={`phoneMinPositiveSamples-${settings.vision.phoneMinPositiveSamples}`}
              id="settings-phone-min-positive"
              label={text.thresholdLabels.phoneMinPositiveSamples}
              value={settings.vision.phoneMinPositiveSamples}
              onCommit={(value) =>
                store.updateSettings({ vision: { phoneMinPositiveSamples: value } })
              }
            />
            <ThresholdField
              key={`phoneWindowSamples-${settings.vision.phoneWindowSamples}`}
              id="settings-phone-window"
              label={text.thresholdLabels.phoneWindowSamples}
              value={settings.vision.phoneWindowSamples}
              onCommit={(value) => store.updateSettings({ vision: { phoneWindowSamples: value } })}
            />
            <ThresholdField
              key={`phoneClearSamples-${settings.vision.phoneClearSamples}`}
              id="settings-phone-clear"
              label={text.thresholdLabels.phoneClearSamples}
              value={settings.vision.phoneClearSamples}
              onCommit={(value) => store.updateSettings({ vision: { phoneClearSamples: value } })}
            />
            <ThresholdField
              key={`minScorableActiveMs-${settings.focusScore.minScorableActiveMs}`}
              id="settings-min-scorable"
              label={text.thresholdLabels.minScorableActiveMs}
              value={settings.focusScore.minScorableActiveMs}
              step={1000}
              onCommit={(value) =>
                store.updateSettings({ focusScore: { minScorableActiveMs: value } })
              }
            />
            <ThresholdField
              key={`minFaceObservedMs-${settings.focusScore.minFaceObservedMs}`}
              id="settings-min-face-observed"
              label={text.thresholdLabels.minFaceObservedMs}
              value={settings.focusScore.minFaceObservedMs}
              step={1000}
              onCommit={(value) =>
                store.updateSettings({ focusScore: { minFaceObservedMs: value } })
              }
            />
            <ThresholdField
              key={`minFaceCoverageRatio-${settings.focusScore.minFaceCoverageRatio}`}
              id="settings-min-face-coverage"
              label={text.thresholdLabels.minFaceCoverageRatio}
              value={settings.focusScore.minFaceCoverageRatio}
              step={0.05}
              onCommit={(value) =>
                store.updateSettings({ focusScore: { minFaceCoverageRatio: value } })
              }
            />
          </div>
          <label className="flex items-start gap-2.5 text-sm text-slate-800">
            <input
              type="checkbox"
              checked={settings.vision.headOrientation.enabled}
              onChange={(event) =>
                store.updateSettings({
                  vision: { headOrientation: { enabled: event.target.checked } },
                })
              }
              className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 accent-blue-700"
              data-testid="settings-head-orientation"
            />
            <span>
              <span className="font-medium">{text.thresholdLabels.headOrientationEnabled}</span>
              <span className="mt-0.5 block text-xs text-slate-500">
                {text.headOrientationNote}
              </span>
            </span>
          </label>
          <p className="text-xs text-slate-500">{text.thresholdsNote}</p>
        </section>
      </CardContent>
      <CardFooter>
        <p className="text-xs text-slate-500" data-testid="settings-persistence-note">
          {text.rulesPersistenceNote}
        </p>
      </CardFooter>
    </Card>
  );
}
