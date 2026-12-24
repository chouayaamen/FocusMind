/**
 * Phase 4 demo fixtures — explicitly fictional, French-labeled examples used only to render
 * the application shell. They are never written to storage and must always be displayed with
 * `<DemoBanner />` / `<DemoBadge />`. Real session data arrives in Phase 7.
 */

export interface DemoSession {
  id: string;
  dateLabel: string;
  subject: string;
  objective: string;
  durationMin: number;
  score: number;
  phoneEvents: number;
  eyeClosureEvents: number;
  estimatedFocusMin: number;
}

export interface DemoWeekPoint {
  day: string;
  studyMinutes: number;
  estimatedFocusMinutes: number;
}

export interface DemoRecommendation {
  id: string;
  title: string;
  body: string;
  evidence: string;
}

export const DEMO_WEEKLY: readonly DemoWeekPoint[] = [
  { day: 'Lun', studyMinutes: 55, estimatedFocusMinutes: 46 },
  { day: 'Mar', studyMinutes: 70, estimatedFocusMinutes: 57 },
  { day: 'Mer', studyMinutes: 40, estimatedFocusMinutes: 32 },
  { day: 'Jeu', studyMinutes: 85, estimatedFocusMinutes: 66 },
  { day: 'Ven', studyMinutes: 50, estimatedFocusMinutes: 41 },
  { day: 'Sam', studyMinutes: 75, estimatedFocusMinutes: 63 },
  { day: 'Dim', studyMinutes: 35, estimatedFocusMinutes: 30 },
] as const;

export const DEMO_SESSIONS: readonly DemoSession[] = [
  {
    id: 'demo-session-1',
    dateLabel: '24 déc. 2026',
    subject: 'Mathématiques',
    objective: 'Réviser les intégrales',
    durationMin: 45,
    score: 88,
    phoneEvents: 1,
    eyeClosureEvents: 0,
    estimatedFocusMin: 40,
  },
  {
    id: 'demo-session-2',
    dateLabel: '23 déc. 2026',
    subject: 'Physique-Chimie',
    objective: 'Fiches d’électrocinétique',
    durationMin: 30,
    score: 74,
    phoneEvents: 2,
    eyeClosureEvents: 1,
    estimatedFocusMin: 22,
  },
  {
    id: 'demo-session-3',
    dateLabel: '22 déc. 2026',
    subject: 'Histoire',
    objective: 'Chronologie Guerre froide',
    durationMin: 40,
    score: 91,
    phoneEvents: 0,
    eyeClosureEvents: 0,
    estimatedFocusMin: 36,
  },
  {
    id: 'demo-session-4',
    dateLabel: '20 déc. 2026',
    subject: 'Anglais',
    objective: 'Vocabulaire unité 5',
    durationMin: 25,
    score: 63,
    phoneEvents: 2,
    eyeClosureEvents: 1,
    estimatedFocusMin: 16,
  },
  {
    id: 'demo-session-5',
    dateLabel: '19 déc. 2026',
    subject: 'Informatique',
    objective: 'Exercices algorithmes',
    durationMin: 50,
    score: 84,
    phoneEvents: 1,
    eyeClosureEvents: 0,
    estimatedFocusMin: 42,
  },
] as const;

export const DEMO_SUMMARY = {
  studyMinutesWeek: 410,
  studyTimeLabel: '6 h 50',
  focusScore: 82,
  scoreStatus: 'available' as const,
  completedSessions: 7,
  alertsTriggered: 4,
  faceCoveragePct: 86,
  faceAbsentPeriods: 2,
  phoneExposurePct: 8,
  eyeClosureExposurePct: 3,
  weightedScoreHint: 'Moyenne pondérée — exemple de démonstration',
} as const;

export const DEMO_COACH_RECOMMENDATIONS: readonly DemoRecommendation[] = [
  {
    id: 'demo-coach-1',
    title: 'Fractionner les sessions longues',
    body: 'Vos sessions de démonstration qui dépassent 40 minutes affichent une baisse de score en fin de session. Essayez des blocs de 25 minutes suivis d’une courte pause.',
    evidence: 'Sessions de démonstration 1, 4 et 5 — scores 88, 63 et 84.',
  },
  {
    id: 'demo-coach-2',
    title: 'Éloigner le téléphone du champ de la caméra',
    body: 'Le téléphone détecté apparaît surtout dans les sessions de démonstration avec un score plus bas. Le placer hors de portée au début de la session peut réduire les interruptions visibles.',
    evidence:
      'Événements « téléphone détecté » de démonstration — 6 événements sur 5 sessions fictives.',
  },
  {
    id: 'demo-coach-3',
    title: 'Préparer la matière avant de lancer le minuteur',
    body: 'Les sessions de démonstration avec un objectif écrit ont un score moyen plus élevé. Notez un objectif concret avant de démarrer.',
    evidence: 'Sessions de démonstration avec objectif renseigné — moyenne fictive de 84/100.',
  },
] as const;
