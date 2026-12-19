/// <reference lib="webworker" />

import type { TextPosition } from '../language/ast';
import { EMPTY_INPUT, type FrameInput, type MainToWorker, type WorkerToMain, type DrawCommand, type ThreeCommand, type AudioCommand, type UiCommand } from './protocol';
import { createRuntimeApis } from './extensions';
import { mathxApi } from './libraries/mathx';
import { statsApi } from './libraries/stats';
import { colorxApi } from './libraries/colorx';

const ctx = self as DedicatedWorkerGlobalScope;
let stopped = false;
let lastTime = performance.now();
let input: FrameInput = { ...EMPTY_INPUT };
let frameResolve: ((dt: number) => void) | undefined;
let frameWaiting = false;
let lineMap = new Map<number, TextPosition>();
let logs: { level: 'info' | 'warn' | 'error'; text: string }[] = [];
let logTimer: number | undefined;
let drawCommands: DrawCommand[] = [];
let threeCommands: ThreeCommand[] = [];
let audioCommands: AudioCommand[] = [];
let uiCommands: UiCommand[] = [];
let startedAt = 0;

function post(message: WorkerToMain): void {
  ctx.postMessage(message);
}

function flushLogs(): void {
  if (!logs.length) return;
  post({ type: 'logs', logs });
  logs = [];
  logTimer = undefined;
}

function format(value: unknown, depth = 0): string {
  if (value === null) return 'null';
  if (value === undefined) return 'undefined';
  if (typeof value === 'string') return value;
  if (typeof value === 'number') {
    if (Number.isInteger(value)) return String(value);
    return String(Number(value.toFixed(6)));
  }
  if (typeof value === 'boolean') return value ? 'true' : 'false';
  if (ArrayBuffer.isView(value)) {
    const array = value as unknown as ArrayLike<number>;
    const count = Math.min(array.length, 24);
    const items = Array.from({ length: count }, (_, i) => format(array[i]));
    return `${value.constructor.name}(${array.length}) [${items.join(', ')}${array.length > count ? ', …' : ''}]`;
  }
  if (Array.isArray(value)) {
    if (depth > 2) return '[…]';
    return `[${value.slice(0, 32).map((item) => format(item, depth + 1)).join(', ')}${value.length > 32 ? ', …' : ''}]`;
  }
  if (typeof value === 'object') {
    if (depth > 1) return '{…}';
    const entries = Object.entries(value as Record<string, unknown>).slice(0, 16);
    return `{ ${entries.map(([key, item]) => `${key}: ${format(item, depth + 1)}`).join(', ')} }`;
  }
  return String(value);
}

function print(...values: unknown[]): void {
  logs.push({ level: 'info', text: values.map(format).join(' ') });
  if (logs.length > 120) flushLogs();
  else if (logTimer === undefined) logTimer = setTimeout(flushLogs, 40) as unknown as number;
}

const extensionApis = createRuntimeApis({
  now: () => (performance.now() - startedAt) / 1000,
  print,
});

function present(wait: boolean): Promise<number> {
  if (stopped) return Promise.reject(new DOMException('程序已停止', 'AbortError'));
  flushLogs();
  post({ type: 'present', draw: drawCommands, three: threeCommands, audio: audioCommands, ui: uiCommands, wait });
  drawCommands = [];
  threeCommands = [];
  audioCommands = [];
  uiCommands = [];
  if (!wait) return Promise.resolve(0);
  lastTime = performance.now();
  return new Promise<number>((resolve) => {
    frameWaiting = true;
    frameResolve = resolve;
  });
}

const host = {
  print,
  time: () => (performance.now() - startedAt) / 1000,
  frame: () => present(true),
  sleep: (ms: number) => new Promise<void>((resolve, reject) => {
    if (stopped) {
      reject(new DOMException('程序已停止', 'AbortError'));
      return;
    }
    const timer = setTimeout(() => {
      if (stopped) reject(new DOMException('程序已停止', 'AbortError'));
      else resolve();
    }, Math.max(0, Math.min(60_000, Number(ms) || 0)));
    const poll = setInterval(() => {
      if (stopped) {
        clearTimeout(timer);
        clearInterval(poll);
        reject(new DOMException('程序已停止', 'AbortError'));
      }
    }, 50);
    setTimeout(() => clearInterval(poll), Math.max(1, Number(ms) + 100));
  }),
  exit: () => { throw new DOMException('程序正常结束', 'ChiExit'); },
  assert: (condition: unknown, message = '断言失败') => {
    if (!condition) throw new Error(`断言失败：${message}`);
  },
  rand: (min = 0, max = 1) => min + Math.random() * (max - min),
  clamp: (value: number, min: number, max: number) => Math.max(min, Math.min(max, value)),
  lerp: (a: number, b: number, t: number) => a + (b - a) * t,
  int: (value: unknown) => {
    const n = Number(value);
    return Number.isFinite(n) ? Math.trunc(n) : 0;
  },
  float: (value: unknown) => Number(value) || 0,
  string: format,
  len: (value: unknown) => {
    if (typeof value === 'string' || ArrayBuffer.isView(value) || Array.isArray(value)) return (value as ArrayLike<unknown>).length;
    return 0;
  },
  array: (size: number, initial = 0, kind?: 'int' | 'float') => {
    const length = Math.max(0, Math.min(16_777_216, Math.trunc(Number(size) || 0)));
    const ArrayType = kind === 'int' ? Int32Array : Float64Array;
    const result = new ArrayType(length);
    if (initial !== 0) result.fill(initial);
    return result;
  },
  arrayFrom: (items: number[], kind?: 'int' | 'float') => kind === 'int' ? Int32Array.from(items) : Float64Array.from(items),
  input: {
    key_down: (key: string) => input.down.includes(key.toLowerCase()),
    key_pressed: (key: string) => input.pressed.includes(key.toLowerCase()),
    mouse_x: () => input.mouseX,
    mouse_y: () => input.mouseY,
    mouse_down: (button = 0) => Boolean(input.mouseDown[button]),
  },
  draw: {
    clear: (color: number) => drawCommands.push(['clear', color]),
    rect: (x: number, y: number, w: number, h: number, color: number) => drawCommands.push(['rect', x, y, w, h, color]),
    circle: (x: number, y: number, radius: number, color: number) => drawCommands.push(['circle', x, y, radius, color]),
    line: (x1: number, y1: number, x2: number, y2: number, width: number, color: number) => drawCommands.push(['line', x1, y1, x2, y2, width, color]),
    ellipse: (x: number, y: number, radiusX: number, radiusY: number, color: number) => drawCommands.push(['ellipse', x, y, radiusX, radiusY, color]),
    round_rect: (x: number, y: number, w: number, h: number, radius: number, color: number) => drawCommands.push(['round_rect', x, y, w, h, radius, color]),
    triangle: (x1: number, y1: number, x2: number, y2: number, x3: number, y3: number, color: number) => drawCommands.push(['triangle', x1, y1, x2, y2, x3, y3, color]),
    arc: (cx: number, cy: number, radius: number, startAngle: number, endAngle: number, width: number, color: number) => drawCommands.push(['arc', cx, cy, radius, startAngle, endAngle, width, color]),
    polygon: (points: ArrayLike<number>, color: number) => drawCommands.push(['polygon', points, color]),
    text: (value: unknown, x: number, y: number, size: number, color: number) => drawCommands.push(['text', format(value), x, y, size, color]),
    screen_width: () => input.width,
    screen_height: () => input.height,
  },
  mathx: mathxApi,
  stats: statsApi,
  colorx: colorxApi,
  ui: {
    ui_button: (id: string, label: string, x: number, y: number): boolean => {
      uiCommands.push(['button', id, label, x, y]);
      const state = input.ui[id];
      return Boolean(state && state.kind === 'button' && state.value === true);
    },
    ui_slider: (id: string, label: string, x: number, y: number, width: number, min: number, max: number, initial?: number): number => {
      const lo = Number(min);
      const hi = Number(max);
      const fallback = initial === undefined ? lo : Number(initial);
      uiCommands.push(['slider', id, label, x, y, width, lo, hi, fallback]);
      const state = input.ui[id];
      if (state && state.kind === 'slider') {
        const value = Number(state.value);
        if (Number.isFinite(value)) return value;
      }
      return fallback;
    },
    ui_checkbox: (id: string, label: string, x: number, y: number, initial = false): boolean => {
      uiCommands.push(['checkbox', id, label, x, y, Boolean(initial)]);
      const state = input.ui[id];
      if (state && state.kind === 'checkbox') return Boolean(state.value);
      return Boolean(initial);
    },
  },
  audio: {
    tone: (frequency: number, duration: number, volume = 0.08, wave = 'sine') => audioCommands.push(['tone', frequency, duration, volume, wave]),
    audio_volume: (volume: number) => audioCommands.push(['volume', volume]),
    audio_stop: () => audioCommands.push(['stop']),
  },
  three: {},
  ...extensionApis,
  missing: (name: string) => { throw new Error(`函数 ${name} 未注册`); },
};

// 3D 句柄必须由运行时分配，不能依赖“消息条数”（其他 three 命令也会占条数）。
let threeHandle = 0;
host.three = new Proxy({}, {
  get: (_target, property: string) => (...args: number[]) => {
    if (property === 'box' || property === 'sphere') {
      const id = ++threeHandle;
      threeCommands.push([property, ...args, id] as unknown as ThreeCommand);
      return id;
    }
    const commandName = property.replace(/^set_/, '');
    threeCommands.push([commandName, ...args] as unknown as ThreeCommand);
    return undefined;
  },
});

async function execute(code: string): Promise<void> {
  startedAt = performance.now();
  const factory = new Function('__hostArguments', `"use strict";\n${code}`) as (host: unknown, env: unknown) => {
    run: () => Promise<void>;
    main: (() => Promise<void> | void) | null;
  };
  const api = factory(host, {});
  await api.run();
  if (stopped) return;
  if (api.main) await api.main();
  flushLogs();
}

ctx.onmessage = (event: MessageEvent<MainToWorker>) => {
  const message = event.data;
  if (message.type === 'frame-ack') {
    input = message.input;
    if (frameWaiting) {
      frameWaiting = false;
      const resolve = frameResolve;
      frameResolve = undefined;
      resolve?.(message.dt);
    }
    return;
  }

  if (message.type === 'start') {
    stopped = false;
    lineMap = new Map(message.lineMap);
    input = { ...EMPTY_INPUT, width: message.width, height: message.height };
    execute(message.code).then(() => {
      if (stopped) return;
      present(false).finally(() => {
        flushLogs();
        post({ type: 'done', ok: true, elapsed: (performance.now() - startedAt) / 1000 });
      });
    }).catch((error: unknown) => {
      if (error instanceof DOMException && error.name === 'ChiExit') {
        present(false).finally(() => post({ type: 'done', ok: true, elapsed: (performance.now() - startedAt) / 1000 }));
        return;
      }
      const err = error as Error & { stack?: string };
      let line: number | undefined;
      let column: number | undefined;
      const match = err.stack?.match(/<anonymous>:(\d+):(\d+)/);
      if (match) {
        const generatedLine = Number(match[1]) - 2;
        const original = lineMap.get(generatedLine) ?? lineMap.get(generatedLine - 1);
        if (original) {
          line = original.line;
          column = original.column;
        }
      }
      logs.push({ level: 'error', text: err.message || String(error) });
      flushLogs();
      post({
        type: 'done',
        ok: false,
        error: { message: err.message || String(error), line, column, stack: err.stack },
        elapsed: (performance.now() - startedAt) / 1000,
      });
    });
  }
};

// 主线程终止 Worker 时不需要额外消息；保留接口以便未来协作式中断。
export function requestStop(): void { stopped = true; }
