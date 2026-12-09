import { describe, expect, it } from 'vitest';
import { parseTrack } from '../src';
import { synthTrack, toGpx, toTcx } from './synthetic';

const pts = synthTrack([{ kind: 'paddle', seconds: 20, speed: 1, heading: 90 }]);

describe('parseTrack', () => {
  it('parses GPX', () => {
    const r = parseTrack(toGpx(pts), 'a.gpx');
    expect(r.format).toBe('gpx');
    expect(r.name).toBe('Test');
    expect(r.points).toHaveLength(pts.length);
    expect(r.points[0]!.t).toBe(pts[0]!.t);
    expect(r.points[0]!.lat).toBeCloseTo(pts[0]!.lat, 6);
  });

  it('parses TCX including heart rate', () => {
    const r = parseTrack(toTcx(pts), 'a.tcx');
    expect(r.format).toBe('tcx');
    expect(r.sport).toBe('Other');
    expect(r.points).toHaveLength(pts.length);
    expect(r.points[3]!.hr).toBe(120);
  });

  it('parses GPX with namespaced heart-rate extensions', () => {
    const gpx = `<gpx xmlns:gpxtpx="x"><trk><trkseg><trkpt lat="1" lon="2"><time>2026-01-01T00:00:00Z</time><extensions><gpxtpx:TrackPointExtension><gpxtpx:hr>99</gpxtpx:hr></gpxtpx:TrackPointExtension></extensions></trkpt></trkseg></trk></gpx>`;
    expect(parseTrack(gpx).points[0]!.hr).toBe(99);
  });

  it('rejects files without timestamps', () => {
    expect(() => parseTrack('<gpx><trk><trkseg><trkpt lat="1" lon="2"/></trkseg></trk></gpx>')).toThrow(/timestamped/);
  });

  it('rejects unknown formats', () => {
    expect(() => parseTrack('hello', 'x.fit')).toThrow(/gpx or .tcx/);
  });
});
