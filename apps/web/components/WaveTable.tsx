'use client';

import type { SessionAnalysis, Wave } from '@wave-tally/core';
import { useState } from 'react';
import { fmtClockSec, fmtDistance, fmtDuration, fmtSpeed, type Units } from '@/lib/format';

type SortKey = 'index' | 'durationS' | 'distanceM' | 'maxSpeedMs' | 'avgSpeedMs';

const COLUMNS: Array<{ key: SortKey; label: string }> = [
  { key: 'index', label: 'Wave' },
  { key: 'durationS', label: 'Duration' },
  { key: 'distanceM', label: 'Distance' },
  { key: 'maxSpeedMs', label: 'Top speed' },
  { key: 'avgSpeedMs', label: 'Avg speed' },
];

interface Props {
  analysis: SessionAnalysis;
  units: Units;
  selected: number | null;
  onSelect: (index: number | null) => void;
}

export default function WaveTable({ analysis, units, selected, onSelect }: Props) {
  const [sort, setSort] = useState<{ key: SortKey; desc: boolean }>({ key: 'index', desc: false });
  const { waves, summary } = analysis;

  if (waves.length === 0) {
    return <p className="rounded-xl border border-border bg-card p-4 text-muted">No waves detected. Try lowering the detection thresholds below.</p>;
  }

  const rows = [...waves].sort((a, b) => (a[sort.key] - b[sort.key]) * (sort.desc ? -1 : 1));
  const badges = (w: Wave) =>
    [w.index === summary.longestWaveByDistance && 'Longest', w.index === summary.fastestWave && 'Fastest'].filter(Boolean);

  return (
    <div className="max-h-[26rem] overflow-auto rounded-xl border border-border bg-card">
      <table className="tabular w-full whitespace-nowrap text-sm">
        <thead className="sticky top-0 bg-card text-left text-muted">
          <tr className="border-b border-border">
            {COLUMNS.map((c) => (
              <th key={c.key} className="px-3 py-2 font-medium" aria-sort={sort.key === c.key ? (sort.desc ? 'descending' : 'ascending') : 'none'}>
                <button
                  className="hover:text-foreground"
                  onClick={() => setSort((s) => ({ key: c.key, desc: s.key === c.key ? !s.desc : c.key !== 'index' }))}
                >
                  {c.label}
                  {sort.key === c.key ? (sort.desc ? ' ↓' : ' ↑') : ''}
                </button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((w) => {
            const isSel = w.index === selected;
            return (
              <tr
                key={w.index}
                onClick={() => onSelect(isSel ? null : w.index)}
                aria-selected={isSel}
                className={`cursor-pointer border-b border-border last:border-0 ${isSel ? 'bg-selected/15 shadow-[inset_3px_0_0_var(--viz-selected)]' : 'hover:bg-background'}`}
              >
                <td className="px-3 py-2">
                  <span className="font-medium">{w.index}</span>
                  {badges(w).map((b) => (
                    <span key={String(b)} className="ml-1 rounded bg-background px-1.5 py-0.5 text-xs text-muted">
                      {b}
                    </span>
                  ))}
                  <span className="block text-xs text-muted">{fmtClockSec(w.start)}</span>
                </td>
                <td className="px-3 py-2">{fmtDuration(w.durationS)}</td>
                <td className="px-3 py-2">{fmtDistance(w.distanceM, units)}</td>
                <td className="px-3 py-2">{fmtSpeed(w.maxSpeedMs, units)}</td>
                <td className="px-3 py-2">{fmtSpeed(w.avgSpeedMs, units)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
