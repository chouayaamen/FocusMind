import { describe, expect, it, vi } from 'vitest';
import {
  ACTIVE_SESSION_LEASE_KEY,
  ACTIVE_SESSION_LOCK_NAME,
  BrowserSessionLock,
  type LockManagerLike,
  type StorageLike,
} from './session-lock';

function memoryStorage(): StorageLike & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (key) => (data.has(key) ? (data.get(key) ?? null) : null),
    setItem: (key, value) => {
      data.set(key, value);
    },
    removeItem: (key) => {
      data.delete(key);
    },
  };
}

class FakeLockManager implements LockManagerLike {
  held: { name: string } | null = null;
  calls: Array<{ name: string; ifAvailable: boolean }> = [];
  failWith: Error | null = null;

  async request(
    name: string,
    options: { ifAvailable: boolean },
    callback: (lock: { name: string } | null) => Promise<void> | void,
  ): Promise<void> {
    this.calls.push({ name, ifAvailable: options.ifAvailable });
    if (this.failWith) throw this.failWith;
    if (this.held) {
      await callback(null);
      return;
    }
    const lock = { name };
    this.held = lock;
    try {
      await callback(lock);
    } finally {
      if (this.held === lock) this.held = null;
    }
  }
}

describe('BrowserSessionLock — localStorage lease fallback', () => {
  it('allows one owner at a time, releases cleanly and blocks concurrent tabs', async () => {
    const storage = memoryStorage();
    let now = 10_000;
    const lockA = new BrowserSessionLock({
      ownerId: 'tab-a',
      locks: null,
      storage,
      now: () => now,
      leaseMs: 12_000,
      refreshMs: 6_000,
    });
    const lockB = new BrowserSessionLock({
      ownerId: 'tab-b',
      locks: null,
      storage,
      now: () => now,
      leaseMs: 12_000,
      refreshMs: 6_000,
    });
    try {
      expect(await lockA.acquire()).toBe(true);
      expect(lockA.isHeld()).toBe(true);
      expect(await lockA.acquire()).toBe(false);
      expect(JSON.parse(storage.getItem(ACTIVE_SESSION_LEASE_KEY) ?? '{}')).toEqual({
        ownerId: 'tab-a',
        expiresAt: 22_000,
      });

      expect(await lockB.acquire()).toBe(false);
      expect(lockB.isHeld()).toBe(false);
      expect(JSON.parse(storage.getItem(ACTIVE_SESSION_LEASE_KEY) ?? '{}').ownerId).toBe('tab-a');

      await lockA.release();
      expect(lockA.isHeld()).toBe(false);
      expect(storage.getItem(ACTIVE_SESSION_LEASE_KEY)).toBeNull();

      expect(await lockB.acquire()).toBe(true);
      expect(JSON.parse(storage.getItem(ACTIVE_SESSION_LEASE_KEY) ?? '{}').ownerId).toBe('tab-b');

      // A stale/expired lease can be taken over; the old owner cannot remove the new lease.
      now += 20_000;
      const lockC = new BrowserSessionLock({
        ownerId: 'tab-c',
        locks: null,
        storage,
        now: () => now,
      });
      try {
        expect(await lockC.acquire()).toBe(true);
        expect(JSON.parse(storage.getItem(ACTIVE_SESSION_LEASE_KEY) ?? '{}').ownerId).toBe('tab-c');
        await lockB.release();
        expect(JSON.parse(storage.getItem(ACTIVE_SESSION_LEASE_KEY) ?? '{}').ownerId).toBe('tab-c');
      } finally {
        await lockC.release();
      }
      expect(storage.getItem(ACTIVE_SESSION_LEASE_KEY)).toBeNull();
    } finally {
      await lockA.release();
      await lockB.release();
    }
  });

  it('treats corrupt lease JSON as absent and degrades to an in-memory lock without storage', async () => {
    const storage = memoryStorage();
    storage.setItem(ACTIVE_SESSION_LEASE_KEY, '{not-json');
    const lock = new BrowserSessionLock({
      ownerId: 'tab-x',
      locks: null,
      storage,
      now: () => 5_000,
    });
    try {
      expect(await lock.acquire()).toBe(true);
      expect(JSON.parse(storage.getItem(ACTIVE_SESSION_LEASE_KEY) ?? '{}')).toEqual({
        ownerId: 'tab-x',
        expiresAt: 17_000,
      });
    } finally {
      await lock.release();
    }

    const onError = vi.fn();
    const memoryLock = new BrowserSessionLock({
      ownerId: 'memory',
      locks: null,
      storage: null,
      onError,
    });
    expect(await memoryLock.acquire()).toBe(true);
    expect(memoryLock.isHeld()).toBe(true);
    expect(onError).toHaveBeenCalled();
    await memoryLock.release();
    expect(memoryLock.isHeld()).toBe(false);
  });
});

describe('BrowserSessionLock — Web Locks primary path', () => {
  it('acquires the named lock with ifAvailable, rejects a second owner and releases', async () => {
    const locks = new FakeLockManager();
    const storage = memoryStorage();
    const lockA = new BrowserSessionLock({
      ownerId: 'web-a',
      locks,
      storage,
      now: () => 1_000,
    });
    const lockB = new BrowserSessionLock({
      ownerId: 'web-b',
      locks,
      storage,
      now: () => 1_000,
    });

    expect(await lockA.acquire()).toBe(true);
    expect(lockA.isHeld()).toBe(true);
    expect(locks.calls[0]).toEqual({ name: ACTIVE_SESSION_LOCK_NAME, ifAvailable: true });
    expect(storage.data.size).toBe(0); // fallback storage untouched
    expect(await lockB.acquire()).toBe(false);
    expect(lockB.isHeld()).toBe(false);

    await lockA.release();
    expect(lockA.isHeld()).toBe(false);
    expect(locks.held).toBeNull();

    expect(await lockB.acquire()).toBe(true);
    await lockB.release();
    expect(locks.held).toBeNull();
  });

  it('reports request failures as a failed acquisition and never leaks held state', async () => {
    const locks = new FakeLockManager();
    locks.failWith = new Error('lock manager unavailable');
    const onError = vi.fn();
    const lock = new BrowserSessionLock({ ownerId: 'web-error', locks, onError });
    expect(await lock.acquire()).toBe(false);
    expect(lock.isHeld()).toBe(false);
    expect(onError).toHaveBeenCalled();
    await lock.release();
    expect(lock.isHeld()).toBe(false);
  });
});
