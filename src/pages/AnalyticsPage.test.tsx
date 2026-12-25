import { describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AppRoutes } from '../app/router';
import { createAppError } from '../domain/errors';
import { copy } from '../i18n';
import { renderWithRouter } from '../test/test-utils';
import { makeAlertRecord, makeEventRecord, makeSessionRecord } from '../test/persistence-fixtures';
import { seedGlobalRepository } from '../test/persistence-seed';

const page = copy.pages.analytics;
const NOW = new Date(2026, 11, 24, 12, 0, 0).getTime(); // Thursday 2026-12-24

function at(month: number, day: number, hour = 9) {
  return new Date(2026, month - 1, day, hour, 0, 0, 0).getTime();
}

function buildFixture() {
  const s1 = makeSessionRecord({
    id: 'sess-math-1',
    draft: { subject: 'Mathématiques', objective: 'Intégrales', plannedDurationMin: 25 },
    createdAt: at(12, 21),
    activeMs: 60_000,
  });
  const phone = makeEventRecord('phone_detected', {
    id: 'evt-phone',
    sessionId: 'sess-math-2',
    startedAt: at(12, 22, 10),
    confirmedAt: at(12, 22, 10) + 1_500,
    endedAt: at(12, 22, 10) + 6_000,
  });
  const alert = makeAlertRecord({
    id: 'alert-phone',
    sessionId: 'sess-math-2',
    eventId: phone.id,
    triggeredAt: at(12, 22, 10) + 1_500,
  });
  const s2 = makeSessionRecord(
    {
      id: 'sess-math-2',
      draft: { subject: 'Mathématiques', objective: 'Exercices', plannedDurationMin: 25 },
      createdAt: at(12, 22),
      activeMs: 60_000,
    },
    { events: [phone], alerts: [alert], faceObservedMs: 48_000 },
  );
  const eyes = makeEventRecord('eyes_closed_prolonged', {
    id: 'evt-eyes',
    sessionId: 'sess-physique',
    startedAt: at(12, 23, 10),
    confirmedAt: at(12, 23, 10) + 1_500,
    endedAt: at(12, 23, 10) + 3_000,
  });
  const s3 = makeSessionRecord(
    {
      id: 'sess-physique',
      draft: { subject: 'Physique', objective: 'Fiches', plannedDurationMin: null },
      createdAt: at(12, 23),
      activeMs: 20_000,
    },
    { events: [eyes], faceObservedMs: 0 },
  );
  const old = makeSessionRecord({
    id: 'sess-old',
    draft: { subject: 'Histoire', objective: 'Ancien chapitre', plannedDurationMin: null },
    createdAt: at(12, 10),
    activeMs: 60_000,
  });
  return { s1, s2, s3, old, phone, eyes, alert };
}

describe('AnalyticsPage — real stored data', () => {
  it('renders period aggregates, charts, interruption counts and event timeline; filters by subject and period', async () => {
    const { s1, s2, s3, old, phone, eyes, alert } = buildFixture();
    const repository = await seedGlobalRepository(
      [
        { session: s1 },
        { session: s2, events: [phone], alerts: [alert] },
        { session: s3, events: [eyes] },
        { session: old },
      ],
      { now: () => NOW },
    );
    const user = userEvent.setup();
    renderWithRouter(<AppRoutes />, ['/analytics'], { repository, now: () => NOW });

    expect(await screen.findByText('97 / 100')).toBeInTheDocument();
    expect(screen.getByText('02:20')).toBeInTheDocument();
    expect(screen.getByText('01:56')).toBeInTheDocument();
    expect(screen.queryByTestId('demo-banner')).not.toBeInTheDocument();
    expect(screen.queryByText(copy.demo.badge)).not.toBeInTheDocument();
    expect(screen.getByRole('img', { name: page.chartAriaLabel })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: page.scoreChartAriaLabel })).toBeInTheDocument();
    expect(screen.getByTestId('analytics-phone-events')).toHaveTextContent('1');
    expect(screen.getByTestId('analytics-eye-events')).toHaveTextContent('1');
    expect(screen.getByTestId('analytics-coverage')).toHaveTextContent('68,6 %');
    const timeline = screen.getAllByTestId('analytics-timeline-item');
    expect(timeline).toHaveLength(2);
    expect(timeline[0]).toHaveTextContent(copy.pages.session.eventTypes.eyes_closed_prolonged);
    expect(timeline[0]).toHaveTextContent('Physique');
    expect(timeline[1]).toHaveTextContent(copy.pages.session.eventTypes.phone_detected);
    expect(timeline[1]).toHaveTextContent('Mathématiques');
    expect(screen.getByTestId('analytics-definitions')).toHaveTextContent(page.notesBody);

    // Subject filter: only the Physique session remains (insufficient score, eyes event only).
    await user.selectOptions(screen.getByLabelText(page.subjectLabel), 'physique');
    await waitFor(() => expect(screen.getAllByText('00:20').length).toBeGreaterThanOrEqual(1));
    expect(screen.queryByText('97 / 100')).not.toBeInTheDocument();
    expect(screen.getAllByText(copy.common.scoreInsufficient).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByTestId('analytics-phone-events')).toHaveTextContent('0');
    expect(screen.getByTestId('analytics-eye-events')).toHaveTextContent('1');
    await waitFor(() => expect(screen.getAllByTestId('analytics-timeline-item')).toHaveLength(1));

    // Reset subject and switch to 12 ISO weeks: older session is included.
    await user.selectOptions(screen.getByLabelText(page.subjectLabel), '');
    await user.selectOptions(screen.getByLabelText(page.periodLabel), '12w');
    await waitFor(() => expect(screen.getByText('98 / 100')).toBeInTheDocument());
    expect(screen.getByText('03:20')).toBeInTheDocument();
    expect(screen.getByText('02:56')).toBeInTheDocument();
    expect(screen.getAllByTestId('analytics-timeline-item')).toHaveLength(2);
  });

  it('shows an empty state with no sessions in the selected period', async () => {
    const repository = await seedGlobalRepository([], { now: () => NOW });
    renderWithRouter(<AppRoutes />, ['/analytics'], { repository, now: () => NOW });

    expect(await screen.findByText(page.emptyTitle)).toBeInTheDocument();
    expect(screen.getByTestId('analytics-score-empty')).toHaveTextContent(page.scoreChartEmpty);
    expect(screen.getByTestId('analytics-timeline-empty')).toHaveTextContent(page.timelineEmpty);
    expect(screen.queryByTestId('demo-banner')).not.toBeInTheDocument();
  });

  it('shows a recoverable load error and reloads data when retried', async () => {
    const repository = await seedGlobalRepository([], { now: () => NOW });
    vi.spyOn(repository, 'listSubjects').mockRejectedValueOnce(
      createAppError('STORAGE_READ_FAILED', 'simulated failure', true),
    );
    const user = userEvent.setup();
    renderWithRouter(<AppRoutes />, ['/analytics'], { repository, now: () => NOW });

    const errorAlert = await screen.findByTestId('analytics-error');
    expect(errorAlert).toHaveTextContent(copy.storage.loadError);
    expect(errorAlert).toHaveTextContent(copy.storageErrors.STORAGE_READ_FAILED);
    await user.click(screen.getByRole('button', { name: copy.storage.retryLoad }));
    expect(await screen.findByText(page.emptyTitle)).toBeInTheDocument();
    expect(screen.queryByTestId('analytics-error')).not.toBeInTheDocument();
  });
});
