import { useEffect, useRef, useState, type ReactNode } from 'react';

// Fades a block up the first time it scrolls into view. Without IntersectionObserver it simply shows.
export function Reveal({ children, className = '', as: Tag = 'div', delay = 0 }: { children: ReactNode; className?: string; as?: 'div' | 'section' | 'li' | 'article'; delay?: 0 | 1 | 2 | 3 }) {
  const ref = useRef<HTMLElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const node = ref.current;
    if (!node || typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) {
        setVisible(true);
        observer.disconnect();
      }
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  const delays = ['', 'delay-100', 'delay-200', 'delay-300'];
  return (
    <Tag ref={ref as never} className={`reveal ${delays[delay]} ${visible ? 'is-visible' : ''} ${className}`}>
      {children}
    </Tag>
  );
}
