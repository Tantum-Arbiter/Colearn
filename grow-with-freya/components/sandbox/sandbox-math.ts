import type { ScreenFrame } from '@/components/experience/engines/place/place-geometry';

export interface MasterPoint {
  x: number;
  y: number;
}

export interface MasterRect {
  position: MasterPoint;
  size: { width: number; height: number };
}

const PLACES = 4;

function round(value: number): number {
  return Number(value.toFixed(PLACES));
}

function clamp(value: number): number {
  return Math.min(1, Math.max(0, value));
}

/** A touch on screen as fractions of the page master — the space hotspots and patches live in. */
export function pointToMaster(point: { x: number; y: number }, frame: ScreenFrame): MasterPoint | null {
  if (!(frame.width > 0) || !(frame.height > 0)) return null;
  return {
    x: round(clamp((point.x - frame.left) / frame.width)),
    y: round(clamp((point.y - frame.top) / frame.height)),
  };
}

/** Two touch corners, in any order, as the master-fraction patch that would draw between them. */
export function rectToMaster(a: { x: number; y: number }, b: { x: number; y: number }, frame: ScreenFrame): MasterRect | null {
  const first = pointToMaster(a, frame);
  const second = pointToMaster(b, frame);
  if (first === null || second === null) return null;
  const x = Math.min(first.x, second.x);
  const y = Math.min(first.y, second.y);
  return {
    position: { x: round(x), y: round(y) },
    size: { width: round(Math.max(first.x, second.x) - x), height: round(Math.max(first.y, second.y) - y) },
  };
}
