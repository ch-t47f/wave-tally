'use client';

import type { SessionAnalysis, Wave } from '@wave-tally/core';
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

/** Wave list in WaveRow style: rows separated by 2px rules, selected row on surface. */
export default function WaveTable({ analysis, units, selected, onSelect }: Props) {
  const [sort, setSort] = useState<SortKey>('index');
  const { waves, summary } = analysis;

  if (waves.length === 0) {
    return (
      <div className="tile body p-4">
        No waves found in this session. If you did catch some, try lowering the ride speed in detection settings below.
      </div>
    );
  }

  const rows = [...waves].sort((a, b) => (sort === 'index' ? a.index - b.index : b[sort] - a[sort]));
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
      <ul className="overflow-auto">
        {rows.map((w) => {
          const isSel = w.index === selected;
          return (
            <li key={w.index} className="border-b-2 border-line last:border-b-0">
              <button
                onClick={() => onSelect(isSel ? null : w.index)}
                aria-pressed={isSel}
                className={`focus-ring flex min-h-12 w-full items-center gap-3 px-4 py-2.5 text-left ${isSel ? 'bg-surface' : 'hover:bg-surface'}`}
              >
                <span className="display-s tabular w-9 shrink-0">{String(w.index).padStart(2, '0')}</span>
                <span className="body-s min-w-0 flex-1">
                  <span className="mono">{fmtClockSec(w.start)}</span> · {fmtDuration(w.durationS)}
                </span>
                <span className="body-s tabular w-16 text-right">{fmtDistance(w.distanceM, units)}</span>
                <span className="body-s tabular w-20 text-right font-semibold">{fmtSpeed(w.maxSpeedMs, units)}</span>
                <span className="flex w-16 justify-end">{badge(w)}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
