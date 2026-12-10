import { NextResponse, type NextRequest } from 'next/server';
import { SESSION_COOKIE, deauthorize, readSession, stravaConfig } from '@/lib/strava-server';

/** Revoke Wave Tally's access on Strava and forget the tokens. */
export async function POST(req: NextRequest) {
  const cfg = stravaConfig();
  const session = cfg && (await readSession(req, cfg.sessionSecret));
  if (session) await deauthorize(session.accessToken);
  const res = NextResponse.json({ connected: false });
  res.cookies.delete(SESSION_COOKIE);
  return res;
}
