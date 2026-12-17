import { useEffect, useState } from 'react';
import { LogoMark, Wordmark } from './Logo';

const SEEN = 'pmosathi-intro-seen';
const INTRO_MS = 3300; // matches .intro-overlay in styles/index.css

// Whether the intro plays on this visit: once per browser session, and never with reduced motion.
export function shouldPlayIntro(): boolean {
  try {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return false;
    return sessionStorage.getItem(SEEN) !== '1';
  } catch {
    return false;
  }
}

export function IntroAnimation({ onDone }: { onDone: () => void }) {
  const [gone, setGone] = useState(false);
  useEffect(() => {
    try { sessionStorage.setItem(SEEN, '1'); } catch { /* storage may be blocked */ }
    const timer = window.setTimeout(() => { setGone(true); onDone(); }, INTRO_MS);
    return () => window.clearTimeout(timer);
  }, [onDone]);
  if (gone) return null;
  return (
    <div className="intro-overlay" aria-hidden="true" onClick={() => { setGone(true); onDone(); }}>
      <div className="flex flex-col items-center gap-5">
        <LogoMark size={132} animated />
        <div className="intro-word text-center">
          <Wordmark className="text-[54px] leading-none" />
          <p className="mt-2 text-[13px] font-bold uppercase tracking-[.3em] text-rose">Your PMOS companion</p>
        </div>
      </div>
    </div>
  );
}
