import { describe, expect, it } from 'vitest';
import { cleanPoints, haversine, medianFilter, preprocess, resample } from '../src';
import { synthTrack } from './synthetic';

describe('preprocess', () => {
  it('drops an isolated GPS spike', () => {
    const pts = synthTrack([{ kind: 'paddle', seconds: 30, speed: 1, heading: 0 }]);
    pts[10] = { ...pts[10]!, lat: pts[10]!.lat + 0.01 }; // ~1.1 km jump
    const { points, spikes } = cleanPoints(pts, 15);
    expect(spikes).toBe(1);
    expect(points).toHaveLength(pts.length - 1);
  });

  it('sorts and de-duplicates', () => {
    const pts = synthTrack([{ kind: 'paddle', seconds: 5, speed: 1, heading: 0 }]);
    const shuffled = [pts[3]!, pts[0]!, pts[1]!, pts[1]!, pts[2]!];
    const { points } = cleanPoints(shuffled, 15);
    expect(points.map((p) => p.t)).toEqual([0, 1, 2, 3].map((i) => pts[i]!.t));
  });

  it('resamples sparse recordings to 1 Hz', () => {
    const pts = synthTrack([{ kind: 'paddle', seconds: 60, speed: 2, heading: 90 }], { noiseM: 0 });
    const sparse = pts.filter((_, i) => i % 5 === 0);
    const r = resample(sparse);
    expect(r).toHaveLength(61);
    expect(haversine(r[7]!, pts[7]!)).toBeLessThan(0.5);
  });

  it('median filter removes single-sample outliers', () => {
    expect(medianFilter([1, 1, 9, 1, 1], 3)).toEqual([1, 1, 1, 1, 1]);
  });

  it('computes speed close to the true speed', () => {
    const pts = synthTrack([{ kind: 'paddle', seconds: 60, speed: 3, heading: 45 }], { noiseM: 0 });
    const { samples } = preprocess(pts, { spikeSpeedMs: 15, smoothWindowS: 3 });
    expect(samples[30]!.speed).toBeCloseTo(3, 1);
    expect(samples[samples.length - 1]!.dist).toBeCloseTo(180, -1);
  });

  it('warns about sparse recording', () => {
    const pts = synthTrack([{ kind: 'paddle', seconds: 120, speed: 1, heading: 0 }]).filter((_, i) => i % 5 === 0);
    expect(preprocess(pts, { spikeSpeedMs: 15, smoothWindowS: 3 }).warnings.join()).toMatch(/every ~5 s/);
  });
});
