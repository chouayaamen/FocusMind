import { useSearchParams } from 'react-router-dom';
import AnalyticsPage from './AnalyticsPage';
import SessionHistoryPage from './SessionHistoryPage';
import { cn } from '../lib/cn';

/**
 * Analytics route hosting two views: the analytics overview and the session history/report
 * (formerly /history). Deep links: /analytics?view=history&session=<id>.
 */
export default function AnalyticsRoute() {
  const [searchParams, setSearchParams] = useSearchParams();
  const view = searchParams.get('view') === 'history' ? 'history' : 'overview';

  const setView = (next: 'overview' | 'history') => {
    const params = new URLSearchParams(searchParams);
    if (next === 'history') params.set('view', 'history');
    else params.delete('view');
    setSearchParams(params, { replace: true });
  };

  return (
    <div>
      <div
        role="tablist"
        aria-label="Analytics views"
        className="mb-5 inline-flex flex-wrap items-center gap-1 rounded-[10px] bg-[var(--surface-hover)] p-1"
      >
        {(
          [
            ['overview', 'Overview'],
            ['history', 'Session history'],
          ] as const
        ).map(([value, label]) => {
          const active = view === value;
          return (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setView(value)}
              className={cn(
                'inline-flex h-8 items-center rounded-lg px-3 text-[13px] font-medium transition-colors',
                active
                  ? 'bg-[var(--surface)] text-[var(--text)] shadow-[var(--shadow-sm)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text)]',
              )}
            >
              {label}
            </button>
          );
        })}
      </div>
      {view === 'history' ? <SessionHistoryPage /> : <AnalyticsPage />}
    </div>
  );
}
