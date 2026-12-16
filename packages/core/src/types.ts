import type { BreakMatch } from './breaks/types';

/** A raw GPS fix from a GPX/TCX file. `t` is epoch milliseconds. */
export interface TrackPoint {
  t: number;
  lat: number;
  lon: number;
  ele?: number;
  hr?: number;
}

export type TrackFormat = 'gpx' | 'tcx';

export interface ParsedTrack {
  format: TrackFormat;
  name?: string;
  sport?: string;
  points: TrackPoint[];
}

/** A point on the cleaned, 1 Hz resampled track. */
export interface Sample {
  t: number;
  lat: number;
  lon: number;
  /** Smoothed speed in m/s. */
  speed: number;
  /** Cumulative distance from the first sample, metres. */
  dist: number;
}

export interface DetectOptions {
  /** A ride must reach this smoothed speed (m/s). */
  minSpeedMs: number;
  /** Ride boundaries extend outward while speed stays above this (m/s). */
  extendSpeedMs: number;
  /** Merge rides separated by a dip shorter than this (s). */
  mergeGapS: number;
  /** Minimum ride duration (s). */
  minDurationS: number;
  /** Minimum ride distance (m). */
  minDistanceM: number;
  /** Drop rides whose net heading is further than this from the shoreward direction. */
  shorewardCheck: boolean;
  shorewardMaxDeg: number;
  /** Trim walking at the start/end of the recording from "time in water". */
  trimLand: boolean;
  /** Fixes implying a speed above this are treated as GPS spikes (m/s). */
  spikeSpeedMs: number;
  /** Median-filter window for speed (s, odd). */
  smoothWindowS: number;
}

export const DEFAULT_OPTIONS: DetectOptions = {
  minSpeedMs: 15 / 3.6, // 15 km/h
  extendSpeedMs: 1.8,
  mergeGapS: 2,
  minDurationS: 10,
  minDistanceM: 25,
  shorewardCheck: true,
  shorewardMaxDeg: 100,
  trimLand: true,
  spikeSpeedMs: 15,
  smoothWindowS: 3,
};

export interface Wave {
  /** 1-based wave number in the session. */
  index: number;
  /** Indices into `SessionAnalysis.samples` (inclusive). */
  startIdx: number;
  endIdx: number;
  start: number;
  end: number;
  durationS: number;
  distanceM: number;
  maxSpeedMs: number;
  avgSpeedMs: number;
  /** Net heading from start to end, degrees clockwise from north. */
  bearing: number;
}

export interface SessionSummary {
  start: number;
  end: number;
  totalDurationS: number;
  /** Time between entering and leaving the water (after land trimming). */
  inWaterS: number;
  waterStart: number;
  waterEnd: number;
  waveCount: number;
  wavesPerHour: number;
  totalWaveDistanceM: number;
  totalWaveTimeS: number;
  paddleDistanceM: number;
  totalDistanceM: number;
  longestWaveByDistance?: number;
  longestWaveByTime?: number;
  fastestWave?: number;
  maxSpeedMs: number;
  avgWaveDurationS: number;
  avgWaveDistanceM: number;
}

export interface SessionAnalysis {
  summary: SessionSummary;
  /** The surf break this session was at, if it's near one we know. */
  spot?: BreakMatch;
  waves: Wave[];
  samples: Sample[];
  /** Estimated shoreward direction (deg), if enough rides to estimate it. */
  shoreBearing?: number;
  warnings: string[];
  options: DetectOptions;
}
