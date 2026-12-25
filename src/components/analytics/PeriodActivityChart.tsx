import { useId } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { copy } from '../../i18n';
import { formatClockDuration, formatDecimal } from '../../lib/format';

export interface ActivityChartPoint {
  key: string;
  label: string;
  trackedMs: number;
  estimatedFocusMs: number;
  score: number | null;
}

const STUDY_COLOR = '#1d4ed8';
const FOCUS_COLOR = '#047857';

const page = copy.pages.analytics;

/** Real-data daily/weekly activity chart (no demo badge, accessible image + value table). */
export function PeriodActivityChart({ points }: { points: readonly ActivityChartPoint[] }) {
  const gradientId = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const data = points.map((point) => ({
    ...point,
    trackedMinutes: Math.round((point.trackedMs / 60_000) * 10) / 10,
    estimatedFocusMinutes: Math.round((point.estimatedFocusMs / 60_000) * 10) / 10,
  }));

  return (
    <figure className="space-y-3">
      <figcaption className="text-sm text-slate-700">{page.chartDescription}</figcaption>
      <div className="h-64 w-full" role="img" aria-label={page.chartAriaLabel}>
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
            <defs>
              <linearGradient id={`study-${gradientId}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor={STUDY_COLOR} stopOpacity={0.32} />
                <stop offset="95%" stopColor={STUDY_COLOR} stopOpacity={0.03} />
              </linearGradient>
              <linearGradient id={`focus-${gradientId}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor={FOCUS_COLOR} stopOpacity={0.28} />
                <stop offset="95%" stopColor={FOCUS_COLOR} stopOpacity={0.03} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
            <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#475569' }} />
            <YAxis tick={{ fontSize: 12, fill: '#475569' }} unit=" min" width={64} />
            <Tooltip
              formatter={(value, name) => [
                `${formatDecimal(Number(value), 1)} ${copy.common.minutes}`,
                String(name),
              ]}
              labelFormatter={(label) => String(label)}
            />
            <Legend wrapperStyle={{ fontSize: 12 }} />
            <Area
              type="monotone"
              dataKey="trackedMinutes"
              name={page.trackedTime}
              stroke={STUDY_COLOR}
              fill={`url(#study-${gradientId})`}
              strokeWidth={2}
              isAnimationActive={false}
            />
            <Area
              type="monotone"
              dataKey="estimatedFocusMinutes"
              name={copy.common.estimatedFocusTime}
              stroke={FOCUS_COLOR}
              fill={`url(#focus-${gradientId})`}
              strokeWidth={2}
              isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
      <details className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 text-xs text-slate-600">
        <summary className="cursor-pointer font-medium text-slate-700">
          {page.chartTableToggle}
        </summary>
        <div className="mt-2 overflow-x-auto">
          <table className="w-full max-w-2xl text-left">
            <thead>
              <tr>
                <th scope="col" className="py-1 pr-4 font-semibold">
                  {page.chartTablePeriod}
                </th>
                <th scope="col" className="py-1 pr-4 font-semibold">
                  {page.chartTableTracked}
                </th>
                <th scope="col" className="py-1 pr-4 font-semibold">
                  {page.chartTableEstimated}
                </th>
                <th scope="col" className="py-1 font-semibold">
                  {page.chartTableScore}
                </th>
              </tr>
            </thead>
            <tbody>
              {points.map((point) => (
                <tr key={point.key}>
                  <th scope="row" className="py-1 pr-4 font-medium text-slate-700">
                    {point.label}
                  </th>
                  <td className="py-1 pr-4">{formatClockDuration(point.trackedMs)}</td>
                  <td className="py-1 pr-4">{formatClockDuration(point.estimatedFocusMs)}</td>
                  <td className="py-1">
                    {point.score === null ? copy.common.scoreInsufficient : `${point.score} / 100`}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  );
}
