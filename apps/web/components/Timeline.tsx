'use client';

import type { SessionAnalysis } from '@wave-tally/core';
import { useState } from 'react';
import { fmtClock, fmtClockSec, fmtDuration, speedUnit, type Units } from '@/lib/format';
import SpeedChart, { PLOT_INSET } from './SpeedChart';

interface Props {
  analysis: SessionAnalysis;
  units: Units;
  selected: number | null;
  onSelect: (index: number | null) => void;
}

/**
 * The session over time: a strip (land on paper, time in the water on glass, rides as ink strokes) with the
 * speed chart beneath it on the same time axis. The selected or best ride is signal in both.
 */
export default function Timeline({ analysis, units, selected, onSelect }: Props) {
  const [open, setOpen] = useState(false);
  const { summary: s, waves } = analysis;
  const highlight = selected ?? s.longestWaveByDistance ?? null;
  const span = Math.max(1, s.end - s.start);
  const pct = (t: number) => ((t - s.start) / span) * 100;

  return (
    // Collapsed by default; the chart only mounts once opened (Recharts can't measure a hidden box).
    <details className="tile p-4" onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary className="focus-ring title cursor-pointer">Timeline</summary>
      <figure className="mt-3">
        <figcaption className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
          <span className="sr-only">Session timeline</span>
          <span className="body-s flex flex-wrap gap-4 text-ink-muted">
            <span className="flex items-center gap-1.5">
              <span className="inline-block h-3 w-3 rounded-s border-2 border-line bg-paper" /> On land
            </span>
            <span className="flex items-center gap-1.5">
              <span className="inline-block h-3 w-3 rounded-s border-2 border-line bg-glass" /> In the water
            </span>
            <span className="flex items-center gap-1.5">
              <span className="inline-block h-3 w-1.5 rounded-s bg-ink" />
              <span className="inline-block h-3 w-3 rounded-s border-2 border-line bg-glass-strong" /> Ride
            </span>
            <span className="flex items-center gap-1.5">
              <span className="inline-block h-3 w-3 rounded-s border-2 border-on-signal bg-signal" /> {selected ? 'Selected ride' : 'Best ride'}
            </span>
          </span>
        </figcaption>
        <div
          className="relative h-12 overflow-hidden rounded-m border-2 border-line bg-paper"
          style={{ marginLeft: PLOT_INSET.left, marginRight: PLOT_INSET.right }}
        >
          <div
            className="absolute inset-y-0 bg-glass"
            style={{ left: `${pct(s.waterStart)}%`, width: `${pct(s.waterEnd) - pct(s.waterStart)}%` }}
            title={`In the water ${fmtClock(s.waterStart)}–${fmtClock(s.waterEnd)} (${fmtDuration(s.inWaterS)})`}
          />
          {waves.map((w) => {
            const hi = w.index === highlight;
            return (
              <button
                key={w.index}
                onClick={() => onSelect(w.index === selected ? null : w.index)}
                aria-label={`Wave ${w.index} at ${fmtClockSec(w.start)}, ${fmtDuration(w.durationS)}`}
                title={`Wave ${w.index} · ${fmtClockSec(w.start)} · ${fmtDuration(w.durationS)}`}
                className="focus-ring absolute rounded-s"
                style={{
                  left: `${pct(w.start)}%`,
                  width: `max(${hi ? 6 : 4}px, ${pct(w.end) - pct(w.start)}%)`,
                  top: hi ? 3 : 8,
                  bottom: hi ? 3 : 8,
                  background: hi ? 'var(--signal)' : 'var(--ink)',
                  boxShadow: hi ? '0 0 0 2px var(--on-signal)' : undefined,
                  zIndex: hi ? 1 : undefined,
                }}
              />
            );
          })}
        </div>
        {open && (
          <>
            <p className="body-s mt-4 mb-1 text-ink-muted">Speed ({speedUnit(units)})</p>
            <SpeedChart analysis={analysis} units={units} selected={selected} onSelect={onSelect} />
          </>
        )}
      </figure>
    </details>
  );
}
