import Image from 'next/image';

export default function MoonlitHills({ className = '' }: { className?: string }) {
  return (
    <div data-moonlit className={`pointer-events-none aspect-[2172/663] select-none ${className}`} aria-hidden="true">
      <Image
        data-layer="painting"
        src="/art/mock/moonlit.webp"
        alt=""
        width={2172}
        height={663}
        sizes="(min-width: 1024px) 100vw, (min-width: 640px) 160vw, 220vw"
        className="absolute inset-0 h-full w-full"
        draggable={false}
      />
      <span
        data-moon-glow
        className="moonlit-glow absolute left-[88.8%] top-[67.8%] aspect-square w-[22%] rounded-full bg-[radial-gradient(circle,rgba(255,240,180,0.3)_0%,rgba(255,214,150,0.17)_22%,rgba(226,170,214,0.08)_42%,rgba(226,170,214,0)_66%)] mix-blend-screen"
      />
      <span data-moon className="absolute left-[84.5%] top-[53.7%] aspect-square w-[8.6%] overflow-hidden rounded-full">
        <span className="moonlit-shine absolute inset-0 rounded-full bg-[radial-gradient(circle_at_34%_30%,rgba(255,255,236,0.36)_0%,rgba(255,255,236,0)_52%)] mix-blend-screen" />
      </span>
    </div>
  );
}
