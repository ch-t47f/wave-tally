import { describe, expect, it } from 'vitest';
import { parseStravaLink, resolveStravaShortLink, stravaExportUrl, stravaStreamsToPoints, type FetchLike } from '../src';

describe('parseStravaLink', () => {
  it.each([
    'https://www.strava.com/activities/1234567890',
    'https://www.strava.com/activities/1234567890/overview',
    'strava.com/activities/1234567890?share_sig=abc',
    'https://www.strava.com/activities/1234567890/export_gpx',
    '  https://m.strava.com/activities/1234567890  ',
  ])('reads the activity id from %s', (link) => {
    expect(parseStravaLink(link)).toEqual({ kind: 'activity', activityId: '1234567890' });
  });

  it('reads a real 11-digit activity link and builds its export URL', () => {
    expect(parseStravaLink('https://www.strava.com/activities/21157113600')).toEqual({ kind: 'activity', activityId: '21157113600' });
    expect(stravaExportUrl('21157113600')).toBe('https://www.strava.com/activities/21157113600/export_tcx');
  });

  it('flags mobile share links for resolving', () => {
    expect(parseStravaLink('https://strava.app.link/AbC123')).toEqual({ kind: 'short', url: 'https://strava.app.link/AbC123' });
  });

  it.each(['', 'hello', 'https://www.strava.com/athletes/42', 'https://evil.com/activities/123', 'https://strava.com.evil.com/activities/1'])(
    'rejects %s',
    (link) => expect(parseStravaLink(link)).toBeNull(),
  );

  it('builds export URLs', () => {
    expect(stravaExportUrl('99')).toBe('https://www.strava.com/activities/99/export_tcx');
    expect(stravaExportUrl('99', 'gpx')).toBe('https://www.strava.com/activities/99/export_gpx');
  });
});

function fakeFetch(routes: Record<string, { status: number; location?: string; body?: string }>) {
  const calls: string[] = [];
  const fn: FetchLike = async (url) => {
    calls.push(url);
    const r = routes[url] ?? { status: 404 };
    return { status: r.status, headers: { get: (n) => (n === 'location' ? (r.location ?? null) : null) }, text: async () => r.body ?? '' };
  };
  return { fn, calls };
}

describe('resolveStravaShortLink', () => {
  it('follows a redirect to the activity', async () => {
    const { fn } = fakeFetch({ 'https://strava.app.link/x': { status: 307, location: 'https://www.strava.com/activities/555?utm=1' } });
    expect(await resolveStravaShortLink('https://strava.app.link/x', fn)).toBe('555');
  });

  it('finds the activity in a JS redirect page', async () => {
    const { fn } = fakeFetch({ 'https://strava.app.link/x': { status: 200, body: '<script>window.location="https://www.strava.com/activities/777"</script>' } });
    expect(await resolveStravaShortLink('https://strava.app.link/x', fn)).toBe('777');
  });

  it('finds the activity embedded in a redirect query string', async () => {
    const { fn } = fakeFetch({
      'https://strava.app.link/x': { status: 302, location: 'https://example-deeplink.io/open?$fallback_url=https%3A%2F%2Fwww.strava.com%2Factivities%2F888' },
    });
    expect(await resolveStravaShortLink('https://strava.app.link/x', fn)).toBe('888');
  });

  it('never requests non-Strava hosts', async () => {
    const { fn, calls } = fakeFetch({ 'https://strava.app.link/x': { status: 302, location: 'https://evil.example/next' } });
    expect(await resolveStravaShortLink('https://strava.app.link/x', fn)).toBeNull();
    expect(calls).toEqual(['https://strava.app.link/x']);
  });

  it('gives up after too many hops', async () => {
    const { fn, calls } = fakeFetch({ 'https://strava.app.link/a': { status: 302, location: 'https://strava.app.link/a' } });
    expect(await resolveStravaShortLink('https://strava.app.link/a', fn, { maxHops: 3 })).toBeNull();
    expect(calls).toHaveLength(4);
  });
});

describe('relative redirects', () => {
  it('resolves a path-only Location against the short-link host', async () => {
    const { fn } = fakeFetch({
      'https://strava.app.link/x': { status: 302, location: '/y' },
      'https://strava.app.link/y': { status: 302, location: 'https://www.strava.com/activities/4242' },
    });
    expect(await resolveStravaShortLink('https://strava.app.link/x', fn)).toBe('4242');
  });
});

describe('stravaStreamsToPoints', () => {
  it('turns API streams into timestamped points', () => {
    const pts = stravaStreamsToPoints('2026-11-05T15:11:32Z', {
      time: { data: [0, 1, 3] },
      latlng: { data: [[33.02, -117.28], [33.0201, -117.2801], [33.0203, -117.2803]] },
      heartrate: { data: [100, 101, 102] },
    });
    expect(pts).toHaveLength(3);
    expect(pts[2]).toEqual({ t: Date.parse('2026-11-05T15:11:35Z'), lat: 33.0203, lon: -117.2803, ele: undefined, hr: 102 });
  });

  it('explains activities without GPS', () => {
    expect(() => stravaStreamsToPoints('2026-11-05T15:11:32Z', { time: { data: [0, 1] } })).toThrow(/no GPS data/);
  });
});
