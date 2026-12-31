type Tone = 'day' | 'night';

const EYEBROW: Record<Tone, string> = {
  day: 'text-poster-teal',
  night: 'text-poster-gold',
};

const TITLE: Record<Tone, string> = {
  day: 'text-poster-navy',
  night: 'text-white',
};

const BODY: Record<Tone, string> = {
  day: 'text-poster-body',
  night: 'text-white/90',
};

export default function SectionHeading({
  eyebrow,
  title,
  intro,
  tone = 'day',
  breakTitleAfter,
  titleClassName = '',
  introClassName = '',
}: {
  eyebrow: string;
  title: string;
  intro?: string;
  tone?: Tone;
  breakTitleAfter?: '.' | ',';
  titleClassName?: string;
  introClassName?: string;
}) {
  const lines = breakTitleAfter ? title.split(breakTitleAfter === '.' ? /(?<=\.)\s+/ : /(?<=,)\s+/) : [title];

  return (
    <div>
      <p className={`p-eyebrow text-sm font-bold uppercase tracking-[0.18em] ${EYEBROW[tone]}`}>{eyebrow}</p>
      <h2
        className={`p-h2 mt-3 text-balance font-rounded text-4xl font-semibold leading-[1.08] lg:mt-[calc(6*var(--u))] ${TITLE[tone]} ${titleClassName}`}
      >
        {lines.map((line, index) => (
          <span key={line} className={lines.length > 1 ? 'lg:block lg:whitespace-nowrap' : undefined}>
            {index > 0 ? ' ' : ''}
            {line}
          </span>
        ))}
      </h2>
      {intro && (
        <p className={`p-body mt-4 text-lg lg:mt-[calc(8*var(--u))] ${BODY[tone]} ${introClassName}`}>{intro}</p>
      )}
    </div>
  );
}
