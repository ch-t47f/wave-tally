import type { SessionAnalysis } from '@wave-tally/core';
import { fmtDistance, fmtDuration, fmtSpeed, type Units } from '@/lib/format';

export default function SummaryCards({ analysis, units }: { analysis: SessionAnalysis; units: Units }) {
  const { summary: s, waves } = analysis;
  const wave = (i?: number) => (i ? waves[i - 1] : undefined);
  const longest = wave(s.longestWaveByDistance);
  const fastest = wave(s.fastestWave);

  const stats: Array<{ label: string; value: string; note?: string }> = [
    { label: 'Time in water', value: fmtDuration(s.inWaterS) },
    { label: 'Waves per hour', value: s.wavesPerHour.toFixed(1) },
    { label: 'Longest ride', value: longest ? fmtDistance(longest.distanceM, units) : '–', note: longest && `Wave ${longest.index} · ${fmtDuration(longest.durationS)}` },
    { label: 'Top speed', value: fastest ? fmtSpeed(fastest.maxSpeedMs, units) : '–', note: fastest && `Wave ${fastest.index}` },
    { label: 'Distance on waves', value: fmtDistance(s.totalWaveDistanceM, units), note: `${fmtDuration(s.totalWaveTimeS)} riding` },
    { label: 'Paddle distance', value: fmtDistance(s.paddleDistanceM, units) },
  ];

  return (
    <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      <div className="col-span-2 row-span-2 flex flex-col justify-center rounded-xl border border-border bg-card p-5 sm:col-span-1">
        <span className="text-sm text-muted">Waves caught</span>
        <span className="tabular text-6xl font-semibold tracking-tight">{s.waveCount}</span>
        {s.waveCount > 0 && (
          <span className="tabular mt-1 text-sm text-muted">
            Average ride {fmtDuration(s.avgWaveDurationS)} · {fmtDistance(s.avgWaveDistanceM, units)}
          </span>
        )}
      </div>
      {stats.map((st) => (
        <div key={st.label} className="rounded-xl border border-border bg-card p-4">
          <div className="text-sm text-muted">{st.label}</div>
          <div className="tabular text-xl font-semibold">{st.value}</div>
          {st.note && <div className="text-xs text-muted">{st.note}</div>}
        </div>
      ))}
    </section>
  );
}
