'use client';

import type { SessionAnalysis } from '@wave-tally/core';
import { fmtClock, fmtClockSec, fmtDuration } from '@/lib/format';

interface Props {
  analysis: SessionAnalysis;
  selected: number | null;
  onSelect: (index: number | null) => void;
}

/** Land on paper, time in the water on glass, rides as ink strokes, the highlight in signal. */
export default function Timeline({ analysis, selected, onSelect }: Props) {
  const { summary: s, waves } = analysis;
  const highlight = selected ?? s.longestWaveByDistance ?? null;
  const span = Math.max(1, s.end - s.start);
  const pct = (t: number) => ((t - s.start) / span) * 100;

  return (
    <details className="tile p-4">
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
              <span className="inline-block h-3 w-1.5 rounded-s bg-ink" /> Ride
            </span>
          </span>
        </figcaption>
        <div className="relative h-12 overflow-hidden rounded-m border-2 border-line bg-paper">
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
        <div className="mono mt-1 flex justify-between text-ink-muted">
          <span>{fmtClock(s.start)}</span>
          <span>{fmtClock(s.end)}</span>
        </div>
      </figure>
    </details>
  );
}
