import { Link } from 'react-router';
import { LogoMark } from '../components/Logo';

export function NotFound() {
  return (
    <section className="mx-auto flex max-w-xl flex-col items-center px-5 py-24 text-center">
      <LogoMark size={88} />
      <h1 className="mt-6 font-serif text-[48px] leading-none text-plum">This page drifted away</h1>
      <p className="mt-4 text-[16px] text-muted">The address may be mistyped, or the page may have moved.</p>
      <Link to="/" className="mt-8 rounded-full bg-plum px-6 py-3 font-semibold text-paper hover:bg-plum-soft">Back to home</Link>
    </section>
  );
}
