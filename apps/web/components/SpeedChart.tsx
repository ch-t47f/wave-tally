'use client';

import type { SessionAnalysis } from '@wave-tally/core';
import { useMemo, useState } from 'react';
import { CartesianGrid, ComposedChart, Line, ReferenceArea, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { T } from '@/lib/colors';
import { fmtClock, fmtClockSec, speedUnit, toSpeed, type Units } from '@/lib/format';

interface Props {
  analysis: SessionAnalysis;
  units: Units;
  selected: number | null;
  onSelect: (index: number | null) => void;
}

const MAX_POINTS = 1500;
const axisTick = { fontSize: 12, fill: T.inkMuted, fontFamily: 'var(--font-mono)' };

/** Speed in ink; rides as glass bands; the selected/best ride in signal with a 2px ink outline. */
export default function SpeedChart({ analysis, units, selected, onSelect }: Props) {
  const [open, setOpen] = useState(false);
  const { samples, waves, summary } = analysis;
  const highlight = selected ?? summary.longestWaveByDistance ?? null;

  // Keep the peak of each bucket so short rides stay visible after downsampling.
  const data = useMemo(() => {
    const step = Math.max(1, Math.ceil(samples.length / MAX_POINTS));
    const out: Array<{ t: number; v: number }> = [];
    for (let i = 0; i < samples.length; i += step) {
      let best = samples[i]!;
      for (let k = i; k < Math.min(i + step, samples.length); k++) if (samples[k]!.speed > best.speed) best = samples[k]!;
      out.push({ t: best.t, v: toSpeed(best.speed, units) });
    }
    return out;
  }, [samples, units]);

  const waveAt = (t: number) => waves.find((w) => t >= w.start && t <= w.end);

  return (
    // Collapsed by default; the chart only mounts once opened (Recharts can't measure a hidden box).
    <details className="tile p-4" onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary className="focus-ring title cursor-pointer">Speed chart</summary>
      {open && (
        <figure className="mt-3">
          <figcaption className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
            <span className="display-s">Speed ({speedUnit(units)})</span>
            <span className="body-s flex items-center gap-4 text-ink-muted">
              <span className="flex items-center gap-1.5">
                <span className="inline-block h-3 w-3 rounded-s border-2 border-line bg-glass" /> Ride
              </span>
              <span className="flex items-center gap-1.5">
                <span className="inline-block h-3 w-3 rounded-s border-2 border-line bg-signal" /> {selected ? 'Selected ride' : 'Best ride'}
              </span>
            </span>
          </figcaption>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart
                data={data}
                margin={{ top: 4, right: 8, bottom: 0, left: 0 }}
                onClick={(state) => {
                  const idx = Number(state?.activeTooltipIndex);
                  const point = Number.isFinite(idx) ? data[idx] : undefined;
                  const w = point && waveAt(point.t);
                  onSelect(w ? (w.index === selected ? null : w.index) : null);
                }}
              >
                <CartesianGrid stroke={T.hairline} vertical={false} />
                <XAxis
                  dataKey="t"
                  type="number"
                  scale="time"
                  domain={['dataMin', 'dataMax']}
                  tickFormatter={fmtClock}
                  stroke={T.line}
                  tick={axisTick}
                  tickLine={false}
                  minTickGap={56}
                />
                <YAxis width={36} stroke={T.line} tick={axisTick} tickLine={false} axisLine={false} />
                {waves.map((w) => {
                  const hi = w.index === highlight;
                  return (
                    <ReferenceArea
                      key={w.index}
                      x1={w.start}
                      x2={w.end}
                      fill={hi ? T.signal : T.glass}
                      fillOpacity={1}
                      stroke={hi ? T.casing : 'none'}
                      strokeWidth={2}
                      ifOverflow="hidden"
                    />
                  );
                })}
                <Line dataKey="v" dot={false} stroke={T.ink} strokeWidth={1.5} isAnimationActive={false} />
                <Tooltip
                  cursor={{ stroke: T.ink, strokeWidth: 1 }}
                  content={({ active, payload }) => {
                    const p = payload?.[0]?.payload as { t: number; v: number } | undefined;
                    if (!active || !p) return null;
                    const w = waveAt(p.t);
                    return (
                      <div className="tile px-3 py-2">
                        <div className="mono text-ink-muted">{fmtClockSec(p.t)}</div>
                        <div className="body-s tabular font-semibold">
                          {p.v.toFixed(1)} {speedUnit(units)}
                        </div>
                        {w && <div className="body-s">Wave {w.index}</div>}
                      </div>
                    );
                  }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </figure>
      )}
    </details>
  );
}
