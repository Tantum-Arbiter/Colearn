import { CSSProperties } from 'react';

export type Life =
  | { kind: 'twinkle'; x: number; y: number; size: number; tone?: 'gold' | 'white' }
  | { kind: 'glow'; x: number; y: number; size: number; tone?: 'gold' | 'moon' | 'window' }
  | { kind: 'firefly'; x: number; y: number; dx: number; dy: number };

const GLOWS = {
  gold: 'radial-gradient(circle, rgba(255, 214, 120, 0.55) 0%, rgba(255, 190, 90, 0.22) 38%, rgba(255, 190, 90, 0) 70%)',
  moon: 'radial-gradient(circle, rgba(255, 244, 196, 0.42) 0%, rgba(255, 232, 160, 0.16) 42%, rgba(255, 232, 160, 0) 70%)',
  window: 'radial-gradient(circle, rgba(255, 196, 92, 0.85) 0%, rgba(255, 170, 70, 0.35) 40%, rgba(255, 170, 70, 0) 72%)',
} as const;

const STAR = 'M12 0C12.8 7 17 11.2 24 12C17 12.8 12.8 17 12 24C11.2 17 7 12.8 0 12C7 11.2 11.2 7 12 0Z';

export default function SceneLife({
  band,
  unit,
  items,
  className = '',
}: {
  band: { w: number; h: number };
  unit: '--u' | '--v' | '--w';
  items: Life[];
  className?: string;
}) {
  const at = (x: number, y: number, size: number): CSSProperties => ({
    left: `${(x / band.w) * 100}%`,
    top: `${(y / band.h) * 100}%`,
    width: `calc(${size} * var(${unit}))`,
    height: `calc(${size} * var(${unit}))`,
    marginLeft: `calc(${-size / 2} * var(${unit}))`,
    marginTop: `calc(${-size / 2} * var(${unit}))`,
  });

  return (
    <div data-life className={`pointer-events-none absolute inset-0 ${className}`} aria-hidden="true">
      {items.map((item, index) => {
        const delay = `${-((index * 1.37) % 5).toFixed(2)}s`;
        if (item.kind === 'twinkle') {
          return (
            <svg
              key={index}
              data-life-item="twinkle"
              viewBox="0 0 24 24"
              className={`absolute animate-shimmer ${item.tone === 'white' ? 'text-white' : 'text-[#FFE7A0]'}`}
              style={{ ...at(item.x, item.y, item.size), animationDelay: delay, animationDuration: `${4 + (index % 4) * 0.9}s` }}
            >
              <path d={STAR} fill="currentColor" />
            </svg>
          );
        }
        if (item.kind === 'glow') {
          const tone = item.tone ?? 'gold';
          return (
            <span
              key={index}
              data-life-item={tone === 'window' ? 'flicker' : 'glow'}
              className={`absolute rounded-full mix-blend-screen ${tone === 'window' ? 'animate-flicker' : 'animate-glow'}`}
              style={{
                ...at(item.x, item.y, item.size),
                background: GLOWS[tone],
                animationDelay: delay,
                animationDuration: tone === 'moon' ? '6.5s' : undefined,
              }}
            />
          );
        }
        return (
          <span
            key={index}
            data-life-item="firefly"
            className="absolute animate-firefly rounded-full bg-[#FFEDB0]"
            style={
              {
                ...at(item.x, item.y, 2.4),
                boxShadow: `0 0 calc(6 * var(${unit})) calc(1.6 * var(${unit})) rgba(255, 214, 110, 0.65)`,
                '--fx': `calc(${item.dx} * var(${unit}))`,
                '--fy': `calc(${item.dy} * var(${unit}))`,
                animationDuration: `${7.5 + (index % 5) * 1.2}s`,
                animationDelay: `${-index * 1.9}s`,
              } as CSSProperties
            }
          />
        );
      })}
    </div>
  );
}
