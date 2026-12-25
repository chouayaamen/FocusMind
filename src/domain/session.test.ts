import { describe, expect, it } from 'vitest';
import { SessionStateMachine, normalizeSessionDraft, type SessionState } from './session';
import type { AppError } from './errors';

function expectAppErrorCode(fn: () => unknown, code: string): AppError {
  try {
    fn();
  } catch (error) {
    const appError = error as AppError;
    expect(appError.code).toBe(code);
    return appError;
  }
  throw new Error('Expected function to throw');
}

describe('normalizeSessionDraft', () => {
  it('trims valid subject/objective and normalizes an omitted duration', () => {
    expect(
      normalizeSessionDraft({
        subject: '  Mathématiques  ',
        objective: '  Réviser le chapitre 4 ',
      }),
    ).toEqual({
      subject: 'Mathématiques',
      objective: 'Réviser le chapitre 4',
      plannedDurationMin: null,
    });
    expect(normalizeSessionDraft({ subject: 'Histoire' }).objective).toBe('');
    expect(
      normalizeSessionDraft({ subject: 'Histoire', plannedDurationMin: null }).plannedDurationMin,
    ).toBeNull();
    expect(
      normalizeSessionDraft({ subject: 'Histoire', plannedDurationMin: '' }).plannedDurationMin,
    ).toBeNull();
  });

  it('accepts a planned duration integer between 1 and 600 (including numeric strings)', () => {
    expect(
      normalizeSessionDraft({ subject: 'SVT', plannedDurationMin: 1 }).plannedDurationMin,
    ).toBe(1);
    expect(
      normalizeSessionDraft({ subject: 'SVT', plannedDurationMin: 25 }).plannedDurationMin,
    ).toBe(25);
    expect(
      normalizeSessionDraft({ subject: 'SVT', plannedDurationMin: 600 }).plannedDurationMin,
    ).toBe(600);
    expect(
      normalizeSessionDraft({ subject: 'SVT', plannedDurationMin: '45' }).plannedDurationMin,
    ).toBe(45);
  });

  it.each([
    ['empty subject', { subject: '   ' }],
    ['missing subject', {}],
    ['subject too long', { subject: 'a'.repeat(61) }],
    ['objective too long', { subject: 'Maths', objective: 'b'.repeat(201) }],
    ['objective wrong type', { subject: 'Maths', objective: 42 }],
    ['duration zero', { subject: 'Maths', plannedDurationMin: 0 }],
    ['duration negative', { subject: 'Maths', plannedDurationMin: -5 }],
    ['duration too long', { subject: 'Maths', plannedDurationMin: 601 }],
    ['duration fractional', { subject: 'Maths', plannedDurationMin: 1.5 }],
    ['duration NaN', { subject: 'Maths', plannedDurationMin: Number.NaN }],
    ['duration text', { subject: 'Maths', plannedDurationMin: 'abc' }],
  ])('rejects invalid drafts: %s', (_label, input) => {
    const error = expectAppErrorCode(
      () => normalizeSessionDraft(input as Parameters<typeof normalizeSessionDraft>[0]),
      'SESSION_INVALID_DRAFT',
    );
    expect(error.recoverable).toBe(true);
  });

  it('accepts boundary lengths (60-char subject, 200-char objective)', () => {
    const draft = normalizeSessionDraft({
      subject: 's'.repeat(60),
      objective: 'o'.repeat(200),
    });
    expect(draft.subject).toHaveLength(60);
    expect(draft.objective).toHaveLength(200);
  });
});

describe('SessionStateMachine', () => {
  it('starts idle and walks the normal lifecycle to completed then idle', () => {
    const machine = new SessionStateMachine();
    expect(machine.getState()).toBe('idle');
    const path: SessionState[] = [
      'starting',
      'active',
      'paused',
      'starting',
      'active',
      'stopping',
      'completed',
      'idle',
      'starting',
      'active',
    ];
    for (const next of path) {
      expect(machine.canTransition(next)).toBe(true);
      machine.transition(next);
      expect(machine.getState()).toBe(next);
    }
  });

  it('allows error and cancel/discard paths', () => {
    const machine = new SessionStateMachine();
    machine.transition('starting');
    machine.transition('error');
    machine.transition('starting');
    machine.transition('active');
    machine.transition('error');
    machine.transition('idle');
    expect(machine.getState()).toBe('idle');

    // Cancel during starting returns to idle.
    machine.transition('starting');
    machine.transition('idle');
    expect(machine.getState()).toBe('idle');

    // A paused session can be ended directly.
    machine.transition('starting');
    machine.transition('active');
    machine.transition('paused');
    machine.transition('stopping');
    machine.transition('completed');
    expect(machine.getState()).toBe('completed');
  });

  it('allows a new session to start directly from completed', () => {
    const machine = new SessionStateMachine();
    machine.transition('starting');
    machine.transition('active');
    machine.transition('stopping');
    machine.transition('completed');
    machine.transition('starting');
    expect(machine.getState()).toBe('starting');
  });

  it('treats same-state transitions as no-ops', () => {
    const machine = new SessionStateMachine();
    expect(machine.canTransition('idle')).toBe(true);
    machine.transition('idle');
    expect(machine.getState()).toBe('idle');
  });

  it.each([
    ['idle', 'active'],
    ['idle', 'paused'],
    ['idle', 'completed'],
    ['idle', 'error'],
    ['starting', 'paused'],
    ['starting', 'stopping'],
    ['starting', 'completed'],
    ['active', 'idle'],
    ['active', 'starting'],
    ['active', 'completed'],
    ['paused', 'active'],
    ['paused', 'completed'],
    ['paused', 'idle'],
    ['stopping', 'active'],
    ['stopping', 'paused'],
    ['stopping', 'idle'],
    ['stopping', 'error'],
    ['completed', 'active'],
    ['completed', 'paused'],
    ['completed', 'error'],
    ['error', 'active'],
    ['error', 'paused'],
    ['error', 'stopping'],
    ['error', 'completed'],
  ] as Array<[SessionState, SessionState]>)(
    'rejects invalid transition %s -> %s without mutating state',
    (from, to) => {
      const machine = new SessionStateMachine();
      // Walk to the requested source state through a valid path.
      const paths: Record<SessionState, SessionState[]> = {
        idle: [],
        starting: ['starting'],
        active: ['starting', 'active'],
        paused: ['starting', 'active', 'paused'],
        stopping: ['starting', 'active', 'stopping'],
        completed: ['starting', 'active', 'stopping', 'completed'],
        error: ['starting', 'error'],
      };
      for (const step of paths[from]) machine.transition(step);
      expect(machine.canTransition(to)).toBe(false);
      const error = expectAppErrorCode(() => machine.transition(to), 'SESSION_INVALID_TRANSITION');
      expect(error.recoverable).toBe(true);
      expect(error.context).toEqual({ from, to });
      expect(machine.getState()).toBe(from);
    },
  );

  it('reset() returns the machine to idle', () => {
    const machine = new SessionStateMachine();
    machine.transition('starting');
    machine.transition('active');
    machine.reset();
    expect(machine.getState()).toBe('idle');
  });
});
