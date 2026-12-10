/**
 * Server-only Strava API helpers. The user's Strava tokens live in an encrypted, httpOnly
 * cookie in their own browser: no accounts or database needed.
 */
import type { NextRequest, NextResponse } from 'next/server';

const API = 'https://www.strava.com/api/v3';
const TOKEN_URL = 'https://www.strava.com/oauth/token';
export const AUTHORIZE_URL = 'https://www.strava.com/oauth/authorize';
export const SESSION_COOKIE = 'wt_strava';
export const STATE_COOKIE = 'wt_strava_oauth';
export const SCOPE = 'activity:read_all';

export interface StravaSession {
  accessToken: string;
  refreshToken: string;
  /** Epoch seconds. */
  expiresAt: number;
  athleteName?: string;
}

export function stravaConfig() {
  const clientId = process.env.STRAVA_CLIENT_ID;
  const clientSecret = process.env.STRAVA_CLIENT_SECRET;
  const sessionSecret = process.env.SESSION_SECRET;
  if (!clientId || !clientSecret || !sessionSecret || sessionSecret.length < 32) return null;
  return { clientId, clientSecret, sessionSecret };
}

export const cookieOptions = (maxAgeS: number) => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax' as const,
  path: '/',
  maxAge: maxAgeS,
});

// --- cookie encryption (AES-256-GCM, key = SHA-256 of SESSION_SECRET) ---

async function key(secret: string) {
  const raw = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(secret));
  return crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);
}

export async function seal(value: unknown, secret: string): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = new TextEncoder().encode(JSON.stringify(value));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await key(secret), data));
  return Buffer.concat([iv, ct]).toString('base64url');
}

export async function unseal<T>(sealed: string | undefined, secret: string): Promise<T | null> {
  if (!sealed) return null;
  try {
    const buf = Buffer.from(sealed, 'base64url');
    const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: buf.subarray(0, 12) }, await key(secret), buf.subarray(12));
    return JSON.parse(new TextDecoder().decode(pt)) as T;
  } catch {
    return null;
  }
}

export async function readSession(req: NextRequest, secret: string) {
  return unseal<StravaSession>(req.cookies.get(SESSION_COOKIE)?.value, secret);
}

export async function writeSession(res: NextResponse, session: StravaSession, secret: string) {
  // Refresh tokens don't expire on their own; keep the connection for 180 days.
  res.cookies.set(SESSION_COOKIE, await seal(session, secret), cookieOptions(180 * 24 * 3600));
}

// --- OAuth token exchange / refresh ---

interface TokenResponse {
  access_token: string;
  refresh_token: string;
  expires_at: number;
  athlete?: { firstname?: string; lastname?: string };
}

async function tokenRequest(params: Record<string, string>): Promise<TokenResponse> {
  const res = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(params),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new StravaError(res.status, 'Strava refused the sign-in.');
  return (await res.json()) as TokenResponse;
}

export async function exchangeCode(code: string, cfg: { clientId: string; clientSecret: string }): Promise<StravaSession> {
  const t = await tokenRequest({ client_id: cfg.clientId, client_secret: cfg.clientSecret, code, grant_type: 'authorization_code' });
  return {
    accessToken: t.access_token,
    refreshToken: t.refresh_token,
    expiresAt: t.expires_at,
    athleteName: t.athlete?.firstname,
  };
}

/** Returns a session with a valid access token, refreshing it if it expires within a minute. */
export async function ensureFresh(
  s: StravaSession,
  cfg: { clientId: string; clientSecret: string },
): Promise<{ session: StravaSession; refreshed: boolean }> {
  if (s.expiresAt - 60 > Date.now() / 1000) return { session: s, refreshed: false };
  let t: TokenResponse;
  try {
    t = await tokenRequest({ client_id: cfg.clientId, client_secret: cfg.clientSecret, refresh_token: s.refreshToken, grant_type: 'refresh_token' });
  } catch {
    // Access was revoked on Strava (or the refresh token is invalid): the user must connect again.
    throw new StravaError(401, 'Your Strava connection has expired. Please connect again.');
  }
  return { session: { ...s, accessToken: t.access_token, refreshToken: t.refresh_token, expiresAt: t.expires_at }, refreshed: true };
}

// --- API ---

export class StravaError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export async function stravaGet<T>(path: string, accessToken: string): Promise<T> {
  const res = await fetch(`${API}${path}`, {
    headers: { authorization: `Bearer ${accessToken}` },
    signal: AbortSignal.timeout(15_000),
    cache: 'no-store',
  });
  if (!res.ok) {
    const msg =
      res.status === 401
        ? 'Your Strava connection has expired. Please connect again.'
        : res.status === 403 || res.status === 404
          ? 'Couldn’t open that activity. It must be your own activity (or visible to you) on Strava.'
          : res.status === 429
            ? 'Strava is limiting requests right now. Please try again in 15 minutes.'
            : 'Strava had a problem returning that activity. Please try again.';
    throw new StravaError(res.status, msg);
  }
  return (await res.json()) as T;
}

export async function deauthorize(accessToken: string): Promise<void> {
  await fetch('https://www.strava.com/oauth/deauthorize', {
    method: 'POST',
    headers: { authorization: `Bearer ${accessToken}` },
    signal: AbortSignal.timeout(10_000),
  }).catch(() => undefined);
}
