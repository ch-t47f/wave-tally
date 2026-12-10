import type { TrackPoint } from './types';

/**
 * Strava activity links. Strava files can only be downloaded by the activity's owner while
 * logged in to strava.com, so the app resolves the link to an activity id and sends the user's
 * browser to Strava's export URL; the downloaded file is then analysed like any upload.
 */

export type StravaExportFormat = 'tcx' | 'gpx' | 'original';

export type StravaLink =
  | { kind: 'activity'; activityId: string }
  /** Mobile share link (e.g. strava.app.link/abc) that must be resolved server-side. */
  | { kind: 'short'; url: string };

const ACTIVITY_PATH = /^\/activities\/(\d{1,20})(?:\/|$)/;
const SHORT_HOSTS = new Set(['strava.app.link', 'strava.link']);

export function isStravaHost(host: string): boolean {
  const h = host.toLowerCase();
  return h === 'strava.com' || h.endsWith('.strava.com') || SHORT_HOSTS.has(h);
}

interface ParsedUrl {
  href: string;
  origin: string;
  hostname: string;
  pathname: string;
  search: string;
}

/**
 * Minimal http(s) URL parser. Avoids the global URL class, which is incomplete in React Native
 * and not part of the ES2022 lib this package is limited to.
 */
function toUrl(input: string): ParsedUrl | null {
  const s = input.trim();
  const m = /^(?:(https?):\/\/)?([a-z0-9.-]+)(:\d+)?(\/[^?#\s]*)?(\?[^#\s]*)?(#\S*)?$/i.exec(s);
  if (!m || !m[2]!.includes('.')) return null;
  const origin = `${(m[1] ?? 'https').toLowerCase()}://${m[2]!.toLowerCase()}${m[3] ?? ''}`;
  const pathname = m[4] || '/';
  const search = m[5] ?? '';
  return { href: origin + pathname + search, origin, hostname: m[2]!.toLowerCase(), pathname, search };
}

/** Resolve a redirect Location against the URL that returned it. */
function resolveLocation(location: string, base: ParsedUrl): ParsedUrl | null {
  if (/^https?:\/\//i.test(location)) return toUrl(location);
  if (location.startsWith('//')) return toUrl(`https:${location}`);
  if (location.startsWith('/')) return toUrl(base.origin + location);
  return null;
}

/** Extract a Strava activity id from a link, or flag a short link that needs resolving. */
export function parseStravaLink(input: string): StravaLink | null {
  const url = toUrl(input);
  if (!url || !isStravaHost(url.hostname)) return null;
  const m = ACTIVITY_PATH.exec(url.pathname);
  if (m) return { kind: 'activity', activityId: m[1]! };
  if (SHORT_HOSTS.has(url.hostname) && url.pathname.length > 1) {
    return { kind: 'short', url: url.href };
  }
  return null;
}

export function stravaActivityUrl(activityId: string): string {
  return `https://www.strava.com/activities/${activityId}`;
}

export function stravaExportUrl(activityId: string, format: StravaExportFormat = 'tcx'): string {
  return `${stravaActivityUrl(activityId)}/export_${format}`;
}

/** Find the first strava.com activity link in some text (e.g. a share page's HTML). */
export function findActivityIdInText(text: string): string | null {
  const m = /https?:\/\/(?:www\.)?strava\.com\/activities\/(\d{1,20})/i.exec(text);
  return m ? m[1]! : null;
}

/** Minimal fetch shape so this works with browser, Node and React Native fetch. */
export type FetchLike = (
  url: string,
  init: { redirect: 'manual'; headers?: Record<string, string>; signal?: unknown },
) => Promise<{ status: number; headers: { get(name: string): string | null }; text(): Promise<string> }>;

/**
 * Follow a Strava short/share link to its activity id. Only Strava hosts are ever requested,
 * at most `maxHops` times. Returns null if no activity id is found.
 */
export async function resolveStravaShortLink(
  link: string,
  fetchFn: FetchLike,
  { maxHops = 5 }: { maxHops?: number } = {},
): Promise<string | null> {
  let current = link;
  for (let hop = 0; hop <= maxHops; hop++) {
    const parsed = parseStravaLink(current);
    if (!parsed) return null;
    if (parsed.kind === 'activity') return parsed.activityId;

    const res = await fetchFn(parsed.url, { redirect: 'manual', headers: { accept: 'text/html' } });
    const location = res.headers.get('location');
    if (res.status >= 300 && res.status < 400 && location) {
      const base = toUrl(parsed.url);
      const next = base && resolveLocation(location, base);
      if (!next) return null;
      // Share links often redirect to a page that carries the real link as a query parameter.
      const direct = parseStravaLink(next.href);
      if (direct?.kind === 'activity') return direct.activityId;
      const embedded = findActivityIdInText(safeDecode(next.search));
      if (embedded) return embedded;
      if (!isStravaHost(next.hostname)) return null;
      current = next.href;
      continue;
    }
    // Some share links answer 200 with an HTML/JS redirect page.
    if (res.status === 200) return findActivityIdInText(await res.text());
    return null;
  }
  return null;
}

function safeDecode(s: string): string {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
}

/** The subset of Strava's `GET /activities/{id}/streams?key_by_type=true` response we use. */
export interface StravaStreams {
  time?: { data: number[] };
  latlng?: { data: Array<[number, number]> };
  altitude?: { data: number[] };
  heartrate?: { data: number[] };
}

/**
 * Convert Strava API streams into track points. `time` is seconds since the activity's
 * `start_date` (ISO 8601, UTC). Points without a position are skipped.
 */
export function stravaStreamsToPoints(startDate: string, streams: StravaStreams): TrackPoint[] {
  const start = Date.parse(startDate);
  const time = streams.time?.data ?? [];
  const latlng = streams.latlng?.data ?? [];
  if (Number.isNaN(start)) throw new Error('Strava activity has no valid start time.');
  if (time.length === 0 || latlng.length === 0) {
    throw new Error('This Strava activity has no GPS data. It may have been recorded indoors or added manually.');
  }
  const points: TrackPoint[] = [];
  const n = Math.min(time.length, latlng.length);
  for (let i = 0; i < n; i++) {
    const ll = latlng[i];
    const s = time[i];
    if (!ll || s === undefined) continue;
    points.push({ t: start + s * 1000, lat: ll[0], lon: ll[1], ele: streams.altitude?.data[i], hr: streams.heartrate?.data[i] });
  }
  return points;
}
