import { connection, NextResponse, type NextRequest } from 'next/server';
import { readSession, stravaConfig } from '@/lib/strava-server';

export async function GET(req: NextRequest) {
  // Depends on this request's cookie and the server's env, so never prerender it.
  await connection();
  const cfg = stravaConfig();
  if (!cfg) return NextResponse.json({ configured: false, connected: false });
  const session = await readSession(req, cfg.sessionSecret);
  return NextResponse.json(
    { configured: true, connected: !!session, athleteName: session?.athleteName ?? null },
    { headers: { 'cache-control': 'no-store' } },
  );
}
