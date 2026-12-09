import { haversine } from './geo';
import type { Sample, TrackPoint } from './types';

const speedBetween = (a: TrackPoint, b: TrackPoint) => {
  const dt = (b.t - a.t) / 1000;
  return dt > 0 ? haversine(a, b) / dt : Infinity;
};

/** Sort, drop invalid/duplicate fixes and isolated GPS spikes. */
export function cleanPoints(points: TrackPoint[], spikeSpeedMs: number): { points: TrackPoint[]; spikes: number } {
  const valid = points
    .filter(
      (p) =>
        Number.isFinite(p.t) &&
        Number.isFinite(p.lat) &&
        Number.isFinite(p.lon) &&
        Math.abs(p.lat) <= 90 &&
        Math.abs(p.lon) <= 180 &&
        !(p.lat === 0 && p.lon === 0),
    )
    .sort((a, b) => a.t - b.t);

  const deduped: TrackPoint[] = [];
  for (const p of valid) {
    if (deduped.length && deduped[deduped.length - 1]!.t === p.t) continue;
    deduped.push(p);
  }

  // A fix is a spike if it is unreachably far from both the last kept fix and the next fix.
  const kept: TrackPoint[] = [];
  let spikes = 0;
  for (let i = 0; i < deduped.length; i++) {
    const p = deduped[i]!;
    const prev = kept[kept.length - 1];
    const next = deduped[i + 1];
    const badIn = prev ? speedBetween(prev, p) > spikeSpeedMs : false;
    const badOut = next ? speedBetween(p, next) > spikeSpeedMs : false;
    const isSpike = prev && next ? badIn && badOut : prev ? badIn : badOut && !!deduped[i + 2] && speedBetween(next!, deduped[i + 2]!) <= spikeSpeedMs;
    if (isSpike) spikes++;
    else kept.push(p);
  }
  return { points: kept, spikes };
}

/** Linearly interpolate the track onto a fixed time step (default 1 s). */
export function resample(points: TrackPoint[], stepMs = 1000): TrackPoint[] {
  if (points.length < 2) return points.slice();
  const out: TrackPoint[] = [];
  const t0 = points[0]!.t;
  const tEnd = points[points.length - 1]!.t;
  let j = 0;
  for (let t = t0; t <= tEnd; t += stepMs) {
    while (j < points.length - 2 && points[j + 1]!.t < t) j++;
    const a = points[j]!;
    const b = points[j + 1]!;
    const f = b.t === a.t ? 0 : Math.min(1, Math.max(0, (t - a.t) / (b.t - a.t)));
    out.push({ t, lat: a.lat + (b.lat - a.lat) * f, lon: a.lon + (b.lon - a.lon) * f });
  }
  return out;
}

export function medianFilter(values: number[], window: number): number[] {
  const half = Math.max(0, Math.floor(window / 2));
  if (half === 0) return values.slice();
  return values.map((_, i) => {
    const w = values.slice(Math.max(0, i - half), i + half + 1).sort((a, b) => a - b);
    return w[Math.floor(w.length / 2)]!;
  });
}

/** Attach cumulative distance and smoothed speed to an evenly sampled track. */
export function toSamples(points: TrackPoint[], smoothWindowS: number, stepMs = 1000): Sample[] {
  const n = points.length;
  const dist = new Array<number>(n).fill(0);
  for (let i = 1; i < n; i++) dist[i] = dist[i - 1]! + haversine(points[i - 1]!, points[i]!);
  const stepS = stepMs / 1000;
  // Centred difference: less sensitive to single-fix jitter than a forward difference.
  const raw = points.map((_, i) => {
    if (n < 2) return 0;
    const a = Math.max(0, i - 1);
    const b = Math.min(n - 1, i + 1);
    return (dist[b]! - dist[a]!) / ((b - a) * stepS);
  });
  const speed = medianFilter(raw, smoothWindowS);
  return points.map((p, i) => ({ t: p.t, lat: p.lat, lon: p.lon, speed: speed[i]!, dist: dist[i]! }));
}

export function medianIntervalS(points: TrackPoint[]): number {
  if (points.length < 2) return 0;
  const gaps = points.slice(1).map((p, i) => (p.t - points[i]!.t) / 1000).sort((a, b) => a - b);
  return gaps[Math.floor(gaps.length / 2)]!;
}

export function preprocess(
  points: TrackPoint[],
  opts: { spikeSpeedMs: number; smoothWindowS: number },
): { samples: Sample[]; warnings: string[] } {
  const warnings: string[] = [];
  const { points: clean, spikes } = cleanPoints(points, opts.spikeSpeedMs);
  if (clean.length < 2) throw new Error('Not enough valid GPS points to analyse.');

  const interval = medianIntervalS(clean);
  if (interval > 3) {
    warnings.push(
      `GPS points are recorded every ~${interval.toFixed(0)} s. Wave detection works best with 1-second recording; short rides may be missed.`,
    );
  }
  let maxGap = 0;
  for (let i = 1; i < clean.length; i++) maxGap = Math.max(maxGap, clean[i]!.t - clean[i - 1]!.t);
  if (maxGap > 60_000) {
    warnings.push(`The recording has a gap of ${Math.round(maxGap / 1000)} s with no GPS points.`);
  }
  if (spikes > 0) warnings.push(`Ignored ${spikes} GPS glitch point${spikes === 1 ? '' : 's'}.`);

  const samples = toSamples(resample(clean), opts.smoothWindowS);
  return { samples, warnings };
}
