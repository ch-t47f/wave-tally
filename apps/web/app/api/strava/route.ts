import { parseStravaLink, resolveStravaShortLink } from '@wave-tally/core';

/**
 * Resolve a pasted Strava link to an activity id. Full activity links are parsed directly;
 * mobile share links (strava.app.link/…) are followed server-side, since browsers can't read
 * cross-origin redirects. Only Strava hosts are ever requested (enforced in core).
 * The file itself is downloaded by the user's browser from Strava, never by this server.
 */
export async function POST(request: Request) {
  let url = '';
  try {
    const body: unknown = await request.json();
    if (body && typeof body === 'object' && 'url' in body && typeof body.url === 'string') url = body.url.slice(0, 500);
  } catch {
    // fall through to the validation error below
  }

  const link = parseStravaLink(url);
  if (!link) {
    return Response.json({ error: 'That doesn’t look like a Strava activity link.' }, { status: 400 });
  }
  if (link.kind === 'activity') return Response.json({ activityId: link.activityId });

  try {
    const activityId = await resolveStravaShortLink(link.url, (u, init) =>
      fetch(u, { redirect: 'manual', headers: init.headers, signal: AbortSignal.timeout(5000) }),
    );
    if (activityId) return Response.json({ activityId });
    return Response.json(
      { error: 'Couldn’t find the activity behind that share link. Open it in Strava and copy the activity’s web address instead.' },
      { status: 422 },
    );
  } catch {
    return Response.json({ error: 'Couldn’t reach Strava to open that link. Please try again.' }, { status: 502 });
  }
}
