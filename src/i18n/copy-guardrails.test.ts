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

describe('French UI wording guardrails (ADR-0011, BR-03/05, AC-10)', () => {
  it('never presents a detected phone as phone use or a distraction', () => {
    const forbidden = [
      /en cours d[’']utilisation/i,
      /utilise (son|le) t[ée]l[ée]phone/i,
      /t[ée]l[ée]phone d[ée]tect[ée].*distraction/i,
      /distrait par (son|le) t[ée]l[ée]phone/i,
    ];
    for (const entry of uiCopy) {
      for (const pattern of forbidden) {
        expect(entry.text, `${entry.path} must not match ${pattern}`).not.toMatch(pattern);
      }
    }
    // The phone observation wording is present and explicitly cautious.
    expect(fr.alerts.titles.phone_detected).toBe('Téléphone détecté');
    expect(fr.alerts.messages.phone_detected).toContain('ne signifie pas qu’il est utilisé');
    expect(fr.pages.session.eventTypes.phone_detected).toBe('Téléphone détecté');
    expect(fr.camera.framingGuidance).toContain('n’est détecté que s’il est visible');
  });

  it('never claims to diagnose sleep/fatigue or measure attention scientifically', () => {
    const forbidden = [
      /sommeil d[ée]tect[ée]/i,
      /somnolence d[ée]tect[ée]/i,
      /diagnostic de (sommeil|fatigue|somnolence)/i,
      /score d[’']attention/i,
      /mesure scientifiquement (l[’']attention|la concentration)/i,
      /niveau de concentration scientifiquement/i,
    ];
    for (const entry of uiCopy) {
      for (const pattern of forbidden) {
        expect(entry.text, `${entry.path} must not match ${pattern}`).not.toMatch(pattern);
      }
    }
    // Mandatory behavioral-estimate disclaimer and cautious eye-event wording.
    expect(fr.common.scoreDisclaimer).toContain('Ne mesure pas l’attention');
    expect(fr.common.scoreDisclaimer).toContain('fatigue');
    expect(fr.common.scoreDisclaimer).toContain('état mental');
    expect(fr.pages.session.eventTypes.eyes_closed_prolonged).toBe(
      'Yeux fermés de façon prolongée',
    );
    expect(fr.alerts.messages.eyes_closed_prolonged).toContain('sans diagnostic');
  });

  it('labels head orientation as an optional cautious indicator that is disabled by default', () => {
    expect(fr.pages.session.eventTypes.head_orientation_changed).toContain('indicateur facultatif');
    expect(fr.pages.session.explainBody).toContain('désactivé par défaut');
    expect(fr.alerts.messages.head_orientation_changed).toContain(
      'jamais interprété comme une distraction',
    );
    expect(fr.pages.settings.headOrientationNote).toContain('Désactivé par défaut');
    expect(fr.pages.session.explainBody).toContain('n’est jamais compté comme une distraction');
  });

  it('uses local-persistence, no-media and no-extrapolation wording for the Phase 7 UI', () => {
    expect(fr.pages.session.scopeBody).toContain('enregistrée localement');
    expect(fr.pages.session.scopeBody).toContain('IndexedDB');
    expect(fr.pages.session.scopeNote).toContain('Aucune image ni vidéo');
    expect(fr.pages.session.completedDescription).not.toContain('en mémoire');
    expect(fr.pages.session.savedTitle).toContain('enregistrée localement');
    expect(fr.pages.settings.dataNote).toContain('Aucune image ni vidéo');
    expect(fr.pages.settings.dataNote).toContain('import');
    expect(fr.pages.settings.rulesPersistenceNote).toContain('enregistrés localement');
    expect(fr.score.finalNote).toContain('enregistré localement');
    expect(fr.score.finalNote).not.toContain('en mémoire');
    expect(fr.score.recoveredNote).toContain('sans extrapoler');
    expect(fr.pages.history.recoveredNote).toContain('sans extrapoler');
    expect(fr.pages.history.recoveredNote).toContain('interrompue');
    expect(fr.pages.history.deleteConfirmBody).toContain('irréversible');
    expect(fr.pages.settings.deleteAllConfirmBody).toContain('irréversible');
    expect(fr.pages.analytics.notesBody).toContain('lundi');
    expect(fr.pages.analytics.notesBody).toContain('pondérée par le temps actif');
    expect(fr.storageErrors.STORAGE_QUOTA_EXCEEDED).toBeTruthy();
    expect(fr.sessionErrors.SESSION_LOCKED_BY_OTHER_TAB).toContain('autre onglet');
  });

  it('keeps the local coach deterministic, separates observation from method suggestion and forbids external LLM claims', () => {
    expect(fr.pages.coach.localOnlyTitle).toContain('aucun LLM externe connecté');
    expect(fr.pages.coach.localOnlyBody).toContain('Aucune donnée n’est envoyée');
    expect(fr.pages.coach.localOnlyBody).toContain('aucune image ni vidéo');
    expect(fr.pages.coach.observationLabel).toBe('Observation');
    expect(fr.pages.coach.suggestionLabel).toBe('Piste de méthode');
    expect(fr.pages.coach.recommendationsDescription).toContain(
      'Observation et piste de méthode sont séparées',
    );
    expect(fr.pages.coach.recommendationsEmptyBody).toContain('Aucun conseil générique');
    expect(fr.pages.coach.assistantNoExternal).toContain('aucune donnée n’a quitté ce navigateur');
    expect(fr.pages.coach.assistant.unknown).toContain('règles locales');
    expect(fr.pages.coach.assistant.noData).toContain(
      'Aucune réponse ni recommandation n’est inventée',
    );
    expect(fr.pages.coach.rules.positive_routine.suggestion).toContain(
      'pas une mesure de l’attention',
    );
    expect(fr.pages.coach.rules.low_face_coverage.suggestion).toContain(
      'jamais compté comme une distraction',
    );
    expect(fr.pages.coach.rules.eyes_closed_repeated.suggestion).toContain('sans diagnostic');
    expect(fr.pages.coach.disclaimer).toContain('ne prétend pas connaître votre état mental');
    expect(fr.pages.coach.disclaimer).toContain('pas un diagnostic');
  });
});
