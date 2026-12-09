import { angleDiff, bearing, circularMean, haversine } from './geo';
import type { DetectOptions, Sample, Wave } from './types';

export interface DetectResult {
  waves: Wave[];
  shoreBearing?: number;
}

/** Minimum number of rides needed before the shoreward direction is trusted. */
const MIN_RIDES_FOR_SHORE = 3;

export function buildWave(samples: Sample[], s: number, e: number, index: number): Wave {
  const a = samples[s]!;
  const b = samples[e]!;
  let max = 0;
  for (let i = s; i <= e; i++) max = Math.max(max, samples[i]!.speed);
  const durationS = (b.t - a.t) / 1000;
  const distanceM = b.dist - a.dist;
  return {
    index,
    startIdx: s,
    endIdx: e,
    start: a.t,
    end: b.t,
    durationS,
    distanceM,
    maxSpeedMs: max,
    avgSpeedMs: durationS > 0 ? distanceM / durationS : 0,
    bearing: bearing(a, b),
  };
}

/** Index ranges where the board is moving at riding speed, with hysteresis and gap merging. */
export function findFastSegments(samples: Sample[], opts: DetectOptions): Array<[number, number]> {
  const segs: Array<[number, number]> = [];
  const n = samples.length;
  let i = 0;
  while (i < n) {
    if (samples[i]!.speed < opts.minSpeedMs) {
      i++;
      continue;
    }
    let s = i;
    let e = i;
    while (e + 1 < n && samples[e + 1]!.speed >= opts.minSpeedMs) e++;
    while (s > 0 && samples[s - 1]!.speed >= opts.extendSpeedMs) s--;
    while (e + 1 < n && samples[e + 1]!.speed >= opts.extendSpeedMs) e++;
    segs.push([s, e]);
    i = e + 1;
  }

  const merged: Array<[number, number]> = [];
  for (const seg of segs) {
    const last = merged[merged.length - 1];
    if (last && (samples[seg[0]]!.t - samples[last[1]]!.t) / 1000 <= opts.mergeGapS) {
      last[1] = Math.max(last[1], seg[1]);
    } else {
      merged.push([seg[0], seg[1]]);
    }
  }
  return merged;
}

export function detectWaves(samples: Sample[], opts: DetectOptions): DetectResult {
  let candidates = findFastSegments(samples, opts)
    .map(([s, e]) => buildWave(samples, s, e, 0))
    .filter((w) => w.durationS >= opts.minDurationS && w.distanceM >= opts.minDistanceM);

  // Rides run toward the beach; fast paddle-outs and rip drifts run away from it.
  // Estimate "shoreward" as the mean ride heading, weighted toward long, fast rides.
  let shoreBearing: number | undefined;
  if (candidates.length >= MIN_RIDES_FOR_SHORE) {
    const weights = candidates.map(
      (w) => haversine(samples[w.startIdx]!, samples[w.endIdx]!) * w.maxSpeedMs,
    );
    shoreBearing = circularMean(
      candidates.map((w) => w.bearing),
      weights,
    );
    if (opts.shorewardCheck && shoreBearing !== undefined) {
      const sb = shoreBearing;
      candidates = candidates.filter((w) => angleDiff(w.bearing, sb) <= opts.shorewardMaxDeg);
    }
  }

  return {
    waves: candidates.map((w, i) => ({ ...w, index: i + 1 })),
    shoreBearing,
  };
}
