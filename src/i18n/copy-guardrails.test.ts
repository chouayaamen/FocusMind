import { describe, expect, it } from 'vitest';
import { fr } from './fr';

function flattenStrings(value: unknown, path = ''): Array<{ path: string; text: string }> {
  if (typeof value === 'string') return [{ path, text: value }];
  if (Array.isArray(value)) {
    return value.flatMap((entry, index) => flattenStrings(entry, `${path}[${index}]`));
  }
  if (value && typeof value === 'object') {
    return Object.entries(value).flatMap(([key, entry]) =>
      flattenStrings(entry, path ? `${path}.${key}` : key),
    );
  }
  return [];
}

const uiCopy = flattenStrings({
  alerts: fr.alerts,
  score: fr.score,
  session: fr.pages.session,
  settings: fr.pages.settings,
  dashboard: fr.pages.dashboard,
  analytics: fr.pages.analytics,
  history: fr.pages.history,
  coach: fr.pages.coach,
  storage: fr.storage,
  storageErrors: fr.storageErrors,
  sessionErrors: fr.sessionErrors,
  camera: fr.camera,
  vision: fr.vision,
});

describe('English UI wording guardrails (ADR-0011, BR-03/05, AC-10)', () => {
  it('never presents a detected phone as phone use or a distraction', () => {
    const forbidden = [
      /currently (in use|being used)/i,
      /(using|uses) (their|the|a) phone/i,
      /phone detected.*distraction/i,
      /distracted by (their|the|a) phone/i,
    ];
    for (const entry of uiCopy) {
      for (const pattern of forbidden) {
        expect(entry.text, `${entry.path} must not match ${pattern}`).not.toMatch(pattern);
      }
    }
    // The phone observation wording is present and explicitly cautious.
    expect(fr.alerts.titles.phone_detected).toBe('Phone detected');
    expect(fr.alerts.messages.phone_detected).toContain('does not mean it is being used');
    expect(fr.pages.session.eventTypes.phone_detected).toBe('Phone detected');
    expect(fr.camera.framingGuidance).toContain('only detected if it is visible');
  });

  it('never claims to diagnose sleep/fatigue or measure attention scientifically', () => {
    const forbidden = [
      /sleep detected/i,
      /drowsiness detected/i,
      /diagnosis of (sleep|fatigue|drowsiness)/i,
      /attention score/i,
      /scientifically measures? (attention|focus)/i,
      /(attention|focus) level,? scientifically/i,
    ];
    for (const entry of uiCopy) {
      for (const pattern of forbidden) {
        expect(entry.text, `${entry.path} must not match ${pattern}`).not.toMatch(pattern);
      }
    }
    // Mandatory behavioral-estimate disclaimer and cautious eye-event wording.
    expect(fr.common.scoreDisclaimer).toContain('Does not measure attention');
    expect(fr.common.scoreDisclaimer).toContain('fatigue');
    expect(fr.common.scoreDisclaimer).toContain('mental state');
    expect(fr.pages.session.eventTypes.eyes_closed_prolonged).toBe('Prolonged eye closure');
    expect(fr.alerts.messages.eyes_closed_prolonged).toContain('not a diagnosis');
  });

  it('labels head orientation as an optional cautious indicator that is disabled by default', () => {
    expect(fr.pages.session.eventTypes.head_orientation_changed).toContain('optional indicator');
    expect(fr.pages.session.explainBody).toContain('disabled by default');
    expect(fr.alerts.messages.head_orientation_changed).toContain(
      'never interpreted as a distraction',
    );
    expect(fr.pages.settings.headOrientationNote).toContain('Disabled by default');
    expect(fr.pages.session.explainBody).toContain('never counted as a distraction');
  });

  it('uses local-persistence, no-media and no-extrapolation wording for the Phase 7 UI', () => {
    expect(fr.pages.session.scopeBody).toContain('saved locally');
    expect(fr.pages.session.scopeBody).toContain('IndexedDB');
    expect(fr.pages.session.scopeNote).toContain('No image or video');
    expect(fr.pages.session.completedDescription).not.toContain('in memory');
    expect(fr.pages.session.savedTitle).toContain('saved locally');
    expect(fr.pages.settings.dataNote).toContain('No image or video');
    expect(fr.pages.settings.dataNote).toContain('import');
    expect(fr.pages.settings.rulesPersistenceNote).toContain('saved locally');
    expect(fr.score.finalNote).toContain('saved locally');
    expect(fr.score.finalNote).not.toContain('in memory');
    expect(fr.score.recoveredNote).toContain('without extrapolating');
    expect(fr.pages.history.recoveredNote).toContain('without extrapolating');
    expect(fr.pages.history.recoveredNote).toContain('interrupted');
    expect(fr.pages.history.deleteConfirmBody).toContain('irreversible');
    expect(fr.pages.settings.deleteAllConfirmBody).toContain('irreversible');
    expect(fr.pages.analytics.notesBody).toContain('Monday');
    expect(fr.pages.analytics.notesBody).toContain('weighted by active time');
    expect(fr.storageErrors.STORAGE_QUOTA_EXCEEDED).toBeTruthy();
    expect(fr.sessionErrors.SESSION_LOCKED_BY_OTHER_TAB).toContain('another tab');
  });

  it('keeps the local coach deterministic, separates observation from method suggestion and forbids external LLM claims', () => {
    expect(fr.pages.coach.localOnlyTitle).toContain('no external LLM connected');
    expect(fr.pages.coach.localOnlyBody).toContain('No data is sent');
    expect(fr.pages.coach.localOnlyBody).toContain('no image or video');
    expect(fr.pages.coach.observationLabel).toBe('Observation');
    expect(fr.pages.coach.suggestionLabel).toBe('Method suggestion');
    expect(fr.pages.coach.recommendationsDescription).toContain(
      'Observation and method suggestion are kept separate',
    );
    expect(fr.pages.coach.recommendationsEmptyBody).toContain('No generic advice');
    expect(fr.pages.coach.assistantNoExternal).toContain('no data left this browser');
    expect(fr.pages.coach.assistant.unknown).toContain('local rules');
    expect(fr.pages.coach.assistant.noData).toContain('No answer or recommendation is invented');
    expect(fr.pages.coach.rules.positive_routine.suggestion).toContain(
      'not a measure of attention',
    );
    expect(fr.pages.coach.rules.low_face_coverage.suggestion).toContain(
      'never counted as a distraction',
    );
    expect(fr.pages.coach.rules.eyes_closed_repeated.suggestion).toContain('not a diagnosis');
    expect(fr.pages.coach.disclaimer).toContain('does not claim to know your mental state');
    expect(fr.pages.coach.disclaimer).toContain('not a diagnosis');
  });
});
