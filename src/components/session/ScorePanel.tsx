import type { EventCounts } from '../../domain/events';
import type { FocusScoreConfig, FocusScoreResult } from '../../domain/focus-score';
import { copy } from '../../i18n';
import {
  formatClock,
  formatClockDuration,
  formatDecimal,
  formatDurationSeconds,
  formatTemplate,
} from '../../lib/format';
import { Badge, type BadgeProps } from '../ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';

interface ScorePanelProps {
  score: FocusScoreResult;
  config: FocusScoreConfig;
  eventCounts?: EventCounts;
  alertCount?: number;
  /** Live provisional estimate during a session vs final completed-session score. */
  live?: boolean;
  /** Overrides the final note (e.g. recovered/interrupted session). */
  finalNote?: string;
  className?: string;
}

function badgeForStatus(status: FocusScoreResult['status']): {
  label: string;
  variant: NonNullable<BadgeProps['variant']>;
} {
  switch (status) {
    case 'available':
      return { label: copy.score.availableBadge, variant: 'info' };
    case 'partial':
      return { label: copy.score.partialBadge, variant: 'warning' };
    case 'insufficient_data':
    default:
      return { label: copy.score.insufficientBadge, variant: 'default' };
  }
}

function percent(value: number | null): string {
  if (value === null) return copy.score.notAvailable;
  return `${formatDecimal(value * 100, 1)} %`;
}

function Statement({ label, value, testId }: { label: string; value: string; testId?: string }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2">
      <dt className="text-xs text-slate-500">{label}</dt>
      <dd className="mt-0.5 text-sm font-medium text-slate-900" data-testid={testId}>
        {value}
      </dd>
    </div>
  );
}

/**
 * Explainable Focus Score panel (ADR-0009, FOCUS_SCORING_SPEC §8).
 * Always shows the behavioral-estimate qualifier, disclaimer, status, inputs, weights,
 * penalty breakdown, coverage reasons and formula version. Never claims to measure attention.
 */
export function ScorePanel({
  score,
  config,
  eventCounts,
  alertCount,
  live = false,
  finalNote,
  className,
}: ScorePanelProps) {
  const badge = badgeForStatus(score.status);
  const insufficient = score.status === 'insufficient_data';
  const partialReasons = score.coverage.faceComponentReasons
    .filter((reason) => reason !== 'face_component_available')
    .map((reason) => copy.score.reasons[reason])
    .join(', ');
  const weights = formatTemplate(copy.score.stats.weightsValue, {
    phone: formatDecimal(score.effectiveWeights.phone, 0),
    eyes: formatDecimal(score.effectiveWeights.eyes, 0),
  });

  return (
    <Card data-testid="score-panel" className={className} aria-labelledby="score-panel-title">
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="space-y-1">
            <CardTitle id="score-panel-title">{copy.score.title}</CardTitle>
            <p className="text-sm text-slate-600">
              {live ? copy.score.liveNote : (finalNote ?? copy.score.finalNote)}
            </p>
          </div>
          <Badge variant={badge.variant} data-testid="score-status-badge">
            {badge.label}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <p className="flex items-baseline gap-1.5" aria-live="off">
            <span
              className="text-4xl font-bold tracking-tight text-slate-950"
              data-testid="score-value"
            >
              {score.score === null ? copy.score.notAvailable : score.score}
            </span>
            {score.score === null ? (
              <span className="text-sm font-semibold text-slate-600">
                {copy.score.insufficientBadge}
              </span>
            ) : (
              <span className="text-base text-slate-500">{copy.common.outOf100}</span>
            )}
          </p>
          <p className="text-xs text-slate-500">
            {formatTemplate(copy.score.formulaLabel, { version: score.formulaVersion })} ·{' '}
            {formatTemplate(copy.score.computedAtLabel, { time: formatClock(score.computedAt) })}
          </p>
        </div>

        <p className="rounded-lg bg-slate-50 px-3 py-2 text-sm font-medium text-slate-800 ring-1 ring-slate-200">
          {copy.common.scoreDisclaimer}
        </p>

        {insufficient ? (
          <p className="text-sm text-slate-700">
            {formatTemplate(copy.score.insufficientBody, {
              minActive: formatClockDuration(config.minScorableActiveMs),
            })}
          </p>
        ) : null}

        {score.status === 'partial' ? (
          <p
            className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-950"
            data-testid="score-partial-note"
          >
            {formatTemplate(copy.score.partialNote, { reasons: partialReasons })}
          </p>
        ) : null}

        <section aria-labelledby="score-components-title" className="space-y-2">
          <div>
            <h3 id="score-components-title" className="text-sm font-semibold text-slate-900">
              {copy.score.componentsTitle}
            </h3>
            <p className="text-xs text-slate-600">{copy.score.componentsDescription}</p>
          </div>
          <dl className="grid gap-2 text-sm sm:grid-cols-2 lg:grid-cols-3">
            <Statement
              label={copy.score.stats.activeTime}
              value={formatClockDuration(score.inputs.activeMs)}
              testId="score-active-time"
            />
            <Statement
              label={copy.score.stats.faceObserved}
              value={formatClockDuration(score.inputs.faceObservedMs)}
              testId="score-face-observed"
            />
            <Statement
              label={copy.score.stats.coverage}
              value={percent(score.faceCoverageRatio)}
              testId="score-coverage"
            />
            <Statement
              label={copy.score.stats.phoneDetected}
              value={formatDurationSeconds(score.inputs.phoneDetectedMs)}
            />
            <Statement
              label={copy.score.stats.eyesClosed}
              value={formatDurationSeconds(score.inputs.prolongedEyesClosedMs)}
            />
            <Statement
              label={copy.score.stats.phoneExposure}
              value={percent(score.phoneExposure)}
              testId="score-phone-exposure"
            />
            <Statement
              label={copy.score.stats.eyeExposure}
              value={percent(score.eyeClosureExposure)}
              testId="score-eye-exposure"
            />
            <Statement
              label={copy.score.stats.effectiveWeights}
              value={weights}
              testId="score-weights"
            />
            <Statement
              label={copy.score.stats.penaltyPhone}
              value={formatDecimal(score.penalty.phonePoints, 2)}
            />
            <Statement
              label={copy.score.stats.penaltyEyes}
              value={formatDecimal(score.penalty.eyePoints, 2)}
            />
            <Statement
              label={copy.score.stats.penaltyTotal}
              value={formatDecimal(score.penalty.totalPoints, 2)}
              testId="score-total-penalty"
            />
            <Statement
              label={copy.score.stats.estimatedFocusTime}
              value={
                score.estimatedFocusMs === null
                  ? copy.score.notAvailable
                  : formatClockDuration(score.estimatedFocusMs)
              }
              testId="score-estimated-focus"
            />
            {eventCounts ? (
              <Statement
                label={copy.score.stats.eventsCount}
                value={formatTemplate(copy.score.stats.eventsValue, {
                  phone: eventCounts.phone_detected,
                  eyes: eventCounts.eyes_closed_prolonged,
                  face: eventCounts.face_absent,
                  head: eventCounts.head_orientation_changed,
                })}
                testId="score-event-counts"
              />
            ) : null}
            {alertCount !== undefined ? (
              <Statement
                label={copy.score.stats.alertCount}
                value={String(alertCount)}
                testId="score-alert-count"
              />
            ) : null}
          </dl>
        </section>
      </CardContent>
    </Card>
  );
}
