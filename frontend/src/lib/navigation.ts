// Only addresses inside the app are allowed as the place to return to after signing in.
export function safeNext(value: string | null): string {
  return value && /^\/dashboard\/([a-z-]+|bloom-circle\/\d+)$/.test(value) ? value : '/dashboard/overview';
}
