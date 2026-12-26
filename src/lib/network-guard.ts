/**
 * FocusMind AI — runtime local-network guard (ADR-0005, defence in depth).
 *
 * The primary enforcement is the strict CSP response header (`connect-src 'self'`). Because
 * @mediapipe/tasks-vision 1.5.0 constructs a usage logger that POSTs to
 * `https://odml.pa.googleapis.com/v1/log` with no opt-out, this guard additionally rejects
 * any non-same-origin `fetch`, XHR, WebSocket, EventSource, sendBeacon or Worker request at
 * runtime, increments a local diagnostic counter, and never sends or logs user data.
 */

const BLOCKED_CODE = 'NETWORK_BLOCKED';

function toHref(input: unknown): string {
  if (typeof input === 'string') return input;
  if (input instanceof URL) return input.href;
  if (input && typeof input === 'object' && 'url' in input) {
    return String((input as { url?: unknown }).url ?? '');
  }
  return String(input);
}

/**
 * Exact Supabase project origin configured at build time (AUTH_ARCHITECTURE §6).
 * Only this origin is added to the allowlist; every other cross-origin request stays blocked.
 */
export function configuredAuthOrigins(): readonly string[] {
  const env = (import.meta as unknown as { env?: Record<string, unknown> }).env;
  const raw = typeof env?.VITE_SUPABASE_URL === 'string' ? env.VITE_SUPABASE_URL.trim() : '';
  if (!raw) return [];
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return [];
    return [parsed.origin];
  } catch {
    return [];
  }
}

export function isAllowedUrl(
  input: string | URL,
  baseHref: string,
  authOrigins: readonly string[] = configuredAuthOrigins(),
): boolean {
  let url: URL;
  let base: URL;
  try {
    base = new URL(baseHref);
    url = new URL(typeof input === 'string' ? input : input.href, base);
  } catch {
    return false;
  }
  if (url.protocol === 'data:' || url.protocol === 'blob:') return true;
  if (url.origin === base.origin) return true;
  // Narrow cloud-auth allowlist: exact configured Supabase origin only (never wildcards).
  if (authOrigins.includes(url.origin)) return true;
  // Dev HMR / same-host WebSocket connections only.
  return isSameHostWebSocket(url, base);
}

function isSameHostWebSocket(url: URL, base: URL): boolean {
  if (url.protocol !== 'ws:' && url.protocol !== 'wss:') return false;
  if (base.protocol !== 'http:' && base.protocol !== 'https:') return false;
  if (url.hostname !== base.hostname) return false;
  const urlPort = url.port || (url.protocol === 'wss:' ? '443' : '80');
  const basePort = base.port || (base.protocol === 'https:' ? '443' : '80');
  return urlPort === basePort;
}

function blockedError(url: string): Error {
  const error = new Error(`Non-local network request blocked by FocusMind network guard: ${url}`);
  error.name = BLOCKED_CODE;
  return error;
}

export function createGuardedFetch(originalFetch: typeof fetch, baseHref: string): typeof fetch {
  return ((input: RequestInfo | URL, init?: RequestInit) => {
    const raw = toHref(input);
    if (!isAllowedUrl(raw, baseHref)) {
      return Promise.reject(blockedError(raw));
    }
    return originalFetch(input, init);
  }) as typeof fetch;
}

export interface NetworkGuardInstallResult {
  blockedAttempts: () => number;
}

const INSTALLED_FLAG = '__focusmindNetworkGuardInstalled';
const COUNTER_KEY = '__focusmindNetworkGuardCount';

type PatchableTarget = Window & Record<string, unknown>;

function patchProperty(object: object, key: PropertyKey, descriptor: PropertyDescriptor): void {
  try {
    Object.defineProperty(object, key, { configurable: true, writable: true, ...descriptor });
  } catch {
    // A non-configurable browser property cannot be patched without breaking the page;
    // CSP still blocks the request at the network layer.
  }
}

/**
 * Installs the guard on the main thread before any MediaPipe code can run. Idempotent.
 */
export function installNetworkGuard(target: Window = window): NetworkGuardInstallResult {
  const holder = target as unknown as PatchableTarget;
  const globals = target as unknown as typeof globalThis;
  const baseHref = target.location.href;
  const existing = holder[COUNTER_KEY] as (() => number) | undefined;
  if (holder[INSTALLED_FLAG] && typeof existing === 'function') {
    return { blockedAttempts: existing };
  }

  let blocked = 0;
  holder[INSTALLED_FLAG] = true;
  holder[COUNTER_KEY] = () => blocked;

  const originalFetch = target.fetch?.bind(target);
  if (typeof originalFetch === 'function') {
    patchProperty(target, 'fetch', {
      value: (input: RequestInfo | URL, init?: RequestInit) => {
        const raw = toHref(input);
        if (!isAllowedUrl(raw, baseHref)) {
          blocked += 1;
          return Promise.reject(blockedError(raw));
        }
        return originalFetch(input, init);
      },
    });
  }

  if (typeof globals.XMLHttpRequest !== 'undefined') {
    const XHR = globals.XMLHttpRequest;
    const originalOpen = XHR.prototype.open;
    if (typeof originalOpen === 'function') {
      patchProperty(XHR.prototype, 'open', {
        value: function guardedOpen(
          this: XMLHttpRequest,
          method: string,
          url: string | URL,
          ...rest: unknown[]
        ) {
          const raw = typeof url === 'string' ? url : url.href;
          if (!isAllowedUrl(raw, baseHref)) {
            blocked += 1;
            throw blockedError(raw);
          }
          return (originalOpen as (...args: unknown[]) => void).call(this, method, url, ...rest);
        },
      });
    }
  }

  if (typeof globals.WebSocket !== 'undefined') {
    const OriginalWebSocket = globals.WebSocket;
    const GuardedWebSocket = function GuardedWebSocket(
      url: string | URL,
      protocols?: string | string[],
    ) {
      const raw = typeof url === 'string' ? url : url.href;
      if (!isAllowedUrl(raw, baseHref)) {
        blocked += 1;
        throw blockedError(raw);
      }
      return protocols === undefined
        ? new OriginalWebSocket(url)
        : new OriginalWebSocket(url, protocols);
    } as unknown as typeof WebSocket;
    GuardedWebSocket.prototype = OriginalWebSocket.prototype;
    Object.setPrototypeOf(GuardedWebSocket, OriginalWebSocket);
    patchProperty(target, 'WebSocket', { value: GuardedWebSocket });
  }

  if (typeof globals.EventSource !== 'undefined') {
    const OriginalEventSource = globals.EventSource;
    const GuardedEventSource = function GuardedEventSource(
      url: string | URL,
      init?: EventSourceInit,
    ) {
      const raw = typeof url === 'string' ? url : url.href;
      if (!isAllowedUrl(raw, baseHref)) {
        blocked += 1;
        throw blockedError(raw);
      }
      return new OriginalEventSource(url, init);
    } as unknown as typeof EventSource;
    GuardedEventSource.prototype = OriginalEventSource.prototype;
    Object.setPrototypeOf(GuardedEventSource, OriginalEventSource);
    patchProperty(target, 'EventSource', { value: GuardedEventSource });
  }

  if (typeof globals.Worker !== 'undefined') {
    const OriginalWorker = globals.Worker;
    const GuardedWorker = function GuardedWorker(scriptURL: string | URL, options?: WorkerOptions) {
      const raw = typeof scriptURL === 'string' ? scriptURL : scriptURL.href;
      if (!isAllowedUrl(raw, baseHref)) {
        blocked += 1;
        throw blockedError(raw);
      }
      return options === undefined
        ? new OriginalWorker(scriptURL)
        : new OriginalWorker(scriptURL, options);
    } as unknown as typeof Worker;
    GuardedWorker.prototype = OriginalWorker.prototype;
    Object.setPrototypeOf(GuardedWorker, OriginalWorker);
    patchProperty(target, 'Worker', { value: GuardedWorker });
  }

  if (target.navigator && typeof target.navigator.sendBeacon === 'function') {
    const originalSendBeacon = target.navigator.sendBeacon.bind(target.navigator);
    patchProperty(target.navigator, 'sendBeacon', {
      value: (url: string | URL, data?: BodyInit | null) => {
        const raw = typeof url === 'string' ? url : url.href;
        if (!isAllowedUrl(raw, baseHref)) {
          blocked += 1;
          return false;
        }
        return originalSendBeacon(url, data);
      },
    });
  }

  return { blockedAttempts: () => blocked };
}

/** Diagnostic read used by validation harnesses (count only; never any payload). */
export function readBlockedNetworkAttempts(target: Window = window): number {
  const holder = target as unknown as Partial<Record<string, unknown>>;
  const counter = holder[COUNTER_KEY];
  return typeof counter === 'function' ? (counter as () => number)() : 0;
}
