import { describe, expect, it } from 'vitest';
import {
  analyzeTrack,
  breakLabel,
  BREAKS,
  CALIFORNIA_BREAKS,
  haversine,
  MAX_BREAK_DISTANCE_M,
  MAX_NEAR_DISTANCE_M,
  nearestBreak,
  offset,
  takeoffZone,
  type BreakRow,
} from '../src';
import { synthTrack, typicalSession } from './synthetic';

const byName = (name: string): BreakRow => {
  const b = BREAKS.find((x) => x[0] === name);
  if (!b) throw new Error(`No break called ${name}`);
  return b;
};
const at = (b: BreakRow) => ({ lat: b[3], lon: b[4] });

describe('break data', () => {
  it('has every California spot from the list, inside California', () => {
    expect(CALIFORNIA_BREAKS.length).toBe(280);
    for (const [name, region, , lat, lon] of CALIFORNIA_BREAKS) {
      expect(name.trim()).toBe(name);
      expect(name).not.toBe('');
      expect(region).not.toBe('');
      expect(lat).toBeGreaterThan(32.4);
      expect(lat).toBeLessThan(42.1);
      expect(lon).toBeGreaterThan(-124.5);
      expect(lon).toBeLessThan(-117);
    }
  });

  it('keeps names that contain commas whole', () => {
    expect(byName('Cayucos Pier, Southside')[2]).toBe('Cayucos');
  });
});

describe('nearestBreak', () => {
  it('matches a break at its listed position', () => {
    const m = nearestBreak(at(byName('The Hook')));
    expect(m).toMatchObject({ name: 'The Hook', region: 'Santa Cruz', town: 'Santa Cruz', near: false });
    expect(breakLabel(m!)).toBe('The Hook');
    expect(m!.distanceM).toBeLessThan(1);
  });

  it('picks the nearer of two neighbouring breaks', () => {
    const reef = at(byName('Cardiff Reef'));
    const georges = at(byName("George's"));
    const gap = haversine(reef, georges);
    expect(gap).toBeLessThan(400);
    // A third of the way from Cardiff Reef to George's.
    const p = { lat: reef.lat + (georges.lat - reef.lat) / 3, lon: reef.lon + (georges.lon - reef.lon) / 3 };
    expect(nearestBreak(p)?.name).toBe('Cardiff Reef');
    const q = { lat: reef.lat + ((georges.lat - reef.lat) * 2) / 3, lon: reef.lon + ((georges.lon - reef.lon) * 2) / 3 };
    expect(nearestBreak(q)?.name).toBe("George's");
  });

  it('finds nothing far from any break', () => {
    // 5 km out to sea off San Elijo, and somewhere in Sydney.
    expect(nearestBreak(offset(at(byName('San Elijo State Beach')), 0, -5000))).toBeUndefined();
    expect(nearestBreak({ lat: -33.89, lon: 151.27 })).toBeUndefined();
  });

  it('is at a break within the first limit, near it within the second, and nowhere beyond', () => {
    const only = [byName('The Hook')];
    const hook = at(only[0]!);
    const south = (m: number) => nearestBreak(offset(hook, -m, 0), only);
    expect(south(MAX_BREAK_DISTANCE_M - 50)).toMatchObject({ name: 'The Hook', near: false });
    const near = south(MAX_BREAK_DISTANCE_M + 50);
    expect(near).toMatchObject({ name: 'The Hook', near: true });
    expect(breakLabel(near!)).toBe('Near The Hook');
    expect(south(MAX_NEAR_DISTANCE_M - 50)?.near).toBe(true);
    expect(south(MAX_NEAR_DISTANCE_M + 50)).toBeUndefined();
  });

  it('places a session on a long beach between listed spots as near the closest one', () => {
    // Bolsa Chica / Sunset Beach: a real session 1.85 km from Anderson Street.
    const m = nearestBreak({ lat: 33.711197, lon: -118.066853 });
    expect(m).toMatchObject({ name: 'Anderson Street', near: true });
    expect(breakLabel(m!)).toBe('Near Anderson Street');
  });

  it('knows the extra hand-entered breaks', () => {
    expect(nearestBreak({ lat: 21.2776, lon: -157.8408 })).toMatchObject({ name: 'Kaisers', town: 'Honolulu' });
  });
});

describe('break detection on sessions', () => {
  // Synthetic sessions start on the beach and head south (out to sea) about 290 m to the line-up.
  const startNorthOf = (b: BreakRow, m: number) => offset(at(b), m, 0);

  it('names a session after the break where the rides start', () => {
    const pipes = byName('Pipes');
    const a = analyzeTrack(synthTrack(typicalSession(8), { origin: startNorthOf(pipes, 290) }));
    const zone = takeoffZone(a.samples, a.waves, a.summary)!;
    expect(haversine(zone, at(pipes))).toBeLessThan(150);
    expect(a.spot).toMatchObject({ name: 'Pipes', region: 'North San Diego', near: false });
  });

  it('uses the time in the water when there are no waves', () => {
    const pipes = byName('Pipes');
    const a = analyzeTrack(
      synthTrack(
        [
          { kind: 'walk', seconds: 120, speed: 1.4, heading: 180 },
          { kind: 'paddle', seconds: 150, speed: 0.8, heading: 180 },
          { kind: 'sit', seconds: 1200, speed: 0.1, heading: 0 },
          { kind: 'paddle', seconds: 150, speed: 0.8, heading: 0 },
          { kind: 'walk', seconds: 120, speed: 1.4, heading: 0 },
        ],
        { origin: startNorthOf(pipes, 290) },
      ),
    );
    expect(a.summary.waveCount).toBe(0);
    expect(a.spot?.name).toBe('Pipes');
  });

  it('leaves the spot out when the session is nowhere near a known break', () => {
    const a = analyzeTrack(synthTrack(typicalSession(5)));
    expect(a.spot).toBeUndefined();
    expect('spot' in a).toBe(false);
  });
});
