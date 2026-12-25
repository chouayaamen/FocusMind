import { describe, expect, it, vi } from 'vitest';
import {
  createGuardedFetch,
  installNetworkGuard,
  isAllowedUrl,
  readBlockedNetworkAttempts,
} from './network-guard';

const BASE = 'http://127.0.0.1:4173/session';

describe('isAllowedUrl', () => {
  it.each([
    ['/models/face_landmarker.task', true],
    ['http://127.0.0.1:4173/wasm/mediapipe/vision_bundle.js', true],
    ['blob:http://127.0.0.1:4173/abc', true],
    ['data:application/octet-stream;base64,AAA', true],
    ['ws://127.0.0.1:4173/hmr', true],
    ['https://odml.pa.googleapis.com/v1/log', false],
    ['http://127.0.0.1:4174/other-port', false],
    ['https://example.com/script.js', false],
    ['//evil.example/path', false],
    ['javascript:alert(1)', false],
    ['http://[invalid', false],
  ])('allows only local targets: %s -> %s', (url, allowed) => {
    expect(isAllowedUrl(url, BASE)).toBe(allowed);
  });

  it('rejects WebSockets on a different host or port and allows same host/port (dev HMR)', () => {
    expect(isAllowedUrl('wss://example.com/socket', BASE)).toBe(false);
    expect(isAllowedUrl('wss://127.0.0.1:4443/socket', BASE)).toBe(false);
    expect(isAllowedUrl('wss://127.0.0.1:4173/socket', BASE)).toBe(true);
  });
});

describe('createGuardedFetch', () => {
  it('passes same-origin fetches to the original implementation', async () => {
    const original = vi.fn(async () => new Response('local'));
    const guarded = createGuardedFetch(original as unknown as typeof fetch, BASE);
    const response = await guarded('/models/face_landmarker.task');
    expect(response.ok).toBe(true);
    expect(original).toHaveBeenCalledWith('/models/face_landmarker.task', undefined);
  });

  it('rejects non-local fetches without calling the original implementation', async () => {
    const original = vi.fn(async () => new Response('should not happen'));
    const guarded = createGuardedFetch(original as unknown as typeof fetch, BASE);
    await expect(guarded('https://odml.pa.googleapis.com/v1/log')).rejects.toMatchObject({
      name: 'NETWORK_BLOCKED',
    });
    expect(original).not.toHaveBeenCalled();
  });
});

describe('installNetworkGuard', () => {
  function createFakeTarget() {
    const fetchSpy = vi.fn(async () => new Response('ok'));
    const beaconSpy = vi.fn((...args: unknown[]) => {
      void args;
      return true;
    });
    class FakeXHR {
      open(...args: unknown[]): void {
        void args;
      }
    }
    class FakeWebSocket {
      static created: Array<string | URL> = [];
      constructor(public url: string | URL) {
        FakeWebSocket.created.push(url);
      }
    }
    class FakeEventSource {
      static created: Array<string | URL> = [];
      constructor(public url: string | URL) {
        FakeEventSource.created.push(url);
      }
    }
    class FakeWorker {
      static created: Array<{ url: string | URL; options?: WorkerOptions }> = [];
      constructor(url: string | URL, options?: WorkerOptions) {
        FakeWorker.created.push({ url, options });
      }
    }
    const openSpy = vi.spyOn(FakeXHR.prototype, 'open');
    const target = {
      location: { href: BASE },
      fetch: fetchSpy,
      navigator: { sendBeacon: beaconSpy },
      XMLHttpRequest: FakeXHR,
      WebSocket: FakeWebSocket,
      EventSource: FakeEventSource,
      Worker: FakeWorker,
    };
    return {
      target: target as unknown as Window,
      raw: target,
      fetchSpy,
      beaconSpy,
      openSpy,
      FakeWebSocket,
      FakeEventSource,
      FakeWorker,
    };
  }

  it('blocks every non-local channel, lets same-origin traffic through and counts blocked attempts', async () => {
    const fake = createFakeTarget();
    const { target, raw } = fake;
    const result = installNetworkGuard(target);
    const external = 'https://odml.pa.googleapis.com/v1/log';

    await expect(target.fetch(external)).rejects.toMatchObject({ name: 'NETWORK_BLOCKED' });
    expect(fake.fetchSpy).not.toHaveBeenCalled();
    await expect(target.fetch('/models/face_landmarker.task')).resolves.toBeDefined();
    expect(fake.fetchSpy).toHaveBeenCalledTimes(1);
    expect(result.blockedAttempts()).toBe(1);

    const xhr = new raw.XMLHttpRequest();
    expect(() => xhr.open('POST', external)).toThrow(/blocked/);
    expect(fake.openSpy).not.toHaveBeenCalled();
    xhr.open('GET', '/local');
    expect(fake.openSpy).toHaveBeenCalledTimes(1);

    expect(() => new raw.WebSocket('wss://example.com/socket')).toThrow(/blocked/);
    expect(fake.FakeWebSocket.created).toEqual([]);
    new raw.WebSocket('ws://127.0.0.1:4173/hmr');
    expect(fake.FakeWebSocket.created).toEqual(['ws://127.0.0.1:4173/hmr']);

    expect(() => new raw.EventSource('https://example.com/events')).toThrow(/blocked/);
    expect(fake.FakeEventSource.created).toEqual([]);
    new raw.EventSource('/events');
    expect(fake.FakeEventSource.created).toEqual(['/events']);

    expect(() => new raw.Worker('https://cdn.example/worker.js')).toThrow(/blocked/);
    new raw.Worker('/workers/vision.worker.js');
    expect(fake.FakeWorker.created).toEqual([
      { url: '/workers/vision.worker.js', options: undefined },
    ]);

    expect(raw.navigator.sendBeacon(external, 'payload')).toBe(false);
    expect(fake.beaconSpy).not.toHaveBeenCalled();
    expect(raw.navigator.sendBeacon('/local', 'payload')).toBe(true);
    expect(fake.beaconSpy).toHaveBeenCalledTimes(1);

    // 6 external attempts blocked: fetch, XHR, WebSocket, EventSource, Worker, sendBeacon.
    expect(result.blockedAttempts()).toBe(6);
    expect(readBlockedNetworkAttempts(target)).toBe(6);

    // Idempotent second install keeps the same counter and does not double-wrap.
    const second = installNetworkGuard(target);
    expect(second.blockedAttempts()).toBe(6);
    await expect(target.fetch(external)).rejects.toMatchObject({ name: 'NETWORK_BLOCKED' });
    expect(second.blockedAttempts()).toBe(7);
  });
});
