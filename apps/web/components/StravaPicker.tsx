'use client';

import { isSurfActivity, sportLabel, type StravaActivitySummary } from '@wave-tally/core';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { fmtClock, fmtDate, fmtDuration } from '@/lib/format';
import { listSessions } from '@/lib/storage';
import { RackUp } from './Loader';

interface Props {
  /** Activity being imported, if any (its row shows progress and the rest are disabled). */
  importingId: string | null;
  onPick: (activityId: string) => void;
  /** The Strava connection expired or was revoked while listing. */
  onNeedsConnect: () => void;
  onClose: () => void;
}

interface Page {
  activities?: StravaActivitySummary[];
  nextPage?: number | null;
  error?: string;
  needsConnect?: boolean;
}

/**
 * The connected athlete's recent Strava activities, newest first, to pick one to analyse.
 * Shows surf sessions by default. Activities already analysed in this browser open their
 * saved session instead of importing again.
 */
export default function StravaPicker({ importingId, onPick, onNeedsConnect, onClose }: Props) {
  const [activities, setActivities] = useState<StravaActivitySummary[]>([]);
  const [nextPage, setNextPage] = useState<number | null>(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);
  /** Strava activity id → newest saved session made from it. */
  const [imported, setImported] = useState<Map<string, string>>(new Map());

  async function loadPage(page: number) {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/strava/activities?page=${page}`);
      const data = (await res.json()) as Page;
      if (data.needsConnect) return onNeedsConnect();
      if (!res.ok || !data.activities) throw new Error(data.error ?? 'Couldn’t list your Strava activities.');
      setActivities((list) => [...list, ...data.activities!.filter((a) => !list.some((b) => b.id === a.id))]);
      setNextPage(data.nextPage ?? null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Couldn’t reach the server. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    // Defer so state updates happen outside the effect body.
    queueMicrotask(() => void loadPage(1));
    listSessions().then(
      (sessions) => {
        const m = new Map<string, string>();
        // listSessions is newest first, so the first session per activity wins.
        for (const s of sessions) if (s.stravaActivityId && !m.has(s.stravaActivityId)) m.set(s.stravaActivityId, s.id);
        setImported(m);
      },
      () => undefined,
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const shown = showAll ? activities : activities.filter(isSurfActivity);
  const hiddenCount = activities.length - shown.length;

  return (
    <div className="tile overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b-2 border-line px-4 py-3">
        <h3 className="title">Your Strava activities</h3>
        <div className="flex items-center gap-4">
          <label className="body-s flex min-h-11 cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={showAll}
              onChange={(e) => setShowAll(e.target.checked)}
              className="focus-ring size-4 accent-[var(--ink)]"
            />
            Show all activity types
          </label>
          <button type="button" onClick={onClose} className="btn btn-ghost min-h-0 px-2 py-1">
            Close
          </button>
        </div>
      </div>

      <ul>
        {shown.map((a) => (
          <ActivityRow
            key={a.id}
            activity={a}
            showSport={showAll}
            sessionId={imported.get(a.id) ?? null}
            importing={importingId === a.id}
            disabled={!!importingId}
            onPick={() => onPick(a.id)}
          />
        ))}
      </ul>

      {(loading || error || nextPage || shown.length === 0) && (
        <div className={`space-y-3 px-4 py-3 ${shown.length > 0 ? 'border-t-2 border-line' : ''}`}>
          {!loading && !error && shown.length === 0 && (
            <p className="body-s text-ink-muted">
              {activities.length === 0
                ? 'No activities on your Strava account yet.'
                : `No surf sessions in your latest ${activities.length} activities.`}
              {hiddenCount > 0 && ' Load more, or show all activity types.'}
            </p>
          )}
          {error && (
            <p role="alert" className="body-s font-semibold">
              {error}
            </p>
          )}
          {loading ? (
            <div className="flex justify-center py-2">
              <RackUp size={32} />
            </div>
          ) : (
            (nextPage || error) && (
              <button
                type="button"
                onClick={() => void loadPage(nextPage ?? 1)}
                disabled={!!importingId}
                className="btn btn-secondary"
              >
                {error ? 'Try again' : 'Load older activities'}
              </button>
            )
          )}
        </div>
      )}
    </div>
  );
}

function ActivityRow({
  activity: a,
  showSport,
  sessionId,
  importing,
  disabled,
  onPick,
}: {
  activity: StravaActivitySummary;
  showSport: boolean;
  sessionId: string | null;
  importing: boolean;
  disabled: boolean;
  onPick: () => void;
}) {
  const details = (
    <>
      <span className="title block truncate">{a.name}</span>
      <span className="body-s block text-ink-muted">
        <span className="mono">
          {fmtDate(a.start)} {fmtClock(a.start)}
        </span>{' '}
        · {fmtDuration(a.elapsedS)}
        {showSport && ` · ${sportLabel(a.sport)}`}
      </span>
    </>
  );
  const row = 'flex min-h-12 w-full items-center gap-4 px-4 py-3 text-left';
  const li = 'border-t-2 border-line first:border-t-0';

  if (!a.hasGps) {
    return (
      <li className={`${li} ${row} text-ink-muted`}>
        <span className="min-w-0 flex-1">{details}</span>
        <span className="body-s shrink-0">No GPS</span>
      </li>
    );
  }
  if (sessionId) {
    return (
      <li className={li}>
        <Link href={`/session/${sessionId}`} className={`${row} focus-ring hover:bg-surface`}>
          <span className="min-w-0 flex-1">{details}</span>
          <span className="badge badge-outline shrink-0">Analysed</span>
          <span className="body-s shrink-0 font-semibold underline underline-offset-[3px]">Open</span>
        </Link>
      </li>
    );
  }
  return (
    <li className={li}>
      <button
        type="button"
        onClick={onPick}
        disabled={disabled}
        className={`${row} focus-ring enabled:hover:bg-surface disabled:cursor-default`}
      >
        <span className={`min-w-0 flex-1 ${disabled && !importing ? 'opacity-50' : ''}`}>{details}</span>
        <span className="body-s flex shrink-0 items-center gap-2 font-semibold">
          {importing ? (
            <>
              <RackUp size={20} decorative />
              Importing…
            </>
          ) : (
            <span className={`underline underline-offset-[3px] ${disabled ? 'opacity-50' : ''}`}>Analyse</span>
          )}
        </span>
      </button>
    </li>
  );
}
