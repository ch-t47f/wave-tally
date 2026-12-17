'use client';

import { camRewinds, spotCams, SURFLINE_REWIND_DAYS, type SessionAnalysis, type Wave } from '@wave-tally/core';
import { useState } from 'react';
import { fmtClockSec, fmtDistance, fmtDuration, fmtSpeed, type Units } from '@/lib/format';

type SortKey = 'index' | 'distanceM' | 'maxSpeedMs';

const SORTS: Array<{ key: SortKey; label: string }> = [
  { key: 'index', label: 'Order' },
  { key: 'distanceM', label: 'Longest' },
  { key: 'maxSpeedMs', label: 'Fastest' },
];

interface Props {
  analysis: SessionAnalysis;
  units: Units;
  selected: number | null;
  onSelect: (index: number | null) => void;
}

/** "Surfline's Swami's cam", "Surfline's Action Cam". */
const camLabel = (name: string) => `Surfline's ${name}${/\bcam$/i.test(name) ? '' : ' cam'}`;

/** Wave list in WaveRow style: rows separated by 2px rules, selected row on surface. */
export default function WaveTable({ analysis, units, selected, onSelect }: Props) {
  const [sort, setSort] = useState<SortKey>('index');
  const [camIdx, setCamIdx] = useState(0);
  const [now] = useState(() => Date.now());
  const { waves, summary, spot } = analysis;

  if (waves.length === 0) {
    return (
      <div className="tile body p-4">
        No waves found in this session. If you did catch some, try lowering the ride speed in detection settings below.
      </div>
    );
  }

  const rows = [...waves].sort((a, b) => (sort === 'index' ? a.index - b.index : b[sort] - a[sort]));

  // Surfline cam rewinds: only at a break with a cam, and only for waves Surfline still has footage of.
  const cams = spotCams(spot)?.cams ?? [];
  const rewindOf = (w: Wave) => camRewinds(spot, w.start, now)[camIdx];
  const anyRewind = cams.length > 0 && waves.some((w) => rewindOf(w));
  const badge = (w: Wave) =>
    w.index === summary.longestWaveByDistance ? (
      <span className="badge badge-signal">Best</span>
    ) : w.index === summary.fastestWave ? (
      <span className="badge badge-outline">Fastest</span>
    ) : null;

  return (
    <div className="tile flex max-h-[30rem] flex-col overflow-hidden">
      <div className="flex items-center justify-between gap-3 border-b-2 border-line px-4 py-2">
        <h2 className="display-s">{waves.length} {waves.length === 1 ? 'wave' : 'waves'}</h2>
        <div role="group" aria-label="Sort waves" className="flex gap-1">
          {SORTS.map((s) => (
            <button
              key={s.key}
              onClick={() => setSort(s.key)}
              aria-pressed={sort === s.key}
              className={`focus-ring label rounded-s px-2 py-1 uppercase ${sort === s.key ? 'bg-ink text-foam' : 'text-ink-muted hover:text-ink'}`}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>
      {anyRewind && cams.length > 1 && (
        <div className="body-s flex flex-wrap items-center gap-2 border-b-2 border-line px-4 py-2">
          <span id="cam-picker" className="text-ink-muted">
            Surfline cam
          </span>
          <div role="group" aria-labelledby="cam-picker" className="flex gap-1">
            {cams.map((c, i) => (
              <button
                key={c.id}
                onClick={() => setCamIdx(i)}
                aria-pressed={camIdx === i}
                className={`focus-ring label rounded-s px-2 py-1 uppercase ${camIdx === i ? 'bg-ink text-foam' : 'text-ink-muted hover:text-ink'}`}
              >
                {c.name}
              </button>
            ))}
          </div>
        </div>
      )}
      <ul className="overflow-auto">
        {rows.map((w) => {
          const isSel = w.index === selected;
          const rewind = rewindOf(w);
          return (
            <li key={w.index} className={`flex border-b-2 border-line last:border-b-0 ${isSel ? 'bg-surface' : ''}`}>
              <button
                onClick={() => onSelect(isSel ? null : w.index)}
                aria-pressed={isSel}
                className={`focus-ring flex min-h-12 min-w-0 flex-1 items-center gap-3 px-4 py-2.5 text-left ${isSel ? '' : 'hover:bg-surface'}`}
              >
                <span className="display-s tabular w-9 shrink-0">{String(w.index).padStart(2, '0')}</span>
                <span className="body-s min-w-0 flex-1">
                  <span className="mono">{fmtClockSec(w.start)}</span> · {fmtDuration(w.durationS)}
                </span>
                <span className="body-s tabular w-16 text-right">{fmtDistance(w.distanceM, units)}</span>
                <span className="body-s tabular w-20 text-right font-semibold">{fmtSpeed(w.maxSpeedMs, units)}</span>
                <span className="flex w-16 justify-end">{badge(w)}</span>
              </button>
              {anyRewind && (
                <span className="flex w-11 shrink-0 items-center justify-end pr-4">
                  {rewind && (
                    <a
                      href={rewind.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`Watch wave ${w.index} on ${camLabel(rewind.cam.name)}`}
                      title={`Watch on ${camLabel(rewind.cam.name)}`}
                      className="focus-ring label rounded-s uppercase underline underline-offset-[3px]"
                    >
                      Cam
                    </a>
                  )}
                </span>
              )}
            </li>
          );
        })}
      </ul>
      {cams.length > 0 && !anyRewind && (
        <p className="body-s border-t-2 border-line px-4 py-2 text-ink-muted">
          {spot?.name} has a Surfline cam, but Surfline only keeps rewinds for {SURFLINE_REWIND_DAYS} days.
        </p>
      )}
    </div>
  );
}
