// Line icons, drawn from fixed path data (never from user input).
const paths = {
  home: '<rect x="3.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.5"/>',
  house: '<path d="M3 11 12 4l9 7"/><path d="M5.5 9.5V20h13V9.5M10 20v-5h4v5"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18m-12 5h2m4 0h2"/>',
  'calendar-plain': '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/>',
  clipboard: '<rect x="5" y="5" width="14" height="16" rx="2"/><rect x="9" y="3" width="6" height="4" rx="1"/><path d="m9 14 2 2 4-4"/>',
  sparkles: '<path d="M12 2l1.9 6.1L20 10l-6.1 1.9L12 18l-1.9-6.1L4 10l6.1-1.9L12 2Zm6 13 1 3 3 1-3 1-1 3-1-3-3-1 3-1 1-3Z"/>',
  plate: '<circle cx="12" cy="12" r="5"/><path d="M3 3v6c0 1.5.7 2 2 2s2-.5 2-2V3M5 3v18m16-18c-2 2-3 5-3 8h3m0-8v18"/>',
  book: '<path d="M12 6c-2.5-2-6-2.7-10-1v14c4-1.7 7.5-1 10 1 2.5-2 6-2.7 10-1V5c-4-1.7-7.5-1-10 1Zm0 0v14"/>',
  lock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 1 1 8 0v3m-4 5v2"/>',
  shield: '<path d="M12 22s7-3.3 7-9V6l-7-3-7 3v7c0 5.7 7 9 7 9Z"/><path d="m9 12 2 2 4-4"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  moon: '<path d="M20.9 14.1A8.9 8.9 0 0 1 9.9 3.1 9 9 0 1 0 20.9 14.1Z"/>',
  stress: '<path d="M2 12h5l3-6 4 12 3-6h5"/>',
  droplet: '<path d="M12 2.7C9 7.2 6 10.8 6 14.1a6 6 0 0 0 12 0C18 10.8 15 7.2 12 2.7Z"/><path d="M9 15c.3 1.2 1.1 2 2.4 2.3"/>',
  drop: '<path d="M12 2.7C10.5 5.2 5 11 5 15.5a7 7 0 0 0 14 0C19 11 13.5 5.2 12 2.7Z"/>',
  steps: '<path d="M8 13c1.8 0 2.5-1.5 2.5-4.5S9.5 3 8 3 5.5 5.5 5.5 8.5 6.2 13 8 13Zm0 3c-1.2 0-2 .9-2 2.5S6.8 21 8 21s2-.9 2-2.5S9.2 16 8 16Zm8-5c1.8 0 2.5-1.5 2.5-4.5S17.5 1 16 1s-2.5 2.5-2.5 5.5.7 4.5 2.5 4.5Zm0 3c-1.2 0-2 .9-2 2.5s.8 2.5 2 2.5 2-.9 2-2.5-.8-2.5-2-2.5Z"/>',
  activity: '<path d="M2 12h5l3-6 4 12 3-6h5"/>',
  heart: '<path d="M20.8 5.7a4.9 4.9 0 0 0-6.9 0L12 7.6l-1.9-1.9a4.9 4.9 0 1 0-6.9 6.9l1.9 1.9L12 21.4l8.8-8.8a4.9 4.9 0 0 0 0-6.9Z"/>',
  cycle: '<path d="M20 8a8 8 0 0 0-13.5-3L4 8m0-5v5h5m-5 8a8 8 0 0 0 13.5 3l2.5-3m0 5v-5h-5"/>',
  'arrow-right': '<path d="M4 12h15m-6-6 6 6-6 6"/>',
  'arrow-left': '<path d="M20 12H5m6-6-6 6 6 6"/>',
  'arrow-up-right': '<path d="M6 18 18 6M8 6h10v10"/>',
  'chevron-right': '<path d="m9 18 6-6-6-6"/>',
  'chevron-down': '<path d="m6 9 6 6 6-6"/>',
  'chevron-left': '<path d="m15 18-6-6 6-6"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  alert: '<path d="M10.3 4.5a2 2 0 0 1 3.4 0l8 14A2 2 0 0 1 20 21H4a2 2 0 0 1-1.7-2.5l8-14ZM12 9v4m0 4h.01"/>',
  warning: '<path d="M12 9v4m0 4h.01M10.3 4.7l-8 14A1.5 1.5 0 0 0 3.7 21h16.6a1.5 1.5 0 0 0 1.3-2.3l-8-14a1.9 1.9 0 0 0-3.3 0Z"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-8h.01"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M2 12h2m16 0h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  leaf: '<path d="M20 4c-7 0-14 3.5-14 10a4 4 0 0 0 4 4c6.5 0 10-7 10-14ZM4 20l10-10"/>',
  download: '<path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/>',
  trash: '<path d="M3 6h18m-11 4v7m4-7v7M5 6l1 15h12l1-15M9 6V3h6v3"/>',
  user: '<circle cx="12" cy="8" r="3.5"/><path d="M5 21v-2a7 7 0 0 1 14 0v2"/>',
  users: '<circle cx="9" cy="8" r="3.2"/><path d="M3 20v-1.5a6 6 0 0 1 12 0V20"/><path d="M16 4.8a3.2 3.2 0 0 1 0 6.4M18 14a6 6 0 0 1 3 5.2V20"/>',
  chart: '<path d="M4 4v16h16M7 14l4-4 3 3 6-6"/>',
  chat: '<path d="M20 12a8 8 0 0 1-11.6 7.1L4 20l1-4.2A8 8 0 1 1 20 12Z"/><path d="M8.5 11h7M8.5 14.5h4"/>',
  reply: '<path d="M20 12a8 8 0 0 1-11.6 7.1L4 20l1-4.2A8 8 0 1 1 20 12Z"/>',
  send: '<path d="M4 12 20 4l-5 16-3.5-6.5L4 12Zm7.5 1.5L20 4"/>',
  back: '<path d="M19 12H5m6 6-6-6 6-6"/>',
  eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
  'eye-off': '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/><path d="m4 4 16 16"/>',
  edit: '<path d="m13.5 6.5 4 4M4 20l4-.7L20 7a2.8 2.8 0 0 0-4-4L4.7 15Z"/>',
  journal: '<rect x="6" y="3" width="14" height="18" rx="2"/><path d="M3 8h5M3 13h5M3 18h5M11 8h5M11 12h5"/>',
  flag: '<path d="M5 21V4m0 0h11l-2 4 2 4H5"/>',
  flower: '<circle cx="12" cy="12" r="2.5"/><path d="M12 9.5C10 7 10.5 3.5 12 3c1.5.5 2 4 0 6.5Zm0 5c2 2.5 1.5 6 0 6.5-1.5-.5-2-4 0-6.5Zm2.5-2.5c2.5-2 6-1.5 6.5 0-.5 1.5-4 2-6.5 0Zm-5 0C7 14 3.5 13.5 3 12c.5-1.5 4-2 6.5 0Z"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  bell: '<path d="M6 16v-5a6 6 0 1 1 12 0v5l1.5 2h-15L6 16Z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>',
  bulb: '<path d="M9 18h6m-5 3h4M12 3a6 6 0 0 0-3.6 10.8c.7.5 1.1 1.3 1.1 2.1V16h5v-.1c0-.8.4-1.6 1.1-2.1A6 6 0 0 0 12 3Z"/>',
  bars: '<path d="M5 20v-7m5 7V5m5 15v-9m5 9V8"/>',
  apple: '<path d="M12 7.5c-1.3-1.4-3.5-1.8-5-.8-2.6 1.6-2.4 5.8-.7 9 1.2 2.4 2.8 4.3 4.3 4.3.6 0 .9-.3 1.4-.3s.8.3 1.4.3c1.5 0 3.1-1.9 4.3-4.3 1.7-3.2 1.9-7.4-.7-9-1.5-1-3.7-.6-5 .8Zm0 0c0-2 .9-3.6 2.8-4.5"/>',
  smile: '<circle cx="12" cy="12" r="9"/><path d="M8.5 14.5a4.5 4.5 0 0 0 7 0M9 9.5h.01M15 9.5h.01"/>',
  'trend-up': '<path d="M12 19V6m-5 5 5-5 5 5"/>',
  'trend-down': '<path d="M12 5v13m-5-5 5 5 5-5"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  walk: '<circle cx="13" cy="4.5" r="1.8"/><path d="m9 21 2.5-6.5L14 17v4m-2.5-6.5L12.5 9l3 3.5H19M12.5 9 9 10.5 7.5 14"/>',
} as const;

export type IconName = keyof typeof paths;

type Props = { name: IconName; size?: number; strokeWidth?: number; className?: string };

export function Icon({ name, size = 20, strokeWidth = 1.65, className }: Props) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      dangerouslySetInnerHTML={{ __html: paths[name] }}
    />
  );
}
