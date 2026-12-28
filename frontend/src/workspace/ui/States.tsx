// The loading, empty and error states every dashboard page shares.
import type { ReactNode } from 'react';
import { Icon, type IconName } from '../../components/Icon';

export function LoadingState({ label }: { label: string }) {
  return <div className="state" role="status"><span className="state-dots" aria-hidden="true"><i /><i /><i /></span><p>{label}</p></div>;
}

export function EmptyState({ icon = 'chart', title, children, action, onAction }: { icon?: IconName; title: string; children?: ReactNode; action?: string; onAction?: () => void }) {
  return (
    <div className="state">
      <span className="icon-tile"><Icon name={icon} size={22} /></span>
      <p className="state-title">{title}</p>
      {children && <p>{children}</p>}
      {action && <button type="button" className="button button-primary" onClick={onAction}>{action} <Icon name="arrow-right" size={16} /></button>}
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="state" role="alert">
      <span className="icon-tile tone-danger"><Icon name="alert" size={22} /></span>
      <p>{message}</p>
      {onRetry && <button type="button" className="button button-primary" onClick={onRetry}>Try again</button>}
    </div>
  );
}
