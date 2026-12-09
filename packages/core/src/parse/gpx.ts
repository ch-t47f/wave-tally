import type { ParsedTrack, TrackPoint } from '../types';
import { num, parseTime, xml } from './xml';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Node = any;

export function parseGpx(text: string): ParsedTrack {
  const doc: Node = xml.parse(text);
  const gpx: Node = doc?.gpx;
  if (!gpx) throw new Error('Not a GPX file: missing <gpx> root element.');

  const points: TrackPoint[] = [];
  for (const trk of gpx.trk ?? []) {
    for (const seg of trk.trkseg ?? []) {
      for (const p of seg.trkpt ?? []) {
        const lat = num(p['@_lat']);
        const lon = num(p['@_lon']);
        const t = parseTime(p.time);
        if (lat === undefined || lon === undefined || Number.isNaN(t)) continue;
        const hr = num(p.extensions?.TrackPointExtension?.hr ?? p.extensions?.hr);
        points.push({ t, lat, lon, ele: num(p.ele), hr });
      }
    }
  }
  if (points.length === 0) {
    throw new Error('No timestamped track points found in this GPX file.');
  }
  const trk0: Node = gpx.trk?.[0];
  return {
    format: 'gpx',
    name: typeof trk0?.name === 'string' ? trk0.name : gpx.metadata?.name,
    sport: typeof trk0?.type === 'string' ? trk0.type : undefined,
    points,
  };
}
