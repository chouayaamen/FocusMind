import { describe, expect, it } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AppRoutes } from '../app/router';
import { createAppError } from '../domain/errors';
import type { PersistenceRepository } from '../domain/persistence';
import { copy } from '../i18n';
import { renderWithRouter } from '../test/test-utils';
import { makeAlertRecord, makeEventRecord, makeSessionRecord } from '../test/persistence-fixtures';
import { seedGlobalRepository } from '../test/persistence-seed';

const page = copy.pages.coach;
const NOW = new Date(2026, 11, 25, 12, 0, 0, 0).getTime(); // Friday 2026-12-25

function at(month: number, day: number, hour = 9) {
  return new Date(2026, month - 1, day, hour, 0, 0, 0).getTime();
}

function buildCoachFixture() {
  const phoneAt = at(12, 22);
  const phone = makeEventRecord('phone_detected', {
    id: 'evt-phone',
    sessionId: 's-phone',
    startedAt: phoneAt + 1_000,
    confirmedAt: phoneAt + 2_500,
    endedAt: phoneAt + 7_000,
  });
  const eyes = makeEventRecord('eyes_closed_prolonged', {
    id: 'evt-eyes',
    sessionId: 's-phone',
    startedAt: phoneAt + 1_000,
    confirmedAt: phoneAt + 2_500,
    endedAt: phoneAt + 7_000,
  });
  const alert = makeAlertRecord({
    id: 'alert-phone',
    sessionId: 's-phone',
    eventId: phone.id,
    triggeredAt: phoneAt + 2_500,
  });
  const today = makeSessionRecord(
    {
      id: 's-today',
      draft: { subject: 'Mathématiques', objective: 'Réviser', plannedDurationMin: 25 },
      createdAt: at(12, 25),
      activeMs: 60_000,
    },
    { faceObservedMs: 48_000 },
  );
  const phoneSession = makeSessionRecord(
    {
      id: 's-phone',
      draft: { subject: 'Physique', objective: 'Fiches', plannedDurationMin: 25 },
      createdAt: phoneAt,
      activeMs: 60_000,
    },
    { events: [phone, eyes], alerts: [alert], faceObservedMs: 24_000 },
  );
  const previous = makeSessionRecord(
    {
      id: 's-prev',
      draft: { subject: 'Histoire', objective: 'Guerre froide', plannedDurationMin: null },
      createdAt: at(12, 15),
      activeMs: 60_000,
    },
    { faceObservedMs: 48_000 },
  );
  const older = makeSessionRecord(
    {
      id: 's-older',
      draft: { subject: 'Anglais', objective: 'Vocabulaire', plannedDurationMin: null },
      createdAt: at(12, 8),
      activeMs: 60_000,
    },
    { faceObservedMs: 48_000 },
  );
  return { today, phoneSession, previous, older, phone, eyes, alert };
}

describe('AICoachPage — local deterministic coach', () => {
  it('renders real daily/weekly summaries, traceable recommendations and a local assistant without demo labels', async () => {
    const { today, phoneSession, previous, older, phone, eyes, alert } = buildCoachFixture();
    const repository = await seedGlobalRepository(
      [
        { session: today },
        { session: phoneSession, events: [phone, eyes], alerts: [alert] },
        { session: previous },
        { session: older },
      ],
      { now: () => NOW },
    );
    const user = userEvent.setup();
    renderWithRouter(<AppRoutes />, ['/coach'], { repository, now: () => NOW });

    await screen.findByRole('heading', { level: 1, name: page.title });
    expect(await screen.findByTestId('coach-daily-summary')).toBeInTheDocument();
    expect(screen.queryByTestId('demo-banner')).not.toBeInTheDocument();
    expect(screen.queryByText(copy.demo.badge)).not.toBeInTheDocument();
    expect(screen.queryByText(/démonstration/i)).not.toBeInTheDocument();

    expect(screen.getByTestId('coach-local-only')).toHaveTextContent(page.localOnlyTitle);
    expect(screen.getByTestId('coach-local-only')).toHaveTextContent(
      'Aucune donnée n’est envoyée à un service externe',
    );

    // Daily summary: only today's clean Maths session.
    expect(screen.getByTestId('coach-daily-sessions')).toHaveTextContent('1');
    expect(screen.getByTestId('coach-daily-active')).toHaveTextContent('01:00');
    expect(screen.getByTestId('coach-daily-score')).toHaveTextContent('100 / 100');
    expect(screen.getByTestId('coach-daily-estimated-focus')).toHaveTextContent('01:00');
    expect(screen.getByTestId('coach-daily-phone-events')).toHaveTextContent('0');
    expect(screen.getByTestId('coach-daily-eye-events')).toHaveTextContent('0');

    // Weekly trend: current week (2 sessions, score 92) vs previous week (1 session, score 100).
    const weekly = screen.getByTestId('coach-weekly-comparison');
    expect(weekly).toHaveTextContent('92 / 100');
    expect(weekly).toHaveTextContent('100 / 100');
    expect(weekly).toHaveTextContent('-8');
    expect(weekly).toHaveTextContent('+60,0 s');
    expect(screen.getByTestId('coach-weekly-trend')).toHaveTextContent(page.weeklyDeltaNote);
    const fourWeeks = screen.getByTestId('coach-four-week-table');
    expect(within(fourWeeks).getAllByRole('row')).toHaveLength(5); // header + 4 weeks
    expect(fourWeeks).toHaveTextContent('Semaine du 21/12/2026');
    expect(fourWeeks).toHaveTextContent('Semaine du 30/11/2026');

    // Recommendation: low_face_coverage for the Physique session, split observation/method + sources.
    const recommendation = screen.getByTestId('coach-recommendation-low_face_coverage');
    expect(recommendation).toHaveTextContent(page.rules.low_face_coverage.title);
    expect(within(recommendation).getByTestId('coach-observation')).toHaveTextContent(
      'couverture d’observation du visage inférieure à 50 %',
    );
    expect(within(recommendation).getByTestId('coach-suggestion')).toHaveTextContent(
      'vérifier le cadrage',
    );
    expect(
      within(recommendation).getByRole('link', {
        name: 'Session du 22/12/2026 — Physique',
      }),
    ).toHaveAttribute('href', '/history?session=s-phone');
    expect(
      screen.queryByTestId('coach-recommendation-phone_visible_repeated'),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByTestId('coach-recommendation-low_coverage_unknown'),
    ).not.toBeInTheDocument();

    // Assistant: example question -> local weekly answer with source links.
    await user.click(screen.getByTestId('coach-example-0'));
    let exchanges = screen.getAllByTestId('coach-exchange');
    expect(exchanges).toHaveLength(1);
    let answer = within(exchanges[0]!).getByTestId('coach-answer');
    expect(answer).toHaveTextContent('Cette semaine : 2 session(s) terminée(s)');
    expect(answer).toHaveTextContent('92 / 100');
    expect(answer).toHaveTextContent('La semaine précédente : 1 session(s)');
    expect(answer).toHaveTextContent('écart de score : -8');
    const sources = within(exchanges[0]!).getByTestId('coach-answer-sources');
    expect(
      within(sources).getByRole('link', { name: 'Session du 25/12/2026 — Mathématiques' }),
    ).toHaveAttribute('href', '/history?session=s-today');
    expect(
      within(sources).getByRole('link', { name: 'Session du 22/12/2026 — Physique' }),
    ).toHaveAttribute('href', '/history?session=s-phone');
    expect(within(exchanges[0]!).getByTestId('coach-answer')).toBeInTheDocument();
    expect(exchanges[0]).toHaveTextContent(page.assistantNoExternal);

    // Typed phone question -> event count + source event line.
    await user.type(
      screen.getByLabelText(page.assistantInputLabel),
      "Combien d'événements téléphone ?",
    );
    await user.click(screen.getByTestId('coach-question-submit'));
    exchanges = screen.getAllByTestId('coach-exchange');
    expect(exchanges).toHaveLength(2);
    answer = within(exchanges[1]!).getByTestId('coach-answer');
    expect(answer).toHaveTextContent('1 événement(s) « téléphone détecté » confirmé(s)');
    expect(answer).toHaveTextContent('00:06');
    expect(answer).toHaveTextContent('Cela ne signifie pas qu’il est utilisé');
    expect(within(exchanges[1]!).getByTestId('coach-answer-sources')).toHaveTextContent(
      '1 événement(s) confirmé(s) associé(s)',
    );

    // Recommendations question -> count + list of recommended rule titles.
    await user.click(screen.getByTestId('coach-example-3'));
    exchanges = screen.getAllByTestId('coach-exchange');
    answer = within(exchanges[2]!).getByTestId('coach-answer');
    expect(answer).toHaveTextContent('1 recommandation(s) sont déclenchées');
    expect(within(exchanges[2]!).getByTestId('coach-answer-recommendations')).toHaveTextContent(
      page.rules.low_face_coverage.title,
    );

    // Unknown question -> explicit limitation message, no invented answer or source block.
    await user.type(screen.getByLabelText(page.assistantInputLabel), 'Raconte-moi une blague');
    await user.click(screen.getByTestId('coach-question-submit'));
    exchanges = screen.getAllByTestId('coach-exchange');
    expect(exchanges).toHaveLength(4);
    expect(within(exchanges[3]!).getByTestId('coach-answer')).toHaveTextContent(
      page.assistant.unknown,
    );
    expect(within(exchanges[3]!).queryByTestId('coach-answer-sources')).not.toBeInTheDocument();
    expect(
      within(exchanges[3]!).queryByTestId('coach-answer-recommendations'),
    ).not.toBeInTheDocument();

    // Clearing the conversation returns to the empty assistant prompt.
    await user.click(screen.getByTestId('coach-assistant-clear'));
    expect(screen.getByTestId('coach-assistant-empty')).toHaveTextContent(page.assistantEmpty);
    expect(screen.queryAllByTestId('coach-exchange')).toHaveLength(0);

    // Validation error for whitespace-only input (no message added).
    await user.type(screen.getByLabelText(page.assistantInputLabel), '   ');
    await user.click(screen.getByTestId('coach-question-submit'));
    expect(await screen.findByTestId('coach-assistant-error')).toHaveTextContent(
      page.assistantInvalid,
    );
    expect(screen.queryAllByTestId('coach-exchange')).toHaveLength(0);
  });

  it('answers subject, score, eyes and face questions and exposes local-only no-data assistant behavior', async () => {
    const { today, phoneSession, previous, older, phone, eyes, alert } = buildCoachFixture();
    const repository = await seedGlobalRepository(
      [
        { session: today },
        { session: phoneSession, events: [phone, eyes], alerts: [alert] },
        { session: previous },
        { session: older },
      ],
      { now: () => NOW },
    );
    const user = userEvent.setup();
    renderWithRouter(<AppRoutes />, ['/coach'], { repository, now: () => NOW });
    await screen.findByTestId('coach-assistant');

    const ask = async (question: string) => {
      await user.type(screen.getByLabelText(page.assistantInputLabel), question);
      await user.click(screen.getByTestId('coach-question-submit'));
      const exchanges = screen.getAllByTestId('coach-exchange');
      return exchanges[exchanges.length - 1]!;
    };

    const subjectsExchange = await ask('Quelles matières ai-je travaillées ?');
    const subjects = within(subjectsExchange).getByTestId('coach-answer-subjects');
    expect(subjects).toHaveTextContent('Mathématiques : 1 session(s)');
    expect(subjects).toHaveTextContent('Physique : 1 session(s)');
    expect(subjects).toHaveTextContent('Histoire : 1 session(s)');
    expect(subjects).not.toHaveTextContent('Anglais'); // older than 14-day lookback

    const scoreExchange = await ask('Quel est mon score ?');
    expect(within(scoreExchange).getByTestId('coach-answer')).toHaveTextContent('95 / 100');
    expect(within(scoreExchange).getByTestId('coach-answer')).toHaveTextContent(
      '3 session(s) notée(s)',
    );
    expect(within(scoreExchange).getByTestId('coach-answer')).toHaveTextContent(
      'ne mesure pas l’attention',
    );

    const eyesExchange = await ask('Y a-t-il eu des fermetures des yeux ?');
    expect(within(eyesExchange).getByTestId('coach-answer')).toHaveTextContent(
      '1 événement(s) « yeux fermés de façon prolongée » confirmé(s)',
    );
    expect(within(eyesExchange).getByTestId('coach-answer')).toHaveTextContent(
      'Observation comportementale, sans diagnostic',
    );

    const faceExchange = await ask('Quelle est ma couverture du visage ?');
    expect(within(faceExchange).getByTestId('coach-answer')).toHaveTextContent(
      'couverture d’observation du visage de 66,7 %',
    );
    expect(within(faceExchange).getByTestId('coach-answer')).toHaveTextContent(
      '1 session(s) avec couverture inférieure à 50 %',
    );
    expect(within(faceExchange).getByTestId('coach-answer')).toHaveTextContent(
      'Le visage non détecté n’est pas compté comme une distraction',
    );

    const todayExchange = await ask('Résume mon aujourd’hui');
    expect(within(todayExchange).getByTestId('coach-answer')).toHaveTextContent(
      'Aujourd’hui (heure locale) : 1 session(s) terminée(s)',
    );
    expect(within(todayExchange).getByTestId('coach-answer')).toHaveTextContent('100 / 100');
  });

  it('shows a clear empty state when no closed session is stored (no invented recommendation)', async () => {
    const repository = await seedGlobalRepository([], { now: () => NOW });
    renderWithRouter(<AppRoutes />, ['/coach'], { repository, now: () => NOW });
    await screen.findByRole('heading', { level: 1, name: page.title });
    expect(await screen.findByTestId('coach-empty')).toHaveTextContent(page.emptyTitle);
    expect(screen.getByTestId('coach-empty')).toHaveTextContent(page.emptyBody);
    expect(screen.queryByTestId('coach-recommendation-low_face_coverage')).not.toBeInTheDocument();
    expect(screen.queryByTestId('coach-assistant')).not.toBeInTheDocument();
    expect(screen.queryByTestId('demo-banner')).not.toBeInTheDocument();
  });

  it('shows a recoverable load error and reloads coach data when retried', async () => {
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
        if (failPageReads && query?.fromCreatedAt !== undefined) {
          throw createAppError('STORAGE_READ_FAILED', 'simulated coach read failure', true);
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
    const user = userEvent.setup();
    renderWithRouter(<AppRoutes />, ['/coach'], { repository, now: () => NOW });

    const errorAlert = await screen.findByTestId('coach-error');
    expect(errorAlert).toHaveTextContent(page.loadError);
    expect(errorAlert).toHaveTextContent(copy.storageErrors.STORAGE_READ_FAILED);
    failPageReads = false;
    await user.click(screen.getByRole('button', { name: copy.storage.retryLoad }));
    expect(await screen.findByTestId('coach-empty')).toBeInTheDocument();
    expect(screen.queryByTestId('coach-error')).not.toBeInTheDocument();
  });
});
