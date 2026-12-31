import { WAVE_BOX, wavePath, type WaveEdge, type WaveShape } from '@/utils/wave';

const PLACES = {
  top: 'top-0 -translate-y-px',
  bottom: 'bottom-0 translate-y-px',
} as const;

export default function Wave({
  edge,
  className,
  shape = 'swell',
  tall = 'h-[48px] sm:h-[80px] lg:h-[calc(16*var(--u))]',
  span = [0.06, 0.96],
}: {
  edge: WaveEdge;
  className: string;
  shape?: WaveShape;
  tall?: string;
  span?: readonly [number, number];
}) {
  return (
    <svg
      viewBox={`0 0 ${WAVE_BOX.width} ${WAVE_BOX.height}`}
      preserveAspectRatio="none"
      className={`pointer-events-none absolute left-0 z-[3] block w-full ${tall} ${PLACES[edge]} ${className}`}
      aria-hidden="true"
      data-divider={edge}
      data-shape={shape}
    >
      <path
        d={wavePath(edge, shape, { from: span[0] * WAVE_BOX.height, to: span[1] * WAVE_BOX.height })}
        fill="currentColor"
      />
    </svg>
  );
}
