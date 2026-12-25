import type { SessionRecord } from '../domain/persistence';
import { copy } from '../i18n';

const page = copy.pages.history;

export function isRecoveredSession(session: SessionRecord): boolean {
  return (
    session.state === 'completed' &&
    (session.recoveredAt !== null || session.endReason === 'interrupted')
  );
}

export function sessionStatusLabel(session: SessionRecord): string {
  if (isRecoveredSession(session)) return page.statuses.interrupted;
  return page.statuses[session.state];
}

export function sessionStatusVariant(
  session: SessionRecord,
): 'default' | 'success' | 'info' | 'warning' | 'outline' {
  if (isRecoveredSession(session)) return 'warning';
  if (session.state === 'completed') return 'success';
  if (session.state === 'error') return 'warning';
  if (session.state === 'active' || session.state === 'starting') return 'info';
  return 'default';
}
