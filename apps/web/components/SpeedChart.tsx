'use client';

import type { SessionAnalysis } from '@wave-tally/core';
import { useMemo } from 'react';
import { CartesianGrid, ComposedChart, Line, ReferenceArea, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useVizColors } from '@/lib/colors';
import { fmtClock, fmtClockSec, speedUnit, toSpeed, type Units } from '@/lib/format';

interface Props {
  analysis: SessionAnalysis;
  units: Units;
  selected: number | null;
  onSelect: (index: number | null) => void;
}

const MAX_POINTS = 1500;

export default function SpeedChart({ analysis, units, selected, onSelect }: Props) {
  const c = useVizColors();
  const { samples, waves } = analysis;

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
    <figure className="rounded-xl border border-border bg-card p-4">
      <figcaption className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
        <span className="font-medium">Speed over the session ({speedUnit(units)})</span>
        <span className="flex items-center gap-1.5 text-xs text-muted">
          <span className="inline-block h-3 w-3 rounded-sm" style={{ background: c.wave, opacity: 0.35 }} /> Wave ridden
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
            <CartesianGrid stroke={c.grid} vertical={false} />
            <XAxis
              dataKey="t"
              type="number"
              scale="time"
              domain={['dataMin', 'dataMax']}
              tickFormatter={fmtClock}
              stroke={c.axis}
              tick={{ fontSize: 12, fill: c.axis }}
              tickLine={false}
              minTickGap={48}
            />
            <YAxis width={36} stroke={c.axis} tick={{ fontSize: 12, fill: c.axis }} tickLine={false} axisLine={false} />
            {waves.map((w) => (
              <ReferenceArea
                key={w.index}
                x1={w.start}
                x2={w.end}
                fill={w.index === selected ? c.selected : c.wave}
                fillOpacity={w.index === selected ? 0.45 : 0.25}
                stroke={w.index === selected ? c.selected : 'none'}
                strokeWidth={2}
                ifOverflow="hidden"
              />
            ))}
            <Line dataKey="v" dot={false} stroke={c.track} strokeWidth={1.5} isAnimationActive={false} />
            <Tooltip
              cursor={{ stroke: c.axis, strokeWidth: 1 }}
              content={({ active, payload }) => {
                const p = payload?.[0]?.payload as { t: number; v: number } | undefined;
                if (!active || !p) return null;
                const w = waveAt(p.t);
                return (
                  <div className="tabular rounded-lg border border-border bg-card px-3 py-2 text-xs shadow-sm">
                    <div className="text-muted">{fmtClockSec(p.t)}</div>
                    <div className="font-medium">
                      {p.v.toFixed(1)} {speedUnit(units)}
                    </div>
                    {w && <div>Wave {w.index}</div>}
                  </div>
                );
              }}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </figure>
  );
}
