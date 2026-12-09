import { haversine } from './geo';
import type { DetectOptions, Sample, SessionSummary, Wave } from './types';

/**
 * Paddling is measured as displacement over fixed chunks, so 1 Hz GPS jitter while sitting
 * in the line-up cancels out instead of adding up. Chunks slower than PADDLE_MIN_MS are drift.
 */
const PADDLE_CHUNK_S = 5;
const PADDLE_MIN_MS = 0.4;
/** A sample must be this many metres beyond the furthest wave end to count as on land. */
const LAND_MARGIN_M = 15;
/** Consecutive seconds in the water needed to mark entry/exit. */
const ENTRY_CONFIRM_S = 10;

/**
 * Find when the surfer was in the water. Uses geometry: the beach lies shoreward of
 * where every ride ended, so leading/trailing samples further shoreward than that
 * (plus a margin) are treated as walking on land.
 */
export function findWaterWindow(
  samples: Sample[],
  waves: Wave[],
  shoreBearing: number | undefined,
  opts: DetectOptions,
): [number, number] {
  const last = samples.length - 1;
  if (!opts.trimLand || shoreBearing === undefined || waves.length === 0) return [0, last];

  const o = samples[0]!;
  const mLat = 111_320;
  const mLon = 111_320 * Math.cos((o.lat * Math.PI) / 180);
  const b = (shoreBearing * Math.PI) / 180;
  const proj = samples.map((p) => (p.lat - o.lat) * mLat * Math.cos(b) + (p.lon - o.lon) * mLon * Math.sin(b));
  const shoreLimit = Math.max(...waves.map((w) => proj[w.endIdx]!)) + LAND_MARGIN_M;
  const inWater = (i: number) => proj[i]! <= shoreLimit;

  const firstWave = waves[0]!.startIdx;
  const lastWave = waves[waves.length - 1]!.endIdx;
  let start = 0;
  for (let i = 0; i <= firstWave; i++) {
    let ok = true;
    for (let k = i; k < Math.min(i + ENTRY_CONFIRM_S, firstWave + 1); k++) if (!inWater(k)) ok = false;
    if (ok) {
      start = i;
      break;
    }
  }
  let end = last;
  for (let i = last; i >= lastWave; i--) {
    let ok = true;
    for (let k = i; k > Math.max(i - ENTRY_CONFIRM_S, lastWave - 1); k--) if (!inWater(k)) ok = false;
    if (ok) {
      end = i;
      break;
    }
  }
  return [Math.min(start, firstWave), Math.max(end, lastWave)];
}

export function summarize(samples: Sample[], waves: Wave[], window: [number, number]): SessionSummary {
  const first = samples[0]!;
  const lastS = samples[samples.length - 1]!;
  const [ws, we] = window;
  const waterStart = samples[ws]!.t;
  const waterEnd = samples[we]!.t;
  const inWaterS = (waterEnd - waterStart) / 1000;

  const onWave = new Uint8Array(samples.length);
  for (const w of waves) for (let i = w.startIdx; i <= w.endIdx; i++) onWave[i] = 1;
  let paddle = 0;
  for (let i = ws; i + PADDLE_CHUNK_S <= we; i += PADDLE_CHUNK_S) {
    let riding = false;
    for (let k = i; k <= i + PADDLE_CHUNK_S; k++) if (onWave[k]) riding = true;
    if (riding) continue;
    const a = samples[i]!;
    const b = samples[i + PADDLE_CHUNK_S]!;
    const d = haversine(a, b);
    if (d / ((b.t - a.t) / 1000) >= PADDLE_MIN_MS) paddle += d;
  }

  const pick = (key: (w: Wave) => number) =>
    waves.length ? waves.reduce((best, w) => (key(w) > key(best) ? w : best)).index : undefined;
  const totalWaveDistanceM = waves.reduce((s, w) => s + w.distanceM, 0);
  const totalWaveTimeS = waves.reduce((s, w) => s + w.durationS, 0);

  return {
    start: first.t,
    end: lastS.t,
    totalDurationS: (lastS.t - first.t) / 1000,
    inWaterS,
    waterStart,
    waterEnd,
    waveCount: waves.length,
    wavesPerHour: inWaterS > 0 ? waves.length / (inWaterS / 3600) : 0,
    totalWaveDistanceM,
    totalWaveTimeS,
    paddleDistanceM: paddle,
    totalDistanceM: lastS.dist,
    longestWaveByDistance: pick((w) => w.distanceM),
    longestWaveByTime: pick((w) => w.durationS),
    fastestWave: pick((w) => w.maxSpeedMs),
    maxSpeedMs: waves.reduce((m, w) => Math.max(m, w.maxSpeedMs), 0),
    avgWaveDurationS: waves.length ? totalWaveTimeS / waves.length : 0,
    avgWaveDistanceM: waves.length ? totalWaveDistanceM / waves.length : 0,
  };
}
