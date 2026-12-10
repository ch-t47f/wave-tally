import { stravaStreamsToPoints, type StravaStreams } from '@wave-tally/core';
import { NextResponse, type NextRequest } from 'next/server';
import { SESSION_COOKIE, StravaError, ensureFresh, readSession, stravaConfig, stravaGet, writeSession } from '@/lib/strava-server';

interface Activity {
  name?: string;
  sport_type?: string;
  start_date?: string;
}

/** Fetch one of the connected athlete's activities as track points (POST so it is never cached). */
export async function POST(req: NextRequest, ctx: RouteContext<'/api/strava/activity/[id]'>) {
  const { id } = await ctx.params;
  if (!/^\d{1,20}$/.test(id)) return NextResponse.json({ error: 'Invalid activity id.' }, { status: 400 });

  const cfg = stravaConfig();
  if (!cfg) return NextResponse.json({ notConfigured: true, error: 'Strava connection isn’t set up on this server.' }, { status: 503 });

  const stored = await readSession(req, cfg.sessionSecret);
  if (!stored) return NextResponse.json({ needsConnect: true }, { status: 401 });

  try {
    const { session, refreshed } = await ensureFresh(stored, cfg);
    const [activity, streams] = await Promise.all([
      stravaGet<Activity>(`/activities/${id}`, session.accessToken),
      stravaGet<StravaStreams>(`/activities/${id}/streams?keys=time,latlng,altitude,heartrate&key_by_type=true`, session.accessToken),
    ]);
    if (!activity.start_date) throw new StravaError(502, 'Strava returned an activity without a start time.');
    const points = stravaStreamsToPoints(activity.start_date, streams);
    const res = NextResponse.json({ activityId: id, name: activity.name, sport: activity.sport_type, points });
    if (refreshed) await writeSession(res, session, cfg.sessionSecret);
    return res;
  } catch (e) {
    if (e instanceof StravaError) {
      const res = NextResponse.json(
        { error: e.message, needsConnect: e.status === 401 || undefined },
        { status: e.status === 401 ? 401 : e.status === 404 || e.status === 403 ? 404 : e.status === 429 ? 429 : 502 },
      );
      if (e.status === 401) res.cookies.delete(SESSION_COOKIE);
      return res;
    }
    return NextResponse.json({ error: e instanceof Error ? e.message : 'Couldn’t import that activity.' }, { status: 422 });
  }
}
