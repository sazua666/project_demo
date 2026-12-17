// The PMOSathi mark: three petals (polyendocrine, metabolic, ovarian) open inside a circle (the cycle),
// held from below by two curved arms (sathi, the companion) that almost meet.
type MarkProps = { size?: number; tone?: 'default' | 'light'; animated?: boolean; className?: string; title?: string };

const PETAL = 'M32 45 C25.6 38 25.6 26 32 18.4 C38.4 26 38.4 38 32 45 Z';

export function LogoMark({ size = 40, tone = 'default', animated = false, className, title }: MarkProps) {
  const ring = tone === 'light' ? '#f9d8c4' : '#4b263e';
  const arms = tone === 'light' ? '#f3b8c6' : '#a95668';
  const centre = tone === 'light' ? '#fff3ea' : '#4b263e';
  const left = tone === 'light' ? '#f3b8c6' : '#c26c80';
  const right = tone === 'light' ? '#f7c1a2' : '#f1a985';
  const petal = (n: number) => (animated ? `intro-petal intro-petal-${n}` : undefined);
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} className={className} role={title ? 'img' : undefined} aria-hidden={title ? undefined : true} aria-label={title}>
      <path className={animated ? 'intro-ring' : undefined} d="M12.06 41.3 A22 22 0 1 1 51.94 41.3" fill="none" stroke={ring} strokeWidth="3.2" strokeLinecap="round" />
      <path className={animated ? 'intro-arm' : undefined} d="M13.98 44.62 A22 22 0 0 0 28.94 53.79" fill="none" stroke={arms} strokeWidth="3.6" strokeLinecap="round" />
      <path className={animated ? 'intro-arm' : undefined} d="M50.02 44.62 A22 22 0 0 1 35.06 53.79" fill="none" stroke={arms} strokeWidth="3.6" strokeLinecap="round" />
      <g transform="translate(32 45) rotate(-42) scale(.84) translate(-32 -45)"><path className={petal(1)} d={PETAL} fill={left} /></g>
      <g transform="translate(32 45) rotate(42) scale(.84) translate(-32 -45)"><path className={petal(2)} d={PETAL} fill={right} /></g>
      <g><path className={petal(3)} d={PETAL} fill={centre} /></g>
    </svg>
  );
}

export function Wordmark({ tone = 'default', className = '' }: { tone?: 'default' | 'light'; className?: string }) {
  return (
    <span className={`font-serif tracking-tight ${tone === 'light' ? 'text-paper' : 'text-plum'} ${className}`}>
      PMOS<span className={`italic ${tone === 'light' ? 'text-peach' : 'text-rose'}`}>athi</span>
    </span>
  );
}

export function Logo({ size = 40, tone = 'default', textClass = 'text-[30px]' }: { size?: number; tone?: 'default' | 'light'; textClass?: string }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <LogoMark size={size} tone={tone} />
      <Wordmark tone={tone} className={`${textClass} leading-none`} />
    </span>
  );
}
