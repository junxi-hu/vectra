import type { CompileResult } from '../language/compiler';
import { PreviewRenderer } from '../runtime/preview';
import type { WorkerToMain } from '../runtime/protocol';
import ChiWorker from '../runtime/chi.worker.ts?worker';

export interface RuntimeLog {
  level: 'info' | 'warn' | 'error';
  text: string;
  time: string;
}

export interface RunnerCallbacks {
  onLogs: (logs: RuntimeLog[]) => void;
  onStatus: (status: 'idle' | 'running' | 'done' | 'error', elapsed?: number) => void;
  onError: (message: string, line?: number, column?: number) => void;
  onFrame: (fps: number, ms: number) => void;
}

export class Runner {
  private worker: Worker | undefined;
  private raf = 0;
  private runId = 0;
  private lastFrame = 0;
  private frameCount = 0;
  private fpsTime = 0;
  private busy = false;

  constructor(
    private renderer: PreviewRenderer,
    private callbacks: RunnerCallbacks,
  ) {}

  get isRunning(): boolean {
    return this.busy;
  }

  start(compiled: CompileResult): void {
    const initialInput = this.renderer.frameInput();
    this.stop(false);
    const id = ++this.runId;
    this.busy = true;
    this.renderer.markRunning();
    this.callbacks.onStatus('running');

    const worker = new ChiWorker();
    this.worker = worker;

    worker.onmessage = (event: MessageEvent<WorkerToMain>) => {
      if (id !== this.runId) return;
      const message = event.data;
      if (message.type === 'logs') {
        const time = new Date().toLocaleTimeString('zh-CN', { hour12: false });
        this.callbacks.onLogs(message.logs.map((log) => ({ ...log, time })));
        return;
      }
      if (message.type === 'present') {
        const start = performance.now();
        try {
          this.renderer.present(message.draw, message.three, message.audio, message.ui);
        } catch (error) {
          this.fail((error as Error).message);
          return;
        }
        if (!message.wait) return;

        const now = performance.now();
        if (!this.lastFrame) this.lastFrame = now;
        const elapsed = now - this.lastFrame;
        this.lastFrame = now;
        this.frameCount++;
        this.fpsTime += elapsed;
        if (this.fpsTime >= 500) {
          this.callbacks.onFrame(this.frameCount * 1000 / this.fpsTime, performance.now() - start);
          this.frameCount = 0;
          this.fpsTime = 0;
        }

        cancelAnimationFrame(this.raf);
        this.raf = requestAnimationFrame(() => {
          if (id !== this.runId || !this.worker) return;
          const input = this.renderer.frameInput();
          const dt = Math.min(0.1, Math.max(0.0001, elapsed / 1000));
          this.renderer.endFrame();
          worker.postMessage({ type: 'frame-ack', dt, input });
        });
        return;
      }
      if (message.type === 'done') {
        this.busy = false;
        this.callbacks.onStatus(message.ok ? 'done' : 'error', message.elapsed);
        if (!message.ok && message.error) {
          this.callbacks.onError(message.error.message, message.error.line, message.error.column);
        }
        worker.terminate();
        if (this.worker === worker) this.worker = undefined;
      }
    };

    worker.onerror = (event) => {
      if (id !== this.runId) return;
      this.fail(event.message || 'Worker 运行失败');
    };

    worker.postMessage({
      type: 'start',
      code: compiled.code,
      source: '',
      lineMap: [...compiled.lineMap.entries()],
      width: initialInput.width,
      height: initialInput.height,
    });
  }

  private fail(message: string): void {
    this.busy = false;
    this.callbacks.onStatus('error');
    this.callbacks.onError(message);
    this.worker?.terminate();
    this.worker = undefined;
    cancelAnimationFrame(this.raf);
  }

  stop(notify = true): void {
    this.runId++;
    cancelAnimationFrame(this.raf);
    this.worker?.terminate();
    this.worker = undefined;
    this.busy = false;
    this.lastFrame = 0;
    this.frameCount = 0;
    this.fpsTime = 0;
    this.renderer.stopAudio();
    if (notify) {
      this.callbacks.onStatus('idle');
      this.renderer.clear();
    }
  }

  clearPreview(): void {
    this.renderer.clear();
  }
}
