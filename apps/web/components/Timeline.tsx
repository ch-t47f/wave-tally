'use client';

import type { SessionAnalysis } from '@wave-tally/core';
import { useVizColors } from '@/lib/colors';
import { fmtClock, fmtClockSec, fmtDuration } from '@/lib/format';

interface Props {
  analysis: SessionAnalysis;
  selected: number | null;
  onSelect: (index: number | null) => void;
}

export default function Timeline({ analysis, selected, onSelect }: Props) {
  const c = useVizColors();
  const { summary: s, waves } = analysis;
  const span = Math.max(1, s.end - s.start);
  const pct = (t: number) => ((t - s.start) / span) * 100;

  return (
    <figure className="rounded-xl border border-border bg-card p-4">
      <figcaption className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <span className="font-medium">Session timeline</span>
        <span className="flex gap-3 text-xs text-muted">
          <span className="flex items-center gap-1.5">
            <span className="inline-block h-3 w-3 rounded-sm border border-border" style={{ background: c.surface }} /> On land
          </span>
          <span className="flex items-center gap-1.5">
            <span className="inline-block h-3 w-3 rounded-sm" style={{ background: c.water }} /> In the water
          </span>
          <span className="flex items-center gap-1.5">
            <span className="inline-block h-3 w-3 rounded-sm" style={{ background: c.wave }} /> Wave
          </span>
        </span>
      </figcaption>
      <div className="relative h-10 overflow-hidden rounded-md border border-border" style={{ background: c.surface }}>
        <div
          className="absolute inset-y-0"
          style={{ left: `${pct(s.waterStart)}%`, width: `${pct(s.waterEnd) - pct(s.waterStart)}%`, background: c.water }}
          title={`In the water ${fmtClock(s.waterStart)}–${fmtClock(s.waterEnd)} (${fmtDuration(s.inWaterS)})`}
        />
        {waves.map((w) => {
          const isSel = w.index === selected;
          return (
            <button
              key={w.index}
              onClick={() => onSelect(isSel ? null : w.index)}
              aria-label={`Wave ${w.index} at ${fmtClockSec(w.start)}, ${fmtDuration(w.durationS)}`}
              title={`Wave ${w.index} · ${fmtClockSec(w.start)} · ${fmtDuration(w.durationS)}`}
              className="absolute rounded-sm"
              style={{
                left: `${pct(w.start)}%`,
                width: `max(3px, ${pct(w.end) - pct(w.start)}%)`,
                top: isSel ? 2 : 8,
                bottom: isSel ? 2 : 8,
                background: isSel ? c.selected : c.wave,
                boxShadow: `0 0 0 1px ${c.surface}`,
              }}
            />
          );
        })}
      </div>
      <div className="tabular mt-1 flex justify-between text-xs text-muted">
        <span>{fmtClock(s.start)}</span>
        <span>{fmtClock(s.end)}</span>
      </div>
    </figure>
  );
}
