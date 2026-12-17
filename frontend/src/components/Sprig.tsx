// A decorative leaf sprig, drawn in the current text colour.
export function Sprig({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 80 120" className={className} aria-hidden="true" focusable="false">
      <path d="M40 118C40 90 42 60 50 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      <path d="M41 96C28 92 20 82 18 70c12 2 21 12 23 26Z" fill="currentColor" opacity=".55" />
      <path d="M42 80c12-6 20-16 22-28-12 3-20 14-22 28Z" fill="currentColor" opacity=".7" />
      <path d="M44 60c-12-4-18-14-19-25 11 3 18 13 19 25Z" fill="currentColor" opacity=".55" />
      <path d="M47 40c9-6 14-16 14-26-9 4-14 14-14 26Z" fill="currentColor" opacity=".7" />
      <path d="M50 20c-1-8 1-14 5-18 2 7 0 13-5 18Z" fill="currentColor" opacity=".6" />
    </svg>
  );
}
