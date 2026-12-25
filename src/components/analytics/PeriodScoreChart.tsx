import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { copy } from '../../i18n';

export interface ScoreChartPoint {
  key: string;
  label: string;
  score: number | null;
}

const page = copy.pages.analytics;

/** Real-data behavioral score trend per day/week period (null gaps when insufficient). */
export function PeriodScoreChart({ points }: { points: readonly ScoreChartPoint[] }) {
  return (
    <div className="h-56 w-full" role="img" aria-label={page.scoreChartAriaLabel}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={[...points]} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
          <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#475569' }} interval={0} />
          <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: '#475569' }} width={44} />
          <Tooltip
            formatter={(value) =>
              value === null || value === undefined
                ? [copy.common.scoreInsufficient, page.periodScore]
                : [`${String(value)} / 100`, page.periodScore]
            }
            labelFormatter={(label) => String(label)}
          />
          <Bar
            dataKey="score"
            name={page.periodScore}
            fill="#1d4ed8"
            radius={[6, 6, 0, 0]}
            isAnimationActive={false}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
