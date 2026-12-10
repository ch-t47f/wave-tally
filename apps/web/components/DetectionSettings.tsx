'use client';

import type { DetectOptions } from '@wave-tally/core';
import { fromSpeed, speedUnit, toSpeed, type Units } from '@/lib/format';

interface Props {
  options: DetectOptions;
  units: Units;
  isCustom: boolean;
  onChange: (patch: Partial<DetectOptions>) => void;
  onReset: () => void;
}

function Slider(props: { label: string; hint: string; value: number; min: number; max: number; step: number; unit: string; onChange: (v: number) => void }) {
  return (
    <label className="block space-y-1">
      <span className="body-s flex justify-between">
        <span className="font-semibold">{props.label}</span>
        <span className="mono text-ink-muted">
          {props.value.toFixed(props.step < 1 ? 1 : 0)} {props.unit}
        </span>
      </span>
      <input
        type="range"
        min={props.min}
        max={props.max}
        step={props.step}
        value={props.value}
        onChange={(e) => props.onChange(Number(e.target.value))}
        className="focus-ring h-12 w-full accent-[var(--ink)] sm:h-8"
      />
      <span className="body-s block text-ink-muted">{props.hint}</span>
    </label>
  );
}

export default function DetectionSettings({ options: o, units, isCustom, onChange, onReset }: Props) {
  const su = speedUnit(units);
  const metric = units === 'metric';
  const sp = (ms: number) => Math.round(toSpeed(ms, units) * 10) / 10;
  return (
    <details className="tile p-4" open={isCustom}>
      <summary className="focus-ring title cursor-pointer">
        Detection settings {isCustom && <span className="body-s text-ink-muted">(customised for this session)</span>}
      </summary>
      <p className="body-s mt-2 text-ink-muted">
        Waves are found by looking for bursts of speed heading toward the beach. If the count looks off, adjust these
        and the results update straight away.
      </p>
      <div className="mt-4 grid gap-5 sm:grid-cols-2">
        <Slider label="Minimum ride speed" hint="A ride must reach this speed. Lower it for small or slow waves." value={sp(o.minSpeedMs)} min={sp(1.5)} max={sp(5)} step={0.1} unit={su} onChange={(v) => onChange({ minSpeedMs: fromSpeed(v, units), extendSpeedMs: Math.min(o.extendSpeedMs, fromSpeed(v, units)) })} />
        <Slider label="Ride edge speed" hint="Where a ride starts and stops, while catching and kicking out." value={sp(o.extendSpeedMs)} min={sp(0.8)} max={sp(o.minSpeedMs)} step={0.1} unit={su} onChange={(v) => onChange({ extendSpeedMs: fromSpeed(v, units) })} />
        <Slider label="Minimum ride time" hint="Shorter bursts are ignored." value={o.minDurationS} min={1} max={15} step={1} unit="s" onChange={(v) => onChange({ minDurationS: v })} />
        <Slider label="Minimum ride distance" hint="Shorter rides are ignored." value={metric ? o.minDistanceM : Math.round(o.minDistanceM * 3.28084)} min={metric ? 5 : 15} max={metric ? 60 : 200} step={1} unit={metric ? 'm' : 'ft'} onChange={(v) => onChange({ minDistanceM: metric ? v : v / 3.28084 })} />
        <Slider label="Join rides closer than" hint="Speed dips shorter than this are treated as one ride." value={o.mergeGapS} min={0} max={8} step={1} unit="s" onChange={(v) => onChange({ mergeGapS: v })} />
        <div className="body-s space-y-3">
          <label className="flex items-start gap-2">
            <input type="checkbox" checked={o.shorewardCheck} onChange={(e) => onChange({ shorewardCheck: e.target.checked })} className="mt-0.5 h-5 w-5 accent-[var(--ink)]" />
            <span>
              <span className="font-semibold">Only count rides toward the beach</span>
              <span className="block text-ink-muted">Ignores fast paddle-outs and drifting in a rip.</span>
            </span>
          </label>
          <label className="flex items-start gap-2">
            <input type="checkbox" checked={o.trimLand} onChange={(e) => onChange({ trimLand: e.target.checked })} className="mt-0.5 h-5 w-5 accent-[var(--ink)]" />
            <span>
              <span className="font-semibold">Leave out time on the beach</span>
              <span className="block text-ink-muted">Excludes walking before and after from time in the water.</span>
            </span>
          </label>
        </div>
      </div>
      {isCustom && (
        <button onClick={onReset} className="btn btn-secondary mt-4">
          Reset to defaults
        </button>
      )}
    </details>
  );
}
