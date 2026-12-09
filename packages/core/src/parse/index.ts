import type { ParsedTrack } from '../types';
import { parseGpx } from './gpx';
import { parseTcx } from './tcx';

export { parseGpx, parseTcx };

/** Parse GPX or TCX text, choosing the format from content (falling back to the file name). */
export function parseTrack(text: string, filename = ''): ParsedTrack {
  const head = text.slice(0, 2000);
  if (/<TrainingCenterDatabase[\s>]/.test(head)) return parseTcx(text);
  if (/<gpx[\s>]/.test(head)) return parseGpx(text);
  const ext = filename.toLowerCase().split('.').pop();
  if (ext === 'tcx') return parseTcx(text);
  if (ext === 'gpx') return parseGpx(text);
  throw new Error('Unrecognised file. Please upload a .gpx or .tcx file.');
}
