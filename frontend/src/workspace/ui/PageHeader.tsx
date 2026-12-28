import type { ReactNode, Ref } from 'react';
import { Link } from 'react-router';
import { Icon } from '../../components/Icon';

type Props = { title: ReactNode; intro?: ReactNode; back?: { to: string; label: string }; ref?: Ref<HTMLElement>; children?: ReactNode };

// The heading every dashboard page starts with. On wide screens the top bar's date, bell and avatar sit beside it.
export function PageHeader({ title, intro, back, ref, children }: Props) {
  return (
    <header className="page-heading" ref={ref}>
      {back && <Link className="text-link page-back" to={back.to}><Icon name="arrow-left" size={16} /> {back.label}</Link>}
      <h1>{title}</h1>
      {intro && <p>{intro}</p>}
      {children && <div className="page-heading-extra">{children}</div>}
    </header>
  );
}
