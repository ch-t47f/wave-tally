import { NextResponse, type NextRequest } from 'next/server';
import { STATE_COOKIE, exchangeCode, stravaConfig, unseal, writeSession } from '@/lib/strava-server';

/** Strava redirects here after the user approves (or denies) access. */
export async function GET(req: NextRequest) {
  const cfg = stravaConfig();
  const params = req.nextUrl.searchParams;
  const fail = (code: string) => {
    const res = NextResponse.redirect(new URL(`/?strava_error=${code}`, req.url));
    res.cookies.delete(STATE_COOKIE);
    return res;
  };
  if (!cfg) return fail('not_configured');

  const saved = await unseal<{ state: string; activity: string | null; pick?: boolean }>(req.cookies.get(STATE_COOKIE)?.value, cfg.sessionSecret);
  if (!saved || saved.state !== params.get('state')) return fail('state');
  if (params.get('error')) return fail('denied');
  const code = params.get('code');
  const scope = params.get('scope') ?? '';
  if (!code) return fail('denied');
  if (!scope.includes('activity:read')) return fail('scope');

  try {
    const session = await exchangeCode(code, cfg);
    const back = saved.activity ? `/?strava=${saved.activity}` : saved.pick ? '/?strava=pick' : '/';
    const res = NextResponse.redirect(new URL(back, req.url));
    res.cookies.delete(STATE_COOKIE);
    await writeSession(res, session, cfg.sessionSecret);
    return res;
  } catch {
    return fail('token');
  }
}
