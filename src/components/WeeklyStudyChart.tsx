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
import type { DemoWeekPoint } from '../lib/demo-data';
import { copy } from '../i18n';
import { DemoBadge } from './DemoBadge';

export interface WeeklyStudyChartProps {
  data: readonly DemoWeekPoint[];
}

const STUDY_COLOR = '#1d4ed8';
const FOCUS_COLOR = '#047857';

export function WeeklyStudyChart({ data }: WeeklyStudyChartProps) {
  return (
    <figure className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <figcaption className="text-sm font-medium text-slate-700">
          {copy.pages.dashboard.weeklyOverviewDescription}
        </figcaption>
        <DemoBadge />
      </div>
      <div
        className="h-64 w-full"
        role="img"
        aria-label={`${copy.demo.chartLabel} : temps d’étude et temps de concentration estimé sur sept jours (données fictives).`}
      >
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={[...data]} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
            <defs>
              <linearGradient id="demo-study" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor={STUDY_COLOR} stopOpacity={0.32} />
                <stop offset="95%" stopColor={STUDY_COLOR} stopOpacity={0.03} />
              </linearGradient>
              <linearGradient id="demo-focus" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor={FOCUS_COLOR} stopOpacity={0.28} />
                <stop offset="95%" stopColor={FOCUS_COLOR} stopOpacity={0.03} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
            <XAxis dataKey="day" tick={{ fontSize: 12, fill: '#475569' }} />
            <YAxis tick={{ fontSize: 12, fill: '#475569' }} unit=" min" width={64} />
            <Tooltip
              formatter={(value, name) => [`${String(value)} min`, String(name)]}
              labelFormatter={(label) => `Jour : ${String(label)} (démo)`}
            />
            <Legend wrapperStyle={{ fontSize: 12 }} />
            <Area
              type="monotone"
              dataKey="studyMinutes"
              name="Temps d’étude"
              stroke={STUDY_COLOR}
              fill="url(#demo-study)"
              strokeWidth={2}
              isAnimationActive={false}
            />
            <Area
              type="monotone"
              dataKey="estimatedFocusMinutes"
              name={copy.common.estimatedFocusTime}
              stroke={FOCUS_COLOR}
              fill="url(#demo-focus)"
              strokeWidth={2}
              isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
      <details className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 text-xs text-slate-600">
        <summary className="cursor-pointer font-medium text-slate-700">
          Afficher les valeurs (démonstration)
        </summary>
        <table className="mt-2 w-full max-w-md text-left">
          <thead>
            <tr>
              <th scope="col" className="py-1 pr-4 font-semibold">
                Jour
              </th>
              <th scope="col" className="py-1 pr-4 font-semibold">
                Temps d’étude
              </th>
              <th scope="col" className="py-1 font-semibold">
                {copy.common.estimatedFocusTime}
              </th>
            </tr>
          </thead>
          <tbody>
            {data.map((point) => (
              <tr key={point.day}>
                <th scope="row" className="py-1 pr-4 font-medium text-slate-700">
                  {point.day}
                </th>
                <td className="py-1 pr-4">
                  {point.studyMinutes} {copy.common.minutes}
                </td>
                <td className="py-1">
                  {point.estimatedFocusMinutes} {copy.common.minutes}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
