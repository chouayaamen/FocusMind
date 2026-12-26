/** Per-account IndexedDB database name (PRIVACY_ARCHITECTURE §3). */
export function userDbName(userId: string): string {
  return `focusmind_u_${userId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 80)}`;
}
