// Only addresses inside the app are allowed as the place to return to after signing in.
export function safeNext(value: string | null): string {
  return value && /^\/(bloom-circle(\/\d+)?|dashboard\/[a-z-]+)$/.test(value) ? value : '/dashboard/overview';
}
