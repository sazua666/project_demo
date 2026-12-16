// Calendar days are local YYYY-MM-DD strings, as in the original app.
export function today(offset = 0): string {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

export function fromDay(day: string): Date {
  return new Date(`${day}T12:00:00`);
}

export function readable(day: string | null | undefined, options: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric' }): string {
  if (!day || !Number.isFinite(fromDay(day).getTime())) return '—';
  return fromDay(day).toLocaleDateString('en-IN', options);
}

export function daysBetween(start: string, end: string = today()): number {
  return Math.round((fromDay(end).getTime() - fromDay(start).getTime()) / 86400000);
}

export function dateLabel(value: string | null | undefined): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value ?? '')) return '';
  const date = new Date(`${value}T12:00:00`);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium' }).format(date);
}

// "3h ago", "2d ago", or a date for anything older than a week. Used by Bloom Circle.
export function timeAgo(iso: string, now: Date = new Date()): string {
  const then = new Date(iso.includes('T') || iso.endsWith('Z') ? iso : `${iso.replace(' ', 'T')}Z`);
  const seconds = Math.max(0, Math.round((now.getTime() - then.getTime()) / 1000));
  if (!Number.isFinite(seconds)) return '';
  if (seconds < 60) return 'just now';
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
  if (seconds < 7 * 86400) return `${Math.floor(seconds / 86400)}d ago`;
  return then.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}
