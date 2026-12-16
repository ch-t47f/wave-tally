/** A surf break as stored in the data files: name, region, town or area ('' if unknown), lat, lon. */
export type BreakRow = readonly [name: string, region: string, town: string, lat: number, lon: number];

/** The break a session was surfed at. */
export interface BreakMatch {
  name: string;
  region: string;
  town?: string;
  lat: number;
  lon: number;
  /** Distance from the session's takeoff zone to the break's listed position, metres. */
  distanceM: number;
  /**
   * True when the session was too far from the break to say it was surfed there, but close
   * enough to place it (between MAX_BREAK_DISTANCE_M and MAX_NEAR_DISTANCE_M).
   */
  near: boolean;
}
