import type { SessionAnalysis } from '@wave-tally/core';
import { distanceParts, hoursParts, secondsParts, speedParts, type Units } from '@/lib/format';

interface Stat {
  label: string;
  value: [string, string];
  note?: string;
}

/** StatTile grid: caps label over a big Londrina number, unit at ~55% on the same baseline. */
export default function SummaryCards({ analysis, units }: { analysis: SessionAnalysis; units: Units }) {
  const { summary: s, waves } = analysis;
  const wave = (i?: number) => (i ? waves[i - 1] : undefined);
  const longest = wave(s.longestWaveByDistance);
  const fastest = wave(s.fastestWave);
  const none: [string, string] = ['–', ''];

  const stats: Stat[] = [
    { label: 'Longest ride', value: longest ? distanceParts(longest.distanceM, units) : none, note: longest && `Wave ${longest.index}` },
    { label: 'Top speed', value: fastest ? speedParts(fastest.maxSpeedMs, units) : none, note: fastest && `Wave ${fastest.index}` },
    { label: 'In the water', value: hoursParts(s.inWaterS) },
    { label: 'Waves per hour', value: [s.wavesPerHour.toFixed(1), ''] },
    { label: 'Average ride', value: s.waveCount ? secondsParts(s.avgWaveDurationS) : none, note: s.waveCount ? `${distanceParts(s.avgWaveDistanceM, units).join(' ')} on average` : undefined },
    { label: 'Riding time', value: secondsParts(s.totalWaveTimeS) },
    { label: 'Distance on waves', value: distanceParts(s.totalWaveDistanceM, units) },
    { label: 'Paddling', value: distanceParts(s.paddleDistanceM, units) },
  ];

  return (
    <section aria-label="Session stats" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {stats.map((st) => (
        <div key={st.label} className="tile p-3">
          <div className="label uppercase text-ink-muted">{st.label}</div>
          <div className="display-m tabular mt-1 leading-none">
            {st.value[0]}
            {st.value[1] && <span className="ml-0.5 text-[0.55em]">{st.value[1]}</span>}
          </div>
          {st.note && <div className="body-s mt-1 text-ink-muted">{st.note}</div>}
        </div>
      ))}
    </section>
  );
}
