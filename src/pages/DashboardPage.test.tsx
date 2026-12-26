import { describe, expect, it } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AppRoutes } from '../app/router';
import { createAppError } from '../domain/errors';
import type { PersistenceRepository } from '../domain/persistence';
import { copy } from '../i18n';
import { formatClockDuration, formatPercent } from '../lib/format';
import { renderWithRouter } from '../test/test-utils';
import { makeAlertRecord, makeEventRecord, makeSessionRecord } from '../test/persistence-fixtures';
import { seedGlobalRepository } from '../test/persistence-seed';

const page = copy.pages.dashboard;
const NOW = new Date(2026, 11, 23, 12, 0, 0).getTime(); // Wednesday of ISO week Mon 2026-12-21

function at(day: number, hour = 9) {
  return new Date(2026, 11, day, hour, 0, 0, 0).getTime();
}

describe('DashboardPage — real local data', () => {
  it('shows weekly aggregates, real breakdown, chart and recent sessions without demo labels', async () => {
    const s1 = makeSessionRecord({
      id: 'sess-maths',
      draft: { subject: 'Mathématiques', objective: 'Intégrales', plannedDurationMin: 25 },
      createdAt: at(21),
      activeMs: 60_000,
    });
    const phone = makeEventRecord('phone_detected', {
      id: 'evt-phone',
      sessionId: 'sess-physique',
      startedAt: at(22, 10),
      confirmedAt: at(22, 10) + 1_500,
      endedAt: at(22, 10) + 6_000,
    });
    const alert = makeAlertRecord({
      id: 'alert-phone',
      sessionId: 'sess-physique',
      eventId: phone.id,
      triggeredAt: at(22, 10) + 1_500,
    });
    const s2 = makeSessionRecord(
      {
        id: 'sess-physique',
        draft: { subject: 'Physique', objective: 'Fiches', plannedDurationMin: 25 },
        createdAt: at(22),
        activeMs: 60_000,
      },
      { events: [phone], alerts: [alert], faceObservedMs: 48_000 },
    );
    const s3 = makeSessionRecord(
      {
        id: 'sess-short',
        draft: { subject: 'Anglais', objective: '', plannedDurationMin: null },
        createdAt: at(23),
        activeMs: 20_000,
      },
      { faceObservedMs: 0 },
    );
    const repository = await seedGlobalRepository(
      [{ session: s1 }, { session: s2, events: [phone], alerts: [alert] }, { session: s3 }],
      { now: () => NOW },
    );

    renderWithRouter(<AppRoutes />, ['/dashboard'], { repository, now: () => NOW });

    expect(await screen.findByTestId('dashboard-period-score')).toHaveTextContent('97');
    expect(screen.queryByTestId('demo-banner')).not.toBeInTheDocument();
    expect(screen.queryByText(copy.demo.badge)).not.toBeInTheDocument();
    expect(screen.getByText('97 / 100')).toBeInTheDocument();
    expect(screen.getByText(formatClockDuration(140_000))).toBeInTheDocument();
    expect(screen.getByText('3')).toBeInTheDocument();
    expect(screen.getAllByText('1').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(copy.common.scoreDisclaimer)).toBeInTheDocument();

    const breakdown = screen.getByTestId('dashboard-score-breakdown');
    expect(breakdown).toHaveTextContent(formatPercent(6_000 / 140_000));
    expect(breakdown).toHaveTextContent(formatPercent(0));
    expect(breakdown).toHaveTextContent(formatPercent(96_000 / 140_000));
    expect(breakdown).toHaveTextContent(page.scoreStatusAvailable);

    expect(
      screen.getByRole('img', { name: copy.pages.analytics.chartAriaLabel }),
    ).toBeInTheDocument();
    const recent = screen.getByTestId('dashboard-recent-table');
    expect(within(recent).getByText('Mathématiques')).toBeInTheDocument();
    expect(within(recent).getByText('Physique')).toBeInTheDocument();
    expect(within(recent).getByText('Anglais')).toBeInTheDocument();
    expect(within(recent).getByText(copy.pages.history.scoreInsufficientShort)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: page.viewHistory })).toHaveAttribute(
      'href',
      '/history',
    );
    expect(screen.getByRole('link', { name: page.viewAnalytics })).toHaveAttribute(
      'href',
      '/analytics',
    );
  });

  it('recovers an interrupted non-terminal session on startup and shows the recovered notice', async () => {
    const interrupted = makeSessionRecord({
      id: 'sess-interrupted',
      draft: { subject: 'Histoire', objective: 'Guerre froide', plannedDurationMin: null },
      state: 'active',
      createdAt: at(21),
      startedAt: at(21),
      updatedAt: at(21) + 60_000,
      lastCheckpointAt: at(21) + 60_000,
      endedAt: null,
      endReason: null,
      activeMs: 60_000,
    });
    const repository = await seedGlobalRepository([{ session: interrupted }], {
      now: () => NOW,
    });

    renderWithRouter(<AppRoutes />, ['/dashboard'], { repository, now: () => NOW });

    const notice = await screen.findByTestId('recovered-sessions-notice');
    expect(notice).toHaveTextContent(copy.storage.recoveredNoticeTitle);
    expect(notice).toHaveTextContent('1');
    await waitFor(() => expect(screen.getByTestId('dashboard-period-score')).toBeInTheDocument());
    const recent = screen.getByTestId('dashboard-recent-table');
    expect(within(recent).getByText('Histoire')).toBeInTheDocument();
    expect(within(recent).getByText(copy.pages.history.statuses.interrupted)).toBeInTheDocument();
  });

  it('shows a recoverable error state when local data cannot be read, then retries', async () => {
    let failPageReads = true;
    const base = await seedGlobalRepository([], { now: () => NOW });
    const repository: PersistenceRepository = {
      open: () => base.open(),
      close: () => base.close(),
      getDbInfo: () => base.getDbInfo(),
      getMeta: () => base.getMeta(),
      putSession: (session) => base.putSession(session),
      getSession: (id) => base.getSession(id),
      listSessions: async (query) => {
        if (failPageReads && query && (query.fromCreatedAt !== undefined || query.limit === 3)) {
          throw createAppError('STORAGE_READ_FAILED', 'simulated read failure', true);
        }
        return base.listSessions(query);
      },
      listSubjects: () => base.listSubjects(),
      commitCheckpoint: (session, events, alerts) => base.commitCheckpoint(session, events, alerts),
      putEvent: (event) => base.putEvent(event),
      putEvents: (events) => base.putEvents(events),
      listEventsBySession: (id) => base.listEventsBySession(id),
      listConfirmedEvents: (id) => base.listConfirmedEvents(id),
      putAlert: (alert) => base.putAlert(alert),
      listAlertsBySession: (id) => base.listAlertsBySession(id),
      getSettings: () => base.getSettings(),
      putSettings: (settings) => base.putSettings(settings),
      readExportData: () => base.readExportData(),
      deleteSessionCascade: (id) => base.deleteSessionCascade(id),
      deleteAllData: () => base.deleteAllData(),
      pruneSessionsBefore: (cutoff) => base.pruneSessionsBefore(cutoff),
    };

    renderWithRouter(<AppRoutes />, ['/dashboard'], { repository, now: () => NOW });
    const errorAlert = await screen.findByTestId('dashboard-error');
    expect(errorAlert).toHaveTextContent(copy.storage.loadError);
    expect(errorAlert).toHaveTextContent(copy.storageErrors.STORAGE_READ_FAILED);
    failPageReads = false;
    await userEvent.setup().click(screen.getByRole('button', { name: copy.storage.retryLoad }));
    expect(await screen.findByTestId('dashboard-period-score')).toBeInTheDocument();
    expect(screen.queryByTestId('dashboard-error')).not.toBeInTheDocument();
  });
});
