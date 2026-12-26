export interface OnboardingPreferences {
  goal: 'study' | 'deep-work' | 'creative' | 'general';
  sessionLength: 25 | 45 | 60 | 90;
  weeklyGoal: number;
  focusIntention: string;
  workStyle: 'quick' | 'deep';
}

export interface OnboardingAlerts {
  visual: boolean;
  sound: boolean;
  unlocked?: boolean;
}

export interface OnboardingData {
  completed: boolean;
  skippedForNow: boolean;
  limitedMode: boolean;
  cameraTested: boolean;
  preferences: OnboardingPreferences;
  alerts: OnboardingAlerts;
  step?: number;
  updatedAt: string;
}

export const DEFAULT_ONBOARDING_PREFERENCES: OnboardingPreferences = {
  goal: 'study',
  sessionLength: 45,
  weeklyGoal: 5,
  focusIntention: '',
  workStyle: 'deep',
};

export const DEFAULT_ONBOARDING_DATA: OnboardingData = {
  completed: false,
  skippedForNow: false,
  limitedMode: false,
  cameraTested: false,
  preferences: { ...DEFAULT_ONBOARDING_PREFERENCES },
  alerts: { visual: true, sound: false },
  step: 0,
  updatedAt: '',
};

function keyFor(userId: string): string {
  return `focusmind:onboarding:${userId}`;
}

export function loadOnboarding(userId: string | null | undefined): OnboardingData {
  if (!userId)
    return {
      ...DEFAULT_ONBOARDING_DATA,
      preferences: { ...DEFAULT_ONBOARDING_PREFERENCES },
      alerts: { ...DEFAULT_ONBOARDING_DATA.alerts },
    };
  try {
    const raw = window.localStorage.getItem(keyFor(userId));
    if (!raw)
      return {
        ...DEFAULT_ONBOARDING_DATA,
        preferences: { ...DEFAULT_ONBOARDING_PREFERENCES },
        alerts: { ...DEFAULT_ONBOARDING_DATA.alerts },
      };
    const parsed = JSON.parse(raw) as Partial<OnboardingData>;
    return {
      ...DEFAULT_ONBOARDING_DATA,
      ...parsed,
      preferences: { ...DEFAULT_ONBOARDING_PREFERENCES, ...(parsed.preferences ?? {}) },
      alerts: { ...DEFAULT_ONBOARDING_DATA.alerts, ...(parsed.alerts ?? {}) },
    };
  } catch {
    return {
      ...DEFAULT_ONBOARDING_DATA,
      preferences: { ...DEFAULT_ONBOARDING_PREFERENCES },
      alerts: { ...DEFAULT_ONBOARDING_DATA.alerts },
    };
  }
}

export function saveOnboarding(userId: string, data: OnboardingData): OnboardingData {
  const next: OnboardingData = { ...data, updatedAt: new Date().toISOString() };
  try {
    window.localStorage.setItem(keyFor(userId), JSON.stringify(next));
  } catch {
    // Storage unavailable: keep in-memory state in the page.
  }
  return next;
}

export function isOnboardingComplete(userId: string | null | undefined): boolean {
  return Boolean(userId && loadOnboarding(userId).completed);
}

export function clearOnboarding(userId: string | null | undefined): void {
  if (!userId) return;
  try {
    window.localStorage.removeItem(keyFor(userId));
  } catch {
    // ignore
  }
}
