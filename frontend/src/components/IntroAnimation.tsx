import { useEffect, useState } from 'react';
import { LogoMark, Wordmark } from './Logo';

const INTRO_MS = 3300; // matches .intro-overlay in styles/index.css
let firstScreen = true; // until the first page of this visit has rendered (App ends it)

export function endFirstScreen() {
  firstScreen = false;
}

// The intro plays when a visit opens on the home page and whenever the logo is clicked, never with reduced motion.
export function shouldPlayIntro(requested: boolean): boolean {
  return (firstScreen || requested) && !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

export function IntroAnimation({ onDone }: { onDone: () => void }) {
  const [gone, setGone] = useState(false);
  useEffect(() => {
    const finish = () => { setGone(true); onDone(); };
    const timer = window.setTimeout(finish, INTRO_MS);
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') finish(); };
    window.addEventListener('keydown', onKey);
    return () => { window.clearTimeout(timer); window.removeEventListener('keydown', onKey); };
  }, [onDone]);
  if (gone) return null;
  return (
    <div className="intro-overlay" onClick={() => { setGone(true); onDone(); }}>
      <div className="flex flex-col items-center gap-5" aria-hidden="true">
        <LogoMark size={132} animated />
        <div className="intro-word text-center">
          <Wordmark className="text-[54px] leading-none" />
          <p className="mt-2 text-[13px] font-bold uppercase tracking-[.3em] text-rose">Your PMOS companion</p>
        </div>
      </div>
      <button type="button" className="absolute bottom-8 right-6 min-h-11 rounded-full bg-paper px-5 text-[14px] font-semibold text-plum ring-1 ring-line">Skip intro</button>
    </div>
  );
}
