import { describe, expect, it } from 'vitest';
import { analyzeFile, analyzeTrack, angleDiff } from '../src';
import { synthTrack, toGpx, typicalSession } from './synthetic';

describe('wave detection on synthetic sessions', () => {
  it.each([1, 2, 3])('counts every ride (seed %i)', (seed) => {
    const a = analyzeTrack(synthTrack(typicalSession(10, { seed }), { seed }));
    expect(a.summary.waveCount).toBe(11);
    expect(a.shoreBearing).toBeDefined();
    expect(angleDiff(a.shoreBearing!, 0)).toBeLessThan(25);
  });

  it('ignores fast paddle-outs heading out to sea', () => {
    const track = synthTrack(typicalSession(8, { ripPaddles: 4 }));
    expect(analyzeTrack(track).summary.waveCount).toBe(9);
    expect(analyzeTrack(track, { shorewardCheck: false }).summary.waveCount).toBe(13);
  });

  it('does not count walking or normal paddling as waves', () => {
    const a = analyzeTrack(synthTrack(typicalSession(0)));
    expect(a.summary.waveCount).toBe(1);
  });

  it('warns when the track never reaches riding speed', () => {
    const slow = analyzeTrack(synthTrack([{ kind: 'paddle', seconds: 15 * 60, speed: 1.5, heading: 0 }]));
    expect(slow.summary.waveCount).toBe(0);
    expect(slow.warnings.some((w) => w.includes('never gets up to riding speed'))).toBe(true);
    const a = analyzeTrack(synthTrack(typicalSession(5)));
    expect(a.warnings.some((w) => w.includes('riding speed'))).toBe(false);
  });

  it('reports sensible per-wave stats', () => {
    const a = analyzeTrack(synthTrack(typicalSession(5)));
    for (const w of a.waves) {
      expect(w.durationS).toBeGreaterThan(5);
      expect(w.distanceM).toBeGreaterThan(20);
      expect(w.maxSpeedMs).toBeGreaterThan(3.5);
      expect(w.maxSpeedMs).toBeLessThan(8);
      expect(angleDiff(w.bearing, 0)).toBeLessThan(45);
    }
    expect(a.waves.map((w) => w.index)).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it('trims walking on the beach from time in water', () => {
    // Known limitation: the trim uses "further shoreward than any ride ended" as the beach,
    // so paddling across the inside (between the beach and where rides end) is also trimmed.
    // Here that is ~240 s walking + ~70 s of the paddle out/in. Tune with real sessions.
    const a = analyzeTrack(synthTrack(typicalSession(6)));
    const trimmed = a.summary.totalDurationS - a.summary.inWaterS;
    expect(trimmed).toBeGreaterThan(240 * 0.9);
    expect(trimmed).toBeLessThan(240 + 120);
    const untrimmed = analyzeTrack(synthTrack(typicalSession(6)), { trimLand: false });
    expect(untrimmed.summary.inWaterS).toBe(untrimmed.summary.totalDurationS);
  });

  it('separates paddle distance from wave distance', () => {
    const a = analyzeTrack(synthTrack(typicalSession(6, { walk: false })));
    // Paddling = 120 m out + paddle back ≈ each ride's distance + 48 m in at the end.
    const expected = 120 + a.summary.totalWaveDistanceM + 48;
    expect(a.summary.totalWaveDistanceM).toBeGreaterThan(200);
    expect(a.summary.paddleDistanceM).toBeGreaterThan(expected * 0.8);
    expect(a.summary.paddleDistanceM).toBeLessThan(expected * 1.3);
  });

  it('still finds rides in a 5-second recording, with a warning', () => {
    const track = synthTrack(typicalSession(8)).filter((_, i) => i % 5 === 0);
    const a = analyzeTrack(track);
    expect(a.summary.waveCount).toBeGreaterThanOrEqual(7);
    expect(a.warnings.join()).toMatch(/every ~5 s/);
  });

  it('analyses a GPX file end to end', () => {
    const { track, analysis } = analyzeFile(toGpx(synthTrack(typicalSession(4))), 'session.gpx');
    expect(track.format).toBe('gpx');
    expect(analysis.summary.waveCount).toBe(5);
  });
});
