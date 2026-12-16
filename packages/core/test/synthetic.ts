import { offset } from '../src/geo';
import type { TrackPoint } from '../src/types';

export type Phase =
  | { kind: 'walk' | 'paddle' | 'sit'; seconds: number; speed: number; heading: number }
  | { kind: 'ride'; seconds: number; peak: number; heading: number };

function rng(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Build a 1 Hz track from movement phases, with correlated GPS noise (like real receivers). */
export function synthTrack(
  phases: Phase[],
  opts: { seed?: number; noiseM?: number; start?: number; origin?: { lat: number; lon: number } } = {},
): TrackPoint[] {
  const rand = rng(opts.seed ?? 1);
  const gauss = () => Math.sqrt(-2 * Math.log(rand() + 1e-12)) * Math.cos(2 * Math.PI * rand());
  const noise = opts.noiseM ?? 0.4;
  let pos = opts.origin ?? { lat: -33.89, lon: 151.27 };
  let t = opts.start ?? Date.UTC(2026, 0, 10, 6, 0, 0);
  let nN = 0;
  let nE = 0;
  const out: TrackPoint[] = [];
  const emit = () => {
    nN = 0.9 * nN + noise * gauss();
    nE = 0.9 * nE + noise * gauss();
    const p = offset(pos, nN, nE);
    out.push({ t, lat: p.lat, lon: p.lon });
  };
  emit();
  for (const ph of phases) {
    for (let s = 0; s < ph.seconds; s++) {
      const speed = ph.kind === 'ride' ? ph.peak * Math.sin((Math.PI * (s + 0.5)) / ph.seconds) ** 0.5 : ph.speed;
      const h = ((ph.heading + (ph.kind === 'sit' ? rand() * 360 : 0)) * Math.PI) / 180;
      pos = offset(pos, speed * Math.cos(h), speed * Math.sin(h));
      t += 1000;
      emit();
    }
  }
  return out;
}

const SHORE = 0; // shoreward = north
const SEA = 180;

/** A typical session: walk to the water, paddle out, then sit / ride / paddle back cycles. */
export function typicalSession(
  rides: number,
  { walk = true, ripPaddles = 0, seed = 1 }: { walk?: boolean; ripPaddles?: number; seed?: number } = {},
): Phase[] {
  const phases: Phase[] = [];
  if (walk) phases.push({ kind: 'walk', seconds: 120, speed: 1.4, heading: SEA });
  phases.push({ kind: 'paddle', seconds: 150, speed: 0.8, heading: SEA });
  for (let i = 0; i < rides; i++) {
    phases.push({ kind: 'sit', seconds: 90 + ((i * 37 + seed) % 60), speed: 0.1, heading: 0 });
    // 13-22 s rides peaking at 16-23 km/h, so they clear the 15 km/h, 10 s detection defaults
    // (measured duration is ~2 s shorter: the slow start and end fall below extendSpeedMs).
    const seconds = 13 + (i % 4) * 3;
    const peak = 4.5 + (i % 3);
    phases.push({ kind: 'ride', seconds, peak, heading: SHORE + ((i * 23) % 50) - 25 });
    // Paddle back roughly as far as the ride went (mean of sqrt(sin) ≈ 0.87), so the line-up stays put.
    phases.push({ kind: 'paddle', seconds: Math.round((0.87 * peak * seconds) / 0.9), speed: 0.9, heading: SEA });
    // Carried out fast by a rip: quicker than the 15 km/h wave threshold, so only the shoreward check rejects it.
    if (i < ripPaddles) phases.push({ kind: 'paddle', seconds: 14, speed: 4.6, heading: SEA });
  }
  phases.push({ kind: 'sit', seconds: 60, speed: 0.1, heading: 0 });
  phases.push({ kind: 'ride', seconds: 14, peak: 5, heading: SHORE });
  phases.push({ kind: 'paddle', seconds: 60, speed: 0.8, heading: SHORE });
  if (walk) phases.push({ kind: 'walk', seconds: 120, speed: 1.4, heading: SHORE });
  return phases;
}

export function toGpx(points: TrackPoint[]): string {
  const pts = points
    .map((p) => `<trkpt lat="${p.lat.toFixed(7)}" lon="${p.lon.toFixed(7)}"><time>${new Date(p.t).toISOString()}</time></trkpt>`)
    .join('\n');
  return `<?xml version="1.0"?><gpx version="1.1" creator="test"><trk><name>Test</name><type>surfing</type><trkseg>${pts}</trkseg></trk></gpx>`;
}

export function toTcx(points: TrackPoint[]): string {
  const pts = points
    .map(
      (p) =>
        `<Trackpoint><Time>${new Date(p.t).toISOString()}</Time><Position><LatitudeDegrees>${p.lat}</LatitudeDegrees><LongitudeDegrees>${p.lon}</LongitudeDegrees></Position><HeartRateBpm><Value>120</Value></HeartRateBpm></Trackpoint>`,
    )
    .join('\n');
  return `<?xml version="1.0"?><TrainingCenterDatabase xmlns="http://www.garmin.com/xmlschemas/TrainingCenterDatabase/v2"><Activities><Activity Sport="Other"><Id>x</Id><Lap><Track>${pts}</Track></Lap></Activity></Activities></TrainingCenterDatabase>`;
}
