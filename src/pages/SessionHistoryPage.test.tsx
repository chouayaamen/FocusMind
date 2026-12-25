import { describe, expect, it } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AppRoutes } from '../app/router';
import { copy } from '../i18n';
import { renderWithRouter } from '../test/test-utils';
import { makeAlertRecord, makeEventRecord, makeSessionRecord } from '../test/persistence-fixtures';
import { seedGlobalRepository } from '../test/persistence-seed';

const page = copy.pages.history;
const NOW = new Date(2026, 11, 25, 12, 0, 0).getTime();

function at(day: number, hour = 9) {
  return new Date(2026, 11, day, hour, 0, 0, 0).getTime();
}

function buildHistoryFixture() {
  const phone = makeEventRecord('phone_detected', {
    id: 'evt-maths-phone',
    sessionId: 'sess-maths',
    startedAt: at(21, 10) + 10_000,
    confirmedAt: at(21, 10) + 11_500,
    endedAt: at(21, 10) + 16_000,
  });
  const alert = makeAlertRecord({
    id: 'alert-maths-phone',
    sessionId: 'sess-maths',
    eventId: phone.id,
    triggeredAt: at(21, 10) + 11_500,
  });
  const maths = makeSessionRecord(
    {
      id: 'sess-maths',
      draft: {
        subject: 'Mathématiques',
        objective: 'Réviser les intégrales',
        plannedDurationMin: 25,
      },
      createdAt: at(21),
      activeMs: 60_000,
    },
    { events: [phone], alerts: [alert], faceObservedMs: 48_000 },
  );
  const physique = makeSessionRecord(
    {
      id: 'sess-physique',
      draft: { subject: 'Physique', objective: 'Fiches', plannedDurationMin: 10 },
      createdAt: at(22),
      activeMs: 30_000,
    },
    { faceObservedMs: 24_000 },
  );
  const recovered = makeSessionRecord({
    id: 'sess-recovered',
    draft: { subject: 'Histoire', objective: 'Guerre froide', plannedDurationMin: null },
    createdAt: at(23),
    endedAt: at(23) + 60_000,
    activeMs: 60_000,
    endReason: 'interrupted',
    recoveredAt: at(24),
    lastCheckpointAt: at(23) + 60_000,
  });
  const error = makeSessionRecord({
    id: 'sess-error',
    draft: { subject: 'Anglais', objective: 'Vocabulaire', plannedDurationMin: null },
    createdAt: at(24),
    endedAt: at(24) + 10_000,
    activeMs: 10_000,
    state: 'error',
    endReason: null,
    error: {
      code: 'VISION_WORKER_CRASHED',
      message: 'worker crashed',
      recoverable: true,
      occurredAt: at(24) + 10_000,
    },
  });
  return { maths, physique, recovered, error, phone, alert };
}

describe('SessionHistoryPage — real reports, filters, comparison and deletion', () => {
  it('lists persisted sessions, opens a report/timeline, compares, filters and deletes with confirmation', async () => {
    const { maths, physique, recovered, error, phone, alert } = buildHistoryFixture();
    const repository = await seedGlobalRepository(
      [
        { session: maths, events: [phone], alerts: [alert] },
        { session: physique },
        { session: recovered },
        { session: error },
      ],
      { now: () => NOW },
    );
    const user = userEvent.setup();
    renderWithRouter(<AppRoutes />, ['/history?session=sess-maths'], {
      repository,
      now: () => NOW,
    });

    await screen.findByRole('heading', { level: 1, name: page.title });
    await waitFor(() => expect(screen.getAllByTestId(/^session-row-/)).toHaveLength(4));
    expect(screen.queryByTestId('demo-banner')).not.toBeInTheDocument();
    const rows = screen.getAllByTestId(/^session-row-/);
    expect(rows[0]).toHaveTextContent('Anglais');
    expect(rows[1]).toHaveTextContent('Histoire');
    expect(rows[1]).toHaveTextContent(page.statuses.interrupted);
    expect(rows[2]).toHaveTextContent('Physique');
    expect(rows[3]).toHaveTextContent('Mathématiques');

    const detail = screen.getByTestId('history-detail');
    await waitFor(() => expect(detail).toHaveTextContent('Mathématiques'));
    expect(within(detail).getByTestId('score-value')).toHaveTextContent('94');
    expect(within(detail).getByTestId('score-panel')).toHaveTextContent(
      copy.common.scoreDisclaimer,
    );
    expect(within(detail).getByTestId('report-events')).toHaveTextContent(
      copy.pages.session.eventTypes.phone_detected,
    );
    expect(within(detail).getByTestId('report-alerts')).toHaveTextContent(
      copy.alerts.titles.phone_detected,
    );

    // Re-clicking the already selected row must keep its report visible (regression check).
    const mathsInitialRow = screen
      .getAllByTestId(/^session-row-/)
      .find((row) => row.textContent?.includes('Mathématiques'));
    await user.click(
      within(mathsInitialRow as HTMLElement).getByRole('button', { name: page.detailAction }),
    );
    expect(
      within(screen.getByTestId('history-detail')).getByTestId('score-value'),
    ).toHaveTextContent('94');

    // Compare with the Physique session: delta = second − first.
    const compareSelect = within(detail).getByLabelText(page.comparisonSelectLabel);
    await user.selectOptions(compareSelect, 'sess-physique');
    const comparison = within(detail).getByTestId('history-comparison');
    await waitFor(() => expect(comparison).toHaveTextContent(page.comparisonDeltaNote));
    expect(comparison).toHaveTextContent('94 / 100');
    expect(comparison).toHaveTextContent('100 / 100');
    expect(comparison).toHaveTextContent('+6');
    expect(comparison).toHaveTextContent('-30,0 s');

    // Filter by subject (exact normalized subjectKey from persisted sessions).
    await user.selectOptions(screen.getByLabelText(page.filterLabel), 'physique');
    await waitFor(() => expect(screen.getAllByTestId(/^session-row-/)).toHaveLength(1));
    expect(screen.getByTestId(/^session-row-/)).toHaveTextContent('Physique');
    await waitFor(() => expect(screen.getByTestId('history-detail')).toHaveTextContent('Physique'));

    // Reset filter: first newest session (error) is auto-selected and explained.
    await user.selectOptions(screen.getByLabelText(page.filterLabel), '');
    await waitFor(() => expect(screen.getAllByTestId(/^session-row-/)).toHaveLength(4));
    const errorDetail = screen.getByTestId('history-detail');
    await waitFor(() =>
      expect(within(errorDetail).getByTestId('report-error-note')).toBeInTheDocument(),
    );
    expect(within(errorDetail).getByTestId('report-error-note')).toHaveTextContent(page.errorNote);
    expect(within(errorDetail).getByTestId('report-error-note')).toHaveTextContent(
      'VISION_WORKER_CRASHED',
    );

    // Select the recovered session: badge, note and recovered score message are shown.
    const recoveredRow = screen
      .getAllByTestId(/^session-row-/)
      .find((row) => row.textContent?.includes('Histoire'));
    expect(recoveredRow).toBeDefined();
    await user.click(
      within(recoveredRow as HTMLElement).getByRole('button', { name: page.detailAction }),
    );
    await waitFor(() =>
      expect(screen.getByTestId('report-recovered-note')).toHaveTextContent(page.recoveredNote),
    );
    expect(screen.getByTestId('score-panel')).toHaveTextContent(copy.score.recoveredNote);
    expect(screen.getAllByText(page.statuses.interrupted).length).toBeGreaterThanOrEqual(1);

    // Delete the Maths session with explicit confirmation, verifying cascade deletion.
    const mathsRow = screen
      .getAllByTestId(/^session-row-/)
      .find((row) => row.textContent?.includes('Mathématiques'));
    await user.click(
      within(mathsRow as HTMLElement).getByRole('button', { name: page.detailAction }),
    );
    await waitFor(() =>
      expect(
        within(screen.getByTestId('history-detail')).getByTestId('score-value'),
      ).toHaveTextContent('94'),
    );
    await user.click(screen.getByTestId('history-delete'));
    const confirm = await screen.findByTestId('history-delete-confirm');
    expect(confirm).toHaveTextContent(page.deleteConfirmTitle);
    expect(confirm).toHaveTextContent(page.deleteConfirmBody);
    await user.click(screen.getByTestId('history-delete-cancel'));
    expect(screen.queryByTestId('history-delete-confirm')).not.toBeInTheDocument();
    expect(await repository.getSession('sess-maths')).not.toBeNull();

    await user.click(screen.getByTestId('history-delete'));
    await user.click(await screen.findByTestId('history-delete-confirm-action'));
    expect(await screen.findByTestId('history-announcement')).toHaveTextContent(page.deleteSuccess);
    await waitFor(() => expect(screen.getAllByTestId(/^session-row-/)).toHaveLength(3));
    expect(await repository.getSession('sess-maths')).toBeNull();
    expect(await repository.listEventsBySession('sess-maths')).toEqual([]);
    expect(await repository.listAlertsBySession('sess-maths')).toEqual([]);
    expect((await repository.getSettings()).key).toBe('app');
    expect(
      screen
        .getAllByTestId(/^session-row-/)
        .some((row) => row.textContent?.includes('Mathématiques')),
    ).toBe(false);
  });

  it('paginates large history with bounded pages and loads more on demand', async () => {
    const entries = Array.from({ length: 22 }, (_, index) => ({
      session: makeSessionRecord({
        id: `sess-page-${String(index).padStart(2, '0')}`,
        draft: {
          subject: `Matière ${index}`,
          objective: '',
          plannedDurationMin: null,
        },
        createdAt: NOW - index * 60_000 - 120_000,
        activeMs: 60_000,
      }),
    }));
    const repository = await seedGlobalRepository(entries, { now: () => NOW });
    const user = userEvent.setup();
    renderWithRouter(<AppRoutes />, ['/history'], { repository, now: () => NOW });
    await screen.findByRole('heading', { level: 1, name: page.title });

    await waitFor(() => expect(screen.getAllByTestId(/^session-row-/)).toHaveLength(20));
    const loadMore = screen.getByTestId('history-load-more');
    expect(loadMore).toHaveTextContent(page.loadMore);
    await user.click(loadMore);
    await waitFor(() => expect(screen.getAllByTestId(/^session-row-/)).toHaveLength(22));
    expect(screen.queryByTestId('history-load-more')).not.toBeInTheDocument();
  });
});
