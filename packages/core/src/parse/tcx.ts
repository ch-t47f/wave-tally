import type { ParsedTrack, TrackPoint } from '../types';
import { num, parseTime, xml } from './xml';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Node = any;

export function parseTcx(text: string): ParsedTrack {
  const doc: Node = xml.parse(text);
  const root: Node = doc?.TrainingCenterDatabase;
  if (!root) throw new Error('Not a TCX file: missing <TrainingCenterDatabase> root element.');

  const activities: Node[] = root.Activities?.Activity ?? [];
  const points: TrackPoint[] = [];
  for (const act of activities) {
    for (const lap of act.Lap ?? []) {
      for (const track of lap.Track ?? []) {
        for (const p of track.Trackpoint ?? []) {
          const lat = num(p.Position?.LatitudeDegrees);
          const lon = num(p.Position?.LongitudeDegrees);
          const t = parseTime(p.Time);
          if (lat === undefined || lon === undefined || Number.isNaN(t)) continue;
          points.push({ t, lat, lon, ele: num(p.AltitudeMeters), hr: num(p.HeartRateBpm?.Value) });
        }
      }
    }
  }
  if (points.length === 0) {
    throw new Error('No timestamped GPS track points found in this TCX file.');
  }
  const act0: Node = activities[0];
  return {
    format: 'tcx',
    name: typeof act0?.Notes === 'string' ? act0.Notes : undefined,
    sport: typeof act0?.['@_Sport'] === 'string' ? act0['@_Sport'] : undefined,
    points,
  };
}
