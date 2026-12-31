export const WAVE_BOX = { width: 1440, height: 100 } as const;

export const WAVE_SHAPES = {
  swell: { cycles: 1.25, phase: 0.08, ripple: 0.1 },
  roll: { cycles: 1.5, phase: 0.42, ripple: 0.08 },
  drift: { cycles: 1.1, phase: 0.62, ripple: 0.14 },
  tide: { cycles: 1.4, phase: 0.86, ripple: 0.06 },
  cradle: { cycles: 1.25, phase: 0.875, ripple: 0.06 },
  twin: { cycles: 2, phase: 0, ripple: 0 },
  lean: { cycles: 1.43, phase: 0.714, ripple: 0 },
  crest: { cycles: 1.5, phase: 0, ripple: 0 },
} as const;

export type WaveShape = keyof typeof WAVE_SHAPES;
export type WaveEdge = 'top' | 'bottom';

const SEGMENTS = 24;
const TURN = Math.PI * 2;

export function waveLevel(shape: WaveShape, x: number): number {
  const { cycles, phase, ripple } = WAVE_SHAPES[shape];
  const main = 0.5 - 0.5 * Math.cos(TURN * (cycles * x + phase));
  const small = 0.5 - 0.5 * Math.cos(TURN * (cycles * 2.3 * x + phase * 3));
  return (1 - ripple) * main + ripple * small;
}

function waveSlope(shape: WaveShape, x: number): number {
  const { cycles, phase, ripple } = WAVE_SHAPES[shape];
  const main = 0.5 * TURN * cycles * Math.sin(TURN * (cycles * x + phase));
  const small = 0.5 * TURN * cycles * 2.3 * Math.sin(TURN * (cycles * 2.3 * x + phase * 3));
  return (1 - ripple) * main + ripple * small;
}

const round = (value: number) => Math.round(value * 100) / 100;

export function wavePath(
  edge: WaveEdge,
  shape: WaveShape,
  box: { height?: number; from?: number; to?: number } = {}
): string {
  const height = box.height ?? WAVE_BOX.height;
  const from = box.from ?? height * 0.06;
  const to = box.to ?? height * 0.96;
  const reach = to - from;
  const y = (x: number) => from + reach * waveLevel(shape, x);
  const dy = (x: number) => reach * waveSlope(shape, x);
  const third = 1 / SEGMENTS / 3;

  const pieces: string[] = [];
  for (let index = 0; index < SEGMENTS; index += 1) {
    const forward = edge === 'bottom';
    const a = forward ? index / SEGMENTS : 1 - index / SEGMENTS;
    const b = forward ? (index + 1) / SEGMENTS : 1 - (index + 1) / SEGMENTS;
    const turn = forward ? 1 : -1;
    pieces.push(
      `C${round((a + turn * third) * WAVE_BOX.width)} ${round(y(a) + turn * dy(a) * third)} ${round(
        (b - turn * third) * WAVE_BOX.width
      )} ${round(y(b) - turn * dy(b) * third)} ${round(b * WAVE_BOX.width)} ${round(y(b))}`
    );
  }

  return edge === 'bottom'
    ? `M0 ${height}V${round(y(0))}${pieces.join('')}V${height}Z`
    : `M0 0H${WAVE_BOX.width}V${round(y(1))}${pieces.join('')}Z`;
}

export function waveMask(shape: WaveShape, box: { height: number; from: number; to: number }): string {
  const drawing = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WAVE_BOX.width} ${box.height}" preserveAspectRatio="none"><path d="${wavePath(
    'bottom',
    shape,
    box
  )}"/></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(drawing)}")`;
}
