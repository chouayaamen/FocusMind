import { createAppError } from './errors';

export type SessionState =
  'idle' | 'starting' | 'active' | 'paused' | 'stopping' | 'completed' | 'error';

export type SessionPausedReason = 'user' | 'tab_hidden' | 'camera_stopped';
export type SessionEndReason = 'user' | 'interrupted';

export interface SessionDraft {
  /** Required trimmed free text, 1..60 characters. */
  subject: string;
  /** Optional trimmed free text, 0..200 characters (normalized to ''). */
  objective: string;
  /** Optional integer 1..600 minutes, or null. Display/countdown only (no silent auto-stop). */
  plannedDurationMin: number | null;
}

export interface SessionDraftInput {
  subject: string;
  objective?: string;
  plannedDurationMin?: number | string | null;
}

export const SESSION_SUBJECT_MAX_LENGTH = 60;
export const SESSION_OBJECTIVE_MAX_LENGTH = 200;
export const SESSION_DURATION_MIN_MINUTES = 1;
export const SESSION_DURATION_MAX_MINUTES = 600;

/** Validates and normalizes a session draft; throws SESSION_INVALID_DRAFT on invalid input. */
export function normalizeSessionDraft(input: SessionDraftInput): SessionDraft {
  if (!input || typeof input.subject !== 'string') {
    throw createAppError('SESSION_INVALID_DRAFT', 'Session subject is required.', true);
  }
  const subject = input.subject.trim();
  if (subject.length < 1 || subject.length > SESSION_SUBJECT_MAX_LENGTH) {
    throw createAppError(
      'SESSION_INVALID_DRAFT',
      `Session subject must contain 1 to ${SESSION_SUBJECT_MAX_LENGTH} characters.`,
      true,
    );
  }
  if (input.objective !== undefined && typeof input.objective !== 'string') {
    throw createAppError('SESSION_INVALID_DRAFT', 'Session objective must be text.', true);
  }
  const objective = (input.objective ?? '').trim();
  if (objective.length > SESSION_OBJECTIVE_MAX_LENGTH) {
    throw createAppError(
      'SESSION_INVALID_DRAFT',
      `Session objective must contain at most ${SESSION_OBJECTIVE_MAX_LENGTH} characters.`,
      true,
    );
  }

  let plannedDurationMin: number | null = null;
  const rawDuration = input.plannedDurationMin;
  if (rawDuration !== undefined && rawDuration !== null && rawDuration !== '') {
    const value = typeof rawDuration === 'string' ? Number(rawDuration) : rawDuration;
    if (
      typeof value !== 'number' ||
      !Number.isFinite(value) ||
      !Number.isInteger(value) ||
      value < SESSION_DURATION_MIN_MINUTES ||
      value > SESSION_DURATION_MAX_MINUTES
    ) {
      throw createAppError(
        'SESSION_INVALID_DRAFT',
        `Planned duration must be a whole number of minutes between ${SESSION_DURATION_MIN_MINUTES} and ${SESSION_DURATION_MAX_MINUTES}, or empty.`,
        true,
      );
    }
    plannedDurationMin = value;
  }

  return { subject, objective, plannedDurationMin };
}

const ALLOWED_TRANSITIONS: Record<SessionState, readonly SessionState[]> = {
  idle: ['starting'],
  starting: ['active', 'error', 'idle'],
  active: ['paused', 'stopping', 'error'],
  paused: ['starting', 'stopping', 'error'],
  stopping: ['completed'],
  completed: ['starting', 'idle'],
  error: ['starting', 'idle'],
};

/**
 * Pure Roadmap session state machine (no timers, I/O or React).
 * Invalid transitions are rejected with `SESSION_INVALID_TRANSITION` and never mutate state.
 */
export class SessionStateMachine {
  private state: SessionState = 'idle';

  getState(): SessionState {
    return this.state;
  }

  canTransition(to: SessionState): boolean {
    if (to === this.state) return true;
    return ALLOWED_TRANSITIONS[this.state].includes(to);
  }

  transition(to: SessionState): void {
    if (to === this.state) return;
    if (!ALLOWED_TRANSITIONS[this.state].includes(to)) {
      throw createAppError(
        'SESSION_INVALID_TRANSITION',
        `Invalid session transition: ${this.state} -> ${to}.`,
        true,
        { context: { from: this.state, to } },
      );
    }
    this.state = to;
  }

  reset(): void {
    this.state = 'idle';
  }
}
