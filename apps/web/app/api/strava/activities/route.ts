import { toActivitySummary, type StravaSummaryActivity } from '@wave-tally/core';
import { connection, NextResponse, type NextRequest } from 'next/server';
import { SESSION_COOKIE, StravaError, ensureFresh, readSession, stravaConfig, stravaGet, writeSession } from '@/lib/strava-server';

const PER_PAGE = 30;
const MAX_PAGE = 50;

/**
 * List the connected athlete's activities, newest first, one page at a time (`?page=1`).
 * Only fetched when the user opens the picker: Strava's rate limits apply to the whole app.
 */
export async function GET(req: NextRequest) {
  // Depends on this request's cookie, so never prerender or cache it.
  await connection();
  const page = Number(req.nextUrl.searchParams.get('page') ?? '1');
  if (!Number.isInteger(page) || page < 1 || page > MAX_PAGE) {
    return NextResponse.json({ error: 'Invalid page.' }, { status: 400 });
  }

  const cfg = stravaConfig();
  if (!cfg) return NextResponse.json({ notConfigured: true, error: 'Strava connection isn’t set up on this server.' }, { status: 503 });

  const stored = await readSession(req, cfg.sessionSecret);
  if (!stored) return NextResponse.json({ needsConnect: true }, { status: 401 });

  try {
    const { session, refreshed } = await ensureFresh(stored, cfg);
    const raw = await stravaGet<StravaSummaryActivity[]>(`/athlete/activities?page=${page}&per_page=${PER_PAGE}`, session.accessToken);
    const res = NextResponse.json(
      { activities: raw.map(toActivitySummary), nextPage: raw.length === PER_PAGE && page < MAX_PAGE ? page + 1 : null },
      { headers: { 'cache-control': 'no-store' } },
    );
    if (refreshed) await writeSession(res, session, cfg.sessionSecret);
    return res;
  } catch (e) {
    if (e instanceof StravaError) {
      const needsConnect = e.status === 401;
      const res = NextResponse.json(
        { error: needsConnect ? e.message : e.status === 429 ? e.message : 'Strava had a problem listing your activities. Please try again.', needsConnect: needsConnect || undefined },
        { status: needsConnect ? 401 : e.status === 429 ? 429 : 502 },
      );
      if (needsConnect) res.cookies.delete(SESSION_COOKIE);
      return res;
    }
    return NextResponse.json({ error: 'Couldn’t list your Strava activities.' }, { status: 502 });
  }
}
