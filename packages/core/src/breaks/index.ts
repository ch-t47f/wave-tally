import { haversine, type LatLon } from '../geo';
import type { Sample, SessionSummary, Wave } from '../types';
import { CALIFORNIA_BREAKS } from './california';
import { EXTRA_BREAKS } from './extra';
import type { BreakMatch, BreakRow } from './types';

export type { BreakMatch, BreakRow } from './types';
export { CALIFORNIA_BREAKS } from './california';
export { EXTRA_BREAKS } from './extra';
export { CALIFORNIA_CAMS } from './california-cams';

/** Every break we know about. */
export const BREAKS: readonly BreakRow[] = [...CALIFORNIA_BREAKS, ...EXTRA_BREAKS];

/**
 * A session counts as surfed at a break only if its takeoff zone is this close to the break's
 * listed position. Listed positions often mark the beach rather than the peak, so allow some room;
 * neighbouring breaks are often closer than this, and the nearest one wins.
 */
export const MAX_BREAK_DISTANCE_M = 1000;

/**
 * Further out than MAX_BREAK_DISTANCE_M but within this, the session is "near" the break. Long
 * beach-break stretches often list spots only every 2-3 km.
 */
export const MAX_NEAR_DISTANCE_M = 3000;

function median(xs: number[]): number {
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
}

/**
 * Where the surfer sat: the median position of the wave starts (the takeoff zone). With no waves,
 * the median of the time in the water. Medians ignore the walk to and from the car.
 */
export function takeoffZone(
  samples: Sample[],
  waves: Wave[],
  summary: Pick<SessionSummary, 'waterStart' | 'waterEnd'>,
): LatLon | undefined {
  let pts: Sample[] = waves.map((w) => samples[w.startIdx]!).filter(Boolean);
  if (pts.length === 0) pts = samples.filter((s) => s.t >= summary.waterStart && s.t <= summary.waterEnd);
  if (pts.length === 0) pts = samples;
  if (pts.length === 0) return undefined;
  return { lat: median(pts.map((p) => p.lat)), lon: median(pts.map((p) => p.lon)) };
}

/**
 * The nearest known break to a position. Within `atDistanceM` the session was at the break;
 * within `nearDistanceM` it was near it (`near: true`); beyond that, undefined.
 */
export function nearestBreak(
  at: LatLon,
  breaks: readonly BreakRow[] = BREAKS,
  { atDistanceM = MAX_BREAK_DISTANCE_M, nearDistanceM = MAX_NEAR_DISTANCE_M } = {},
): BreakMatch | undefined {
  let best: BreakRow | undefined;
  let bestD = Infinity;
  for (const b of breaks) {
    // Skip anything more than ~0.1° (about 11 km) away before doing the trig.
    if (Math.abs(b[3] - at.lat) > 0.1 || Math.abs(b[4] - at.lon) > 0.15) continue;
    const d = haversine(at, { lat: b[3], lon: b[4] });
    if (d < bestD) {
      best = b;
      bestD = d;
    }
  }
  if (!best || bestD > Math.max(atDistanceM, nearDistanceM)) return undefined;
  const [name, region, town, lat, lon, surflineId] = best;
  return {
    name,
    region,
    ...(town ? { town } : {}),
    lat,
    lon,
    ...(surflineId ? { surflineId } : {}),
    distanceM: bestD,
    near: bestD > atDistanceM,
  };
}

/** What to call a session at (or near) a break: "The Hook", or "Near Anderson Street". */
export function breakLabel(spot: Pick<BreakMatch, 'name' | 'near'>): string {
  return spot.near ? `Near ${spot.name}` : spot.name;
}

/** The break a session was surfed at, from its takeoff zone. */
export function findBreak(analysis: {
  samples: Sample[];
  waves: Wave[];
  summary: Pick<SessionSummary, 'waterStart' | 'waterEnd'>;
}): BreakMatch | undefined {
  const at = takeoffZone(analysis.samples, analysis.waves, analysis.summary);
  return at && nearestBreak(at);
}
