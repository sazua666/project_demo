// Only addresses inside the app are allowed as the place to return to after signing in.
export function safeNext(value: string | null): string {
  return value && /^\/dashboard\/([a-z-]+|bloom-circle\/\d+)$/.test(value) ? value : '/dashboard/overview';
}

const HOME = safeNext(null);
const ONBOARDING = '/dashboard/onboarding';

// Where a new account goes first. The page it was heading for opens afterwards.
export function onboardingLink(next: string): string {
  return next === HOME || next === ONBOARDING ? ONBOARDING : `${ONBOARDING}?next=${encodeURIComponent(next)}`;
}
