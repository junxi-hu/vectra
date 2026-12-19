import type { TextPosition } from '../language/ast';

export type DrawCommand =
  | ['clear', number]
  | ['rect', number, number, number, number, number]
  | ['circle', number, number, number, number]
  | ['line', number, number, number, number, number, number]
  | ['ellipse', number, number, number, number, number]
  | ['round_rect', number, number, number, number, number, number]
  | ['triangle', number, number, number, number, number, number, number]
  | ['arc', number, number, number, number, number, number, number]
  | ['polygon', ArrayLike<number>, number]
  | ['text', string, number, number, number, number];

export type UiCommand =
  | ['button', string, string, number, number]
  | ['slider', string, string, number, number, number, number, number, number]
  | ['checkbox', string, string, number, number, boolean];

export interface UiInputValue {
  kind: 'button' | 'slider' | 'checkbox';
  value: number | boolean;
}

export type ThreeCommand =
  | ['init']
  | ['background', number]
  | ['camera', number, number, number, number, number, number]
  | ['light', number, number, number, number]
  | ['box', number, number, number, number, number, number, number, number, number]
  | ['sphere', number, number, number, number, number, number, number]
  | ['position', number, number, number, number]
  | ['rotation', number, number, number, number]
  | ['scale', number, number, number, number]
  | ['remove', number]
  | ['render'];

export type AudioCommand =
  | ['tone', number, number, number, string]
  | ['volume', number]
  | ['stop'];

export interface FrameInput {
  down: string[];
  pressed: string[];
  mouseX: number;
  mouseY: number;
  mouseDown: boolean[];
  width: number;
  height: number;
  ui: Record<string, UiInputValue>;
}

export interface PresentMessage {
  type: 'present';
  draw: DrawCommand[];
  three: ThreeCommand[];
  audio: AudioCommand[];
  ui: UiCommand[];
  wait: boolean;
}

export interface LogMessage {
  type: 'logs';
  logs: { level: 'info' | 'warn' | 'error'; text: string }[];
}

export interface RunErrorMessage {
  message: string;
  line?: number;
  column?: number;
  stack?: string;
}

export type WorkerToMain =
  | PresentMessage
  | LogMessage
  | { type: 'done'; ok: boolean; error?: RunErrorMessage; elapsed: number };

export type MainToWorker =
  | { type: 'start'; code: string; source: string; lineMap: [number, TextPosition][]; width: number; height: number }
  | { type: 'frame-ack'; dt: number; input: FrameInput };

export function normalizeKey(key: string): string {
  const value = key.trim().toLowerCase();
  if (value === ' ' || value === 'spacebar') return 'space';
  if (value === 'esc') return 'escape';
  return value;
}

export const EMPTY_INPUT: FrameInput = {
  down: [],
  pressed: [],
  mouseX: 0,
  mouseY: 0,
  mouseDown: [false, false, false],
  width: 960,
  height: 600,
  ui: {},
};
