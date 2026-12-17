import { fetchConditions, MAX_CONDITIONS_WINDOW_MS } from '@wave-tally/core';
import { NOAA_TIDE_STATIONS } from '@wave-tally/core/noaa-stations';
import { connection, NextResponse, type NextRequest } from 'next/server';

async function getJson(url: string): Promise<unknown> {
  const res = await fetch(url, { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(10_000) });
  if (!res.ok) throw new Error(`HTTP ${res.status} from ${new URL(url).host}`);
  return res.json();
}

/** Earliest session we look up: Open-Meteo's historical forecasts start around 2016. */
const EARLIEST = Date.UTC(2016, 0, 1);

/**
 * Tide, swell, wind and temperatures around a session: `?lat=&lon=&from=&to=` (from and to in ms).
 * Fetched through our server so the weather and tide services see our server, not the visitor.
 * Only the position and time are sent; the GPS track stays in the browser.
 */
export async function GET(req: NextRequest) {
  await connection();
  const q = req.nextUrl.searchParams;
  const lat = Number(q.get('lat'));
  const lon = Number(q.get('lon'));
  const from = Number(q.get('from'));
  const to = Number(q.get('to'));
  const now = Date.now();
  const valid =
    q.has('lat') && q.has('lon') &&
    Number.isFinite(lat) && Math.abs(lat) <= 90 &&
    Number.isFinite(lon) && Math.abs(lon) <= 180 &&
    Number.isFinite(from) && Number.isFinite(to) &&
    from < to && to - from <= MAX_CONDITIONS_WINDOW_MS &&
    from >= EARLIEST && to <= now + 3600_000;
  if (!valid) return NextResponse.json({ error: 'Invalid position or time.' }, { status: 400 });

  try {
    const data = await fetchConditions({ lat, lon }, from, to, { getJson, stations: NOAA_TIDE_STATIONS, now });
    // Private: the position and time aren't kept on our host's cache (see the privacy policy).
    return NextResponse.json(data, { headers: { 'cache-control': 'private, max-age=3600' } });
  } catch {
    return NextResponse.json({ error: 'Couldn’t get the conditions for this session. Please try again later.' }, { status: 502 });
  }
}
