import type { ScreenFrame } from './place-geometry';

export type SequenceEvent =
  | { type: 'first-action-shown' }
  | { type: 'counted'; id: string; count: number }
  | { type: 'repair'; id: string }
  | { type: 'complete'; choice: string };

export interface SequenceState {
  placed: (string | null)[];
  selected: string | null;
  repairs: number;
}

export interface SequenceStep {
  state: SequenceState;
  event: Exclude<SequenceEvent, { type: 'first-action-shown' }> | null;
}

export const MODEL_AFTER = 2;

export function startingSequence(count: number): SequenceState {
  return { placed: Array.from({ length: Math.max(count, 0) }, () => null), selected: null, repairs: 0 };
}

function scoreOf(seed: string, id: string): number {
  const text = `${seed}:${id}`;
  let hash = 5381;
  for (let index = 0; index < text.length; index += 1) hash = ((hash * 33) ^ text.charCodeAt(index)) >>> 0;
  return hash;
}

export function dealOrder(ids: readonly string[], seed: string): string[] {
  const dealt = [...ids].sort((a, b) => scoreOf(seed, a) - scoreOf(seed, b) || a.localeCompare(b));
  const solved = dealt.every((id, index) => id === ids[index]);
  return solved && dealt.length > 1 ? [...dealt.slice(1), dealt[0]] : dealt;
}

export function groupsFor(adapter: string, steps: readonly { id: string; label: string }[]): string[] {
  return steps.map((step) => (adapter === 'grapheme_tiles' ? step.label : step.id));
}

function groupOf(order: readonly string[], groups: readonly string[], id: string): string | undefined {
  const index = order.indexOf(id);
  return index >= 0 ? groups[index] : undefined;
}

function settle(state: SequenceState, id: string, slot: number): SequenceStep {
  const placed = state.placed.map((held, index) => (index === slot ? id : held));
  const count = placed.filter((held) => held !== null).length;
  const event: SequenceStep['event'] = placed.every((held) => held !== null) ? { type: 'complete', choice: '' } : { type: 'counted', id, count };
  return { state: { ...state, placed, selected: null }, event };
}

export function tapCard(state: SequenceState, order: readonly string[], groups: readonly string[], id: string, sends: boolean, guided: boolean): SequenceStep {
  if (!order.includes(id)) return { state, event: null };
  const slotHeld = state.placed.indexOf(id);
  if (slotHeld >= 0) {
    if (sends) return { state, event: null };
    const placed = state.placed.map((held, index) => (index === slotHeld ? null : held));
    return { state: { ...state, placed, selected: id }, event: null };
  }
  if (sends) {
    const kin = groupOf(order, groups, id);
    const slot = state.placed.findIndex((held, index) => held === null && (!guided || groups[index] === kin));
    if (slot < 0) return { state, event: null };
    return settle(state, id, slot);
  }
  return { state: { ...state, selected: state.selected === id ? null : id }, event: null };
}

export function tapSlot(state: SequenceState, order: readonly string[], groups: readonly string[], slot: number, guided: boolean): SequenceStep {
  const held = state.selected;
  if (held === null || state.placed[slot] !== null) return { state, event: null };
  if (guided && groups[slot] !== groupOf(order, groups, held)) {
    return { state: { ...state, repairs: state.repairs + 1 }, event: { type: 'repair', id: held } };
  }
  return settle(state, held, slot);
}

export function moveCard(state: SequenceState, order: readonly string[], groups: readonly string[], id: string, direction: -1 | 1, guided: boolean): SequenceStep {
  const slot = state.placed.indexOf(id);
  if (slot < 0) return { state, event: null };
  const target = slot + direction;
  if (target < 0 || target >= state.placed.length) return { state, event: null };
  const neighbour = state.placed[target];
  const fits = groups[target] === groupOf(order, groups, id) && (neighbour === null || groups[slot] === groupOf(order, groups, neighbour));
  if (guided && !fits) {
    return { state: { ...state, repairs: state.repairs + 1 }, event: { type: 'repair', id } };
  }
  const placed = state.placed.map((held, index) => (index === slot ? neighbour : index === target ? id : held));
  return { state: { ...state, placed }, event: null };
}

export function modelledSlot(state: SequenceState, order: readonly string[], groups: readonly string[]): number | null {
  if (state.selected === null || state.repairs < MODEL_AFTER) return null;
  const kin = groupOf(order, groups, state.selected);
  if (kin === undefined) return null;
  const slot = state.placed.findIndex((held, index) => held === null && groups[index] === kin);
  return slot >= 0 ? slot : null;
}

export function trayBeside(zone: ScreenFrame, slots: readonly ScreenFrame[], gap: number): ScreenFrame {
  if (slots.length === 0) return { ...zone };
  const bandTop = Math.min(...slots.map((slot) => slot.top));
  const bandBottom = Math.max(...slots.map((slot) => slot.top + slot.height));
  const above = { ...zone, height: Math.max(0, Math.min(zone.top + zone.height, bandTop - gap) - zone.top) };
  const belowTop = Math.max(zone.top, bandBottom + gap);
  const below = { ...zone, top: belowTop, height: Math.max(0, zone.top + zone.height - belowTop) };
  return above.height >= below.height ? above : below;
}

export function fitIn(card: { width: number; height: number }, slot: ScreenFrame): ScreenFrame {
  if (!(card.width > 0) || !(card.height > 0)) return { ...slot };
  const scale = Math.min(slot.width / card.width, slot.height / card.height);
  const width = card.width * scale;
  const height = card.height * scale;
  return { left: slot.left + (slot.width - width) / 2, top: slot.top + (slot.height - height) / 2, width, height };
}
