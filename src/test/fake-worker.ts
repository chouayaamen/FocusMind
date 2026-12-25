export interface PostedWorkerMessage {
  message: unknown;
  transfer?: Transferable[];
}

/**
 * Minimal classic Worker double for VisionWorkerClient unit tests.
 * Mirrors the addEventListener/removeEventListener/postMessage/terminate surface.
 */
export class FakeWorker extends EventTarget {
  static instances: FakeWorker[] = [];

  readonly url: string | URL;
  readonly options?: WorkerOptions;
  readonly posted: PostedWorkerMessage[] = [];
  terminated = false;

  constructor(url: string | URL, options?: WorkerOptions) {
    super();
    this.url = url;
    this.options = options;
    FakeWorker.instances.push(this);
  }

  postMessage(message: unknown, transfer?: Transferable[]): void {
    this.posted.push({ message, transfer });
  }

  terminate(): void {
    this.terminated = true;
  }

  emitMessage(data: unknown): void {
    this.dispatchEvent(new MessageEvent('message', { data }));
  }

  emitError(message = 'worker error'): void {
    const event = new Event('error');
    Object.defineProperty(event, 'message', { value: message });
    this.dispatchEvent(event);
  }

  emitMessageError(): void {
    this.dispatchEvent(new Event('messageerror'));
  }

  lastMessage(): Record<string, unknown> | undefined {
    const entry = this.posted.at(-1);
    return entry ? (entry.message as Record<string, unknown>) : undefined;
  }
}

export function resetFakeWorkers(): void {
  FakeWorker.instances = [];
}
