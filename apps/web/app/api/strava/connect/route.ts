import { NextResponse, type NextRequest } from 'next/server';
import { AUTHORIZE_URL, SCOPE, STATE_COOKIE, cookieOptions, seal, stravaConfig } from '@/lib/strava-server';

/** Start "Connect with Strava". `?activity=<id>` is remembered so the import resumes afterwards. */
export async function GET(req: NextRequest) {
  const cfg = stravaConfig();
  if (!cfg) return NextResponse.redirect(new URL('/?strava_error=not_configured', req.url));

  const activity = req.nextUrl.searchParams.get('activity');
  const state = crypto.randomUUID();
  const authorize = new URL(AUTHORIZE_URL);
  authorize.search = new URLSearchParams({
    client_id: cfg.clientId,
    redirect_uri: new URL('/api/strava/callback', req.url).toString(),
    response_type: 'code',
    approval_prompt: 'auto',
    scope: SCOPE,
    state,
  }).toString();

  const res = NextResponse.redirect(authorize);
  res.cookies.set(
    STATE_COOKIE,
    await seal({ state, activity: activity && /^\d{1,20}$/.test(activity) ? activity : null }, cfg.sessionSecret),
    cookieOptions(600),
  );
  return res;
}
