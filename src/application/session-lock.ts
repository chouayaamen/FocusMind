import type { TimestampMs } from '../domain/vision';

export const ACTIVE_SESSION_LOCK_NAME = 'focusmind-active-session';
export const ACTIVE_SESSION_LEASE_KEY = 'focusmind-active-session-lease';

export interface SessionLock {
  /** Resolves true when this instance now owns the single-active-session lock. */
  acquire(): Promise<boolean>;
  release(): Promise<void>;
  isHeld(): boolean;
}

/** Structural subset of `LockManager` used by the Web Locks primary path. */
export interface LockManagerLike {
  request(
    name: string,
    options: { ifAvailable: boolean },
    callback: (lock: { name: string } | null) => Promise<void> | void,
  ): Promise<void>;
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface BrowserSessionLockOptions {
  ownerId?: string;
  /** Undefined auto-detects `navigator.locks`; null forces the lease fallback. */
  locks?: LockManagerLike | null;
  /** Undefined auto-detects `localStorage`; null disables the lease storage. */
  storage?: StorageLike | null;
  now?: () => TimestampMs;
  leaseMs?: number;
  refreshMs?: number;
  onError?: (error: unknown) => void;
}

interface LeaseRecord {
  ownerId: string;
  expiresAt: TimestampMs;
}

function parseLease(raw: string | null): LeaseRecord | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<LeaseRecord>;
    if (
      typeof parsed.ownerId === 'string' &&
      typeof parsed.expiresAt === 'number' &&
      Number.isFinite(parsed.expiresAt)
    ) {
      return { ownerId: parsed.ownerId, expiresAt: parsed.expiresAt };
    }
  } catch {
    // corrupt lease value: treat as absent
  }
  return null;
}

function defaultOwnerId(): string {
  if (
    typeof globalThis.crypto !== 'undefined' &&
    typeof globalThis.crypto.randomUUID === 'function'
  ) {
    return globalThis.crypto.randomUUID();
  }
  return `tab-${Math.random().toString(36).slice(2)}-${Date.now()}`;
}

/**
 * Single-active-session cross-tab lock (OQ-28, DATA_MODEL §6):
 * - primary: Web Locks API `navigator.locks.request('focusmind-active-session', { ifAvailable: true })`;
 * - fallback: localStorage lease with `ownerId` + `expiresAt` refreshed while held.
 * A second tab fails to acquire and must not start/overwrite the active session.
 */
export class BrowserSessionLock implements SessionLock {
  private readonly ownerId: string;
  private readonly locks: LockManagerLike | null;
  private readonly storage: StorageLike | null;
  private readonly now: () => TimestampMs;
  private readonly leaseMs: number;
  private readonly refreshMs: number;
  private readonly onError?: (error: unknown) => void;

  private held = false;
  private activeMode: 'web' | 'lease' | 'memory' | null = null;
  private acquiring: Promise<boolean> | null = null;
  private releaseHold: (() => void) | null = null;
  private lockDone: Promise<void> | null = null;
  private refreshTimer: ReturnType<typeof setInterval> | null = null;

  constructor(options: BrowserSessionLockOptions = {}) {
    this.ownerId = options.ownerId ?? defaultOwnerId();
    if (options.locks !== undefined) {
      this.locks = options.locks;
    } else if (
      typeof navigator !== 'undefined' &&
      'locks' in navigator &&
      navigator.locks &&
      typeof navigator.locks.request === 'function'
    ) {
      this.locks = navigator.locks as unknown as LockManagerLike;
    } else {
      this.locks = null;
    }
    if (options.storage !== undefined) {
      this.storage = options.storage;
    } else {
      try {
        this.storage = typeof window !== 'undefined' ? window.localStorage : null;
      } catch {
        this.storage = null;
      }
    }
    this.now = options.now ?? (() => Date.now());
    this.refreshMs = Math.max(500, options.refreshMs ?? 4_000);
    this.leaseMs = Math.max(this.refreshMs * 2, options.leaseMs ?? 12_000);
    this.onError = options.onError;
  }

  isHeld(): boolean {
    return this.held;
  }

  acquire(): Promise<boolean> {
    if (this.held) return Promise.resolve(false);
    if (this.acquiring) return Promise.resolve(false);
    const task = (this.locks ? this.acquireWebLock() : this.acquireLease()).finally(() => {
      this.acquiring = null;
    });
    this.acquiring = task;
    return task;
  }

  async release(): Promise<void> {
    if (this.refreshTimer !== null) {
      globalThis.clearInterval(this.refreshTimer);
      this.refreshTimer = null;
    }
    const mode = this.activeMode;
    this.activeMode = null;
    if (mode === 'web') {
      const resolveHold = this.releaseHold;
      const done = this.lockDone;
      this.releaseHold = null;
      this.lockDone = null;
      this.held = false;
      resolveHold?.();
      if (done) {
        try {
          await done;
        } catch {
          // callback errors are handled in acquireWebLock
        }
      }
      return;
    }
    if (mode === 'lease' && this.storage) {
      try {
        const current = parseLease(this.storage.getItem(ACTIVE_SESSION_LEASE_KEY));
        if (current && current.ownerId === this.ownerId) {
          this.storage.removeItem(ACTIVE_SESSION_LEASE_KEY);
        }
      } catch (error) {
        this.onError?.(error);
      }
    }
    this.held = false;
  }

  private async acquireWebLock(): Promise<boolean> {
    const locks = this.locks;
    if (!locks) return false;
    return new Promise<boolean>((resolve) => {
      let settled = false;
      const resolveOnce = (value: boolean) => {
        if (settled) return;
        settled = true;
        resolve(value);
      };
      let request: Promise<void>;
      try {
        request = Promise.resolve(
          locks.request(ACTIVE_SESSION_LOCK_NAME, { ifAvailable: true }, async (lock) => {
            if (!lock) {
              resolveOnce(false);
              return;
            }
            let releaseFn!: () => void;
            const hold = new Promise<void>((res) => {
              releaseFn = res;
            });
            this.releaseHold = releaseFn;
            this.activeMode = 'web';
            this.held = true;
            resolveOnce(true);
            await hold;
            if (this.activeMode === 'web') {
              this.activeMode = null;
              this.held = false;
            }
            this.releaseHold = null;
          }),
        ).catch((error: unknown) => {
          this.held = false;
          if (this.activeMode === 'web') this.activeMode = null;
          this.onError?.(error);
          resolveOnce(false);
        });
      } catch (error) {
        this.onError?.(error);
        resolveOnce(false);
        return;
      }
      this.lockDone = request;
    });
  }

  private async acquireLease(): Promise<boolean> {
    const storage = this.storage;
    if (!storage) {
      // No Web Locks and no storage: cannot coordinate across tabs; degrade to in-memory lock.
      this.onError?.(new Error('Cross-tab session lock storage is unavailable.'));
      this.held = true;
      this.activeMode = 'memory';
      return true;
    }
    const now = this.now();
    try {
      const existing = parseLease(storage.getItem(ACTIVE_SESSION_LEASE_KEY));
      if (existing && existing.ownerId !== this.ownerId && existing.expiresAt > now) {
        return false;
      }
      const writeLease = () => {
        storage.setItem(
          ACTIVE_SESSION_LEASE_KEY,
          JSON.stringify({
            ownerId: this.ownerId,
            expiresAt: this.now() + this.leaseMs,
          } satisfies LeaseRecord),
        );
      };
      writeLease();
      this.held = true;
      this.activeMode = 'lease';
      this.refreshTimer = globalThis.setInterval(() => {
        try {
          const current = parseLease(storage.getItem(ACTIVE_SESSION_LEASE_KEY));
          if (!current || current.ownerId === this.ownerId) writeLease();
        } catch (error) {
          this.onError?.(error);
        }
      }, this.refreshMs);
      return true;
    } catch (error) {
      this.onError?.(error);
      this.onError?.(new Error('Cross-tab session lock storage is unavailable.'));
      this.held = true;
      this.activeMode = 'memory';
      return true;
    }
  }
}

export function createBrowserSessionLock(options?: BrowserSessionLockOptions): SessionLock {
  return new BrowserSessionLock(options);
}
