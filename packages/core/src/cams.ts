import type { BreakMatch } from './breaks/types';

/** One Surfline cam. */
export interface SurfCam {
  /** Surfline's camera ID. */
  id: string;
  /** The cam's name as Surfline shows it under the player ("Swami's", "Action Cam"). */
  name: string;
}

/** The cams at one Surfline spot. */
export interface SpotCams {
  /** IANA time zone of the spot. Surfline's rewind window starts at the spot's local midnight. */
  timeZone: string;
  /** Main cam first. */
  cams: readonly SurfCam[];
}

/**
 * Cams by Surfline spot ID, entered by hand from each spot's page (the cam angles under the player).
 * A spot that isn't listed has no cam as far as we know, and gets no cam links.
 */
export const SURFLINE_CAMS: Readonly<Record<string, SpotCams>> = {
  // Swami's, Encinitas
  '5842041f4e65fad6a77088b4': {
    timeZone: 'America/Los_Angeles',
    cams: [
      { id: '5834a1203421b20545c4b590', name: "Swami's" },
      { id: '60217e6509d50e645947efb6', name: 'Action Cam' },
    ],
  },
  // Kaiser's, Honolulu
  '5842041f4e65fad6a7708b38': {
    timeZone: 'Pacific/Honolulu',
    cams: [{ id: '61a92bdd3af8291a1223ce51', name: "Kaiser's" }],
  },
};

/**
 * Surfline keeps cam rewinds for this many days, counting today: a rewind is available from the
 * spot's local midnight (SURFLINE_REWIND_DAYS - 1) days ago.
 */
export const SURFLINE_REWIND_DAYS = 5;

/** Start the rewind a little before the wave, so the paddle-in is on screen. */
export const REWIND_LEAD_S = 10;

/** Surfline's URL slug for a spot name: "Swami's" -> "swami-s". */
export function surflineSlug(name: string): string {
  return name
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * A link that opens a spot's cam rewind at a moment, in the format Surfline's own "Share cam" button
 * uses. Surfline redirects it to the spot page with the rewind player at that time (Premium only).
 */
export function surflineRewindUrl(spotName: string, spotId: string, camId: string, at: number): string {
  const q = `currentTimestamp=${Math.round(at)}&camId=${encodeURIComponent(camId)}`;
  return `https://www.surfline.com/share/surf-report/${surflineSlug(spotName)}/${encodeURIComponent(spotId)}/rewind?${q}`;
}

/** Offset of `timeZone` from UTC at instant `t`, ms (e.g. -8 h for Pacific standard time). */
function zoneOffsetMs(t: number, timeZone: string): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    second: 'numeric',
  }).formatToParts(new Date(t));
  const n = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  const asUtc = Date.UTC(n('year'), n('month') - 1, n('day'), n('hour'), n('minute'), n('second'));
  return asUtc - Math.floor(t / 1000) * 1000;
}

/** The instant of local midnight, in `timeZone`, on the day that contains `t`. */
export function startOfDayIn(t: number, timeZone: string): number {
  // Wall-clock time in the zone, written as if it were UTC, rounded down to midnight.
  const offset = zoneOffsetMs(t, timeZone);
  const wall = t + offset;
  const wallMidnight = wall - (((wall % 86_400_000) + 86_400_000) % 86_400_000);
  // Back to an instant, using the offset in force at midnight (it differs if DST changed since).
  return wallMidnight - zoneOffsetMs(wallMidnight - offset, timeZone);
}

/** The earliest time Surfline still has a rewind for, at a spot in `timeZone`. */
export function rewindWindowStart(now: number, timeZone: string): number {
  return startOfDayIn(now - (SURFLINE_REWIND_DAYS - 1) * 86_400_000, timeZone);
}

/** The cams at the break a session was surfed at; none if it was only near a break. */
export function spotCams(spot: BreakMatch | undefined): SpotCams | undefined {
  if (!spot?.surflineId || spot.near) return undefined;
  return SURFLINE_CAMS[spot.surflineId];
}

/** A link to one cam's rewind of a moment. */
export interface CamRewind {
  cam: SurfCam;
  url: string;
}

/**
 * Links to every cam's rewind of time `at` (a wave's start, ms) at the session's break. Empty when
 * the break has no cam, the session was only near it, or Surfline no longer (or doesn't yet) have
 * the footage.
 */
export function camRewinds(spot: BreakMatch | undefined, at: number, now: number = Date.now()): CamRewind[] {
  const spotWithCams = spotCams(spot);
  if (!spot?.surflineId || !spotWithCams) return [];
  const from = at - REWIND_LEAD_S * 1000;
  if (from < rewindWindowStart(now, spotWithCams.timeZone) || at > now) return [];
  return spotWithCams.cams.map((cam) => ({ cam, url: surflineRewindUrl(spot.name, spot.surflineId!, cam.id, from) }));
}
