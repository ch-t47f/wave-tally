import { findBreak } from './breaks';
import { detectWaves } from './detect';
import { parseTrack } from './parse';
import { preprocess } from './preprocess';
import { findWaterWindow, summarize } from './stats';
import { DEFAULT_OPTIONS, type DetectOptions, type ParsedTrack, type SessionAnalysis, type TrackPoint } from './types';

export function resolveOptions(options?: Partial<DetectOptions>): DetectOptions {
  return { ...DEFAULT_OPTIONS, ...options };
}

/** Run the full pipeline on raw track points. */
export function analyzeTrack(points: TrackPoint[], options?: Partial<DetectOptions>): SessionAnalysis {
  const opts = resolveOptions(options);
  const { samples, warnings } = preprocess(points, opts);
  const { waves, shoreBearing } = detectWaves(samples, opts);
  const window = findWaterWindow(samples, waves, shoreBearing, opts);
  const summary = summarize(samples, waves, window);
  if (waves.length > 0 && waves.length < 3) {
    warnings.push('Too few rides to work out which way the beach is, so paddle-outs were not filtered.');
  }
  const spot = findBreak({ samples, waves, summary });
  return { summary, ...(spot ? { spot } : {}), waves, samples, shoreBearing, warnings, options: opts };
}

/** Parse a GPX/TCX file and analyse it. */
export function analyzeFile(
  text: string,
  filename?: string,
  options?: Partial<DetectOptions>,
): { track: ParsedTrack; analysis: SessionAnalysis } {
  const track = parseTrack(text, filename);
  return { track, analysis: analyzeTrack(track.points, options) };
}
