import { angleDiff, haversine, type LatLon } from './geo';

/**
 * Surf conditions at the time and place of a session: tide, swell, wind and temperatures.
 *
 * Sources, all free and keyless:
 * - Wind and air temperature: Open-Meteo's historical weather forecasts (hourly, back to 2016 or so).
 * - Swell and water temperature: Open-Meteo's marine API (hourly, ~8 km grid). These are open-ocean
 *   model values a few km out, not the height of the waves breaking at the beach.
 * - Tide: the nearest NOAA tide station's high and low predictions, where there is one (the US and
 *   its territories). Elsewhere, highs and lows found in Open-Meteo's modelled sea level, which can
 *   be an hour or so off near the coast.
 *
 * Open-Meteo's free tier is for non-commercial use only.
 */

/** A NOAA tide station as stored in noaa-stations.ts: ID, name, latitude, longitude. */
export type TideStationRow = readonly [id: string, name: string, lat: number, lon: number];

export interface TideStation {
  id: string;
  name: string;
  lat: number;
  lon: number;
  /** Distance from the session, metres. */
  distanceM: number;
}

export interface TideExtreme {
  t: number;
  heightM: number;
  type: 'high' | 'low';
}

export interface TideData {
  /** 'noaa': a NOAA station's predictions. 'model': highs and lows of Open-Meteo's sea level. */
  source: 'noaa' | 'model';
  station?: TideStation;
  /** What heights are measured from: mean lower low water (NOAA) or mean sea level (model). */
  datum: 'MLLW' | 'MSL';
  extremes: TideExtreme[];
}

/** Hourly values, one entry per hour in `t`. Null where a source had no value. */
export interface HourlyConditions {
  /** Start of each hour, ms since epoch. */
  t: number[];
  windSpeedMs: (number | null)[];
  windGustMs: (number | null)[];
  /** Direction the wind comes from, degrees clockwise from north. */
  windFromDeg: (number | null)[];
  airTempC: (number | null)[];
  waterTempC: (number | null)[];
  /** Primary swell, as the marine model partitions it. Directions are where the swell comes from. */
  swellHeightM: (number | null)[];
  swellPeriodS: (number | null)[];
  swellFromDeg: (number | null)[];
  swell2HeightM: (number | null)[];
  swell2PeriodS: (number | null)[];
  swell2FromDeg: (number | null)[];
  windWaveHeightM: (number | null)[];
  /** Modelled sea level including tides, metres from mean sea level. */
  seaLevelM: (number | null)[];
}

/** Everything fetched for a session, stored with it. Past conditions don't change, so it's fetched once. */
export interface ConditionsData {
  version: 1;
  lat: number;
  lon: number;
  /** The session window this was fetched for. Data covers CONDITIONS_PAD_MS either side of it. */
  from: number;
  to: number;
  hourly: HourlyConditions;
  tide?: TideData;
  fetchedAt: number;
}

/**
 * Hourly data and tides are fetched this far either side of the session, so the high or low before
 * and after it are known, and changing the detection settings (which moves the session's water
 * window a little) never needs a new fetch.
 */
export const CONDITIONS_PAD_MS = 14 * 3600_000;

/** Use a NOAA station's tides only if it's this close. Further away, use the model's. */
export const MAX_TIDE_STATION_DISTANCE_M = 50_000;

/** Longest session window the conditions API accepts. */
export const MAX_CONDITIONS_WINDOW_MS = 24 * 3600_000;

const HOUR = 3600_000;

/** The nearest NOAA tide station within `maxDistanceM`. */
export function nearestTideStation(
  at: LatLon,
  stations: readonly TideStationRow[],
  maxDistanceM = MAX_TIDE_STATION_DISTANCE_M,
): TideStation | undefined {
  // 1° of latitude is ~111 km: skip anything clearly too far before doing the trig.
  const dLat = maxDistanceM / 111_000;
  let best: TideStationRow | undefined;
  let bestD = Infinity;
  for (const s of stations) {
    if (Math.abs(s[2] - at.lat) > dLat) continue;
    const d = haversine(at, { lat: s[2], lon: s[3] });
    if (d < bestD) {
      best = s;
      bestD = d;
    }
  }
  if (!best || bestD > maxDistanceM) return undefined;
  return { id: best[0], name: best[1], lat: best[2], lon: best[3], distanceM: bestD };
}

// ---------------------------------------------------------------------------------------------
// Requests

const utcDate = (t: number) => new Date(t).toISOString().slice(0, 10);

/** NOAA's date format, in GMT: "20261105 06:00". */
const noaaDate = (t: number) => {
  const iso = new Date(t).toISOString();
  return `${iso.slice(0, 4)}${iso.slice(5, 7)}${iso.slice(8, 10)} ${iso.slice(11, 16)}`;
};

const WEATHER_VARS = {
  temperature_2m: 'airTempC',
  wind_speed_10m: 'windSpeedMs',
  wind_direction_10m: 'windFromDeg',
  wind_gusts_10m: 'windGustMs',
} as const;

const MARINE_VARS = {
  swell_wave_height: 'swellHeightM',
  swell_wave_period: 'swellPeriodS',
  swell_wave_direction: 'swellFromDeg',
  secondary_swell_wave_height: 'swell2HeightM',
  secondary_swell_wave_period: 'swell2PeriodS',
  secondary_swell_wave_direction: 'swell2FromDeg',
  wind_wave_height: 'windWaveHeightM',
  sea_surface_temperature: 'waterTempC',
  sea_level_height_msl: 'seaLevelM',
} as const;

type HourlyKey = Exclude<keyof HourlyConditions, 't'>;

const coord = (x: number) => x.toFixed(4);

/** A query string from parameters (core has no URLSearchParams: it runs without browser or Node APIs). */
const query = (params: Record<string, string>) =>
  Object.entries(params)
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
    .join('&');

export function weatherUrl(at: LatLon, from: number, to: number): string {
  const q = query({
    latitude: coord(at.lat),
    longitude: coord(at.lon),
    hourly: Object.keys(WEATHER_VARS).join(','),
    start_date: utcDate(from - CONDITIONS_PAD_MS),
    end_date: utcDate(to + CONDITIONS_PAD_MS),
    wind_speed_unit: 'ms',
    timeformat: 'unixtime',
    timezone: 'GMT',
  });
  return `https://historical-forecast-api.open-meteo.com/v1/forecast?${q}`;
}

export function marineUrl(at: LatLon, from: number, to: number): string {
  const q = query({
    latitude: coord(at.lat),
    longitude: coord(at.lon),
    hourly: Object.keys(MARINE_VARS).join(','),
    start_date: utcDate(from - CONDITIONS_PAD_MS),
    end_date: utcDate(to + CONDITIONS_PAD_MS),
    // Use the nearest sea grid cell, not one that's mostly land.
    cell_selection: 'sea',
    timeformat: 'unixtime',
    timezone: 'GMT',
  });
  return `https://marine-api.open-meteo.com/v1/marine?${q}`;
}

export function noaaTideUrl(stationId: string, from: number, to: number): string {
  const q = query({
    product: 'predictions',
    station: stationId,
    begin_date: noaaDate(from - CONDITIONS_PAD_MS),
    end_date: noaaDate(to + CONDITIONS_PAD_MS),
    datum: 'MLLW',
    units: 'metric',
    time_zone: 'gmt',
    interval: 'hilo',
    format: 'json',
    application: 'wave_tally',
  });
  return `https://api.tidesandcurrents.noaa.gov/api/prod/datagetter?${q}`;
}

// ---------------------------------------------------------------------------------------------
// Parsing

interface OpenMeteoResponse {
  hourly?: { time?: number[] } & Record<string, (number | null)[] | undefined>;
  error?: boolean;
  reason?: string;
}

/** Open-Meteo hourly values by hour (ms), renamed to our keys. */
export function parseOpenMeteo(
  json: OpenMeteoResponse,
  vars: Readonly<Record<string, HourlyKey>>,
): Map<number, Partial<Record<HourlyKey, number | null>>> {
  const out = new Map<number, Partial<Record<HourlyKey, number | null>>>();
  const time = json.hourly?.time ?? [];
  time.forEach((sec, i) => {
    const row: Partial<Record<HourlyKey, number | null>> = {};
    for (const [src, key] of Object.entries(vars)) {
      const v = json.hourly?.[src]?.[i];
      row[key] = typeof v === 'number' && Number.isFinite(v) ? v : null;
    }
    out.set(sec * 1000, row);
  });
  return out;
}

interface NoaaResponse {
  predictions?: Array<{ t: string; v: string; type: string }>;
  error?: { message?: string };
}

/** High and low tides from a NOAA hilo response (times in GMT). */
export function parseNoaaTides(json: NoaaResponse): TideExtreme[] {
  return (json.predictions ?? [])
    .map((p) => ({
      t: Date.parse(`${p.t.replace(' ', 'T')}:00Z`),
      heightM: Number(p.v),
      type: p.type.toUpperCase().startsWith('H') ? ('high' as const) : ('low' as const),
    }))
    .filter((e) => Number.isFinite(e.t) && Number.isFinite(e.heightM))
    .sort((a, b) => a.t - b.t);
}

/**
 * Highs and lows in an hourly sea level series. Each is refined with a parabola through the hour
 * and its neighbours, so times aren't stuck on the hour.
 */
export function tideExtremesFromSeries(t: number[], level: (number | null)[]): TideExtreme[] {
  const out: TideExtreme[] = [];
  for (let i = 1; i < t.length - 1; i++) {
    const a = level[i - 1];
    const b = level[i];
    const c = level[i + 1];
    if (a == null || b == null || c == null) continue;
    // Contiguous hours only.
    if (t[i]! - t[i - 1]! !== HOUR || t[i + 1]! - t[i]! !== HOUR) continue;
    const high = b > a && b >= c;
    const low = b < a && b <= c;
    if (!high && !low) continue;
    const denom = a - 2 * b + c;
    const off = denom === 0 ? 0 : (0.5 * (a - c)) / denom; // hours, within ±0.5
    out.push({ t: t[i]! + off * HOUR, heightM: b - 0.25 * (a - c) * off, type: high ? 'high' : 'low' });
  }
  return out;
}

// ---------------------------------------------------------------------------------------------
// Fetching

/** Fetches a URL and returns its parsed JSON, throwing on an HTTP error. Supplied by the caller. */
export type GetJson = (url: string) => Promise<unknown>;

export interface FetchConditionsOptions {
  getJson: GetJson;
  /** NOAA stations to look for a nearby one in. Without them, tides come from the model. */
  stations?: readonly TideStationRow[];
  now?: number;
}

/**
 * Fetch the conditions around a session window [from, to] at a position. Weather, marine and tide
 * requests run in parallel. A NOAA failure falls back to the model's tides; if both Open-Meteo
 * requests fail, this throws.
 */
export async function fetchConditions(
  at: LatLon,
  from: number,
  to: number,
  { getJson, stations, now = Date.now() }: FetchConditionsOptions,
): Promise<ConditionsData> {
  const station = stations && nearestTideStation(at, stations);
  const [weather, marine, noaa] = await Promise.allSettled([
    getJson(weatherUrl(at, from, to)) as Promise<OpenMeteoResponse>,
    getJson(marineUrl(at, from, to)) as Promise<OpenMeteoResponse>,
    station ? (getJson(noaaTideUrl(station.id, from, to)) as Promise<NoaaResponse>) : Promise.reject(new Error('No station')),
  ]);
  if (weather.status === 'rejected' && marine.status === 'rejected') {
    throw new Error(`Couldn't fetch conditions: ${String(weather.reason)}`);
  }

  const w = weather.status === 'fulfilled' ? parseOpenMeteo(weather.value, WEATHER_VARS) : new Map();
  const m = marine.status === 'fulfilled' ? parseOpenMeteo(marine.value, MARINE_VARS) : new Map();
  const lo = from - CONDITIONS_PAD_MS;
  const hi = to + CONDITIONS_PAD_MS;
  const times = [...new Set([...w.keys(), ...m.keys()])].filter((t) => t >= lo - HOUR && t <= hi + HOUR).sort((a, b) => a - b);

  const keys = [...Object.values(WEATHER_VARS), ...Object.values(MARINE_VARS)];
  const hourly = { t: times } as HourlyConditions;
  for (const k of keys) hourly[k] = times.map((t) => w.get(t)?.[k] ?? m.get(t)?.[k] ?? null);

  let tide: TideData | undefined;
  if (station && noaa.status === 'fulfilled') {
    const extremes = parseNoaaTides(noaa.value);
    if (extremes.length > 0) tide = { source: 'noaa', station, datum: 'MLLW', extremes };
  }
  if (!tide) {
    const extremes = tideExtremesFromSeries(hourly.t, hourly.seaLevelM);
    if (extremes.length > 0) tide = { source: 'model', datum: 'MSL', extremes };
  }

  return { version: 1, lat: at.lat, lon: at.lon, from, to, hourly, ...(tide ? { tide } : {}), fetchedAt: now };
}

// ---------------------------------------------------------------------------------------------
// Summary

export type WindRelation = 'offshore' | 'cross-offshore' | 'cross-shore' | 'cross-onshore' | 'onshore';

export interface Swell {
  heightM: number;
  periodS: number;
  /** Where the swell comes from, degrees clockwise from north. */
  fromDeg: number;
}

export interface TideSummary {
  source: TideData['source'];
  station?: TideStation;
  datum: TideData['datum'];
  /** Height at the start and end of the session. */
  startM: number;
  endM: number;
  /** Which way the tide was going in the middle of the session. */
  trend: 'rising' | 'falling';
  /** Highs and lows during the session. */
  during: TideExtreme[];
  /** The last high or low before the session, and the first after it. */
  prev?: TideExtreme;
  next?: TideExtreme;
}

export interface SessionConditions {
  /** The moment the hourly values are for: the middle of the session. */
  at: number;
  wind?: {
    speedMs: number;
    fromDeg: number;
    /** Strongest gust in the hours the session spans. */
    gustMs?: number;
    /** Relative to the beach; only known when the session has enough rides to tell which way the beach is. */
    relation?: WindRelation;
  };
  airTempC?: number;
  waterTempC?: number;
  /** Primary first. Up to two, largest first. */
  swells: Swell[];
  windWaveHeightM?: number;
  tide?: TideSummary;
}

/** How the wind blows relative to the beach. `shoreBearing` is the direction rides head (toward the beach). */
export function windRelation(windFromDeg: number, shoreBearing: number): WindRelation {
  // An offshore wind blows from the land out to sea: it comes from the shoreward direction.
  const d = angleDiff(windFromDeg, shoreBearing);
  if (d <= 30) return 'offshore';
  if (d <= 70) return 'cross-offshore';
  if (d < 110) return 'cross-shore';
  if (d < 150) return 'cross-onshore';
  return 'onshore';
}

const POINTS = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];

/** 16-point compass name: 278 -> "W". */
export function compassPoint(deg: number): string {
  return POINTS[Math.round((((deg % 360) + 360) % 360) / 22.5) % 16]!;
}

/** Tide height at `t`, between the highs and lows around it (half-cosine curve). */
export function tideHeightAt(extremes: readonly TideExtreme[], t: number): number | undefined {
  for (let i = 0; i < extremes.length - 1; i++) {
    const a = extremes[i]!;
    const b = extremes[i + 1]!;
    if (t < a.t || t > b.t) continue;
    const f = b.t === a.t ? 0 : (t - a.t) / (b.t - a.t);
    return a.heightM + ((b.heightM - a.heightM) * (1 - Math.cos(Math.PI * f))) / 2;
  }
  return undefined;
}

function summarizeTide(tide: TideData, from: number, to: number): TideSummary | undefined {
  const ex = tide.extremes;
  const startM = tideHeightAt(ex, from);
  const endM = tideHeightAt(ex, to);
  const mid = (from + to) / 2;
  const nextAfterMid = ex.find((e) => e.t > mid);
  if (startM === undefined || endM === undefined || !nextAfterMid) return undefined;
  const prev = [...ex].reverse().find((e) => e.t < from);
  const next = ex.find((e) => e.t > to);
  return {
    source: tide.source,
    ...(tide.station ? { station: tide.station } : {}),
    datum: tide.datum,
    startM,
    endM,
    trend: nextAfterMid.type === 'high' ? 'rising' : 'falling',
    during: ex.filter((e) => e.t >= from && e.t <= to),
    ...(prev ? { prev } : {}),
    ...(next ? { next } : {}),
  };
}

/** The index of the hour nearest `t`, or -1. */
function nearestHour(times: number[], t: number): number {
  let best = -1;
  let bestD = Infinity;
  times.forEach((h, i) => {
    const d = Math.abs(h - t);
    if (d < bestD) {
      best = i;
      bestD = d;
    }
  });
  return bestD <= HOUR ? best : -1;
}

/** Linear interpolation of an hourly series at `t`. */
function interp(times: number[], values: (number | null)[], t: number): number | undefined {
  for (let i = 0; i < times.length - 1; i++) {
    if (t < times[i]! || t > times[i + 1]!) continue;
    const a = values[i];
    const b = values[i + 1];
    if (a == null || b == null) return (a ?? b) ?? undefined;
    return a + ((b - a) * (t - times[i]!)) / (times[i + 1]! - times[i]!);
  }
  const i = nearestHour(times, t);
  return i >= 0 ? (values[i] ?? undefined) : undefined;
}

const num = (x: number | null | undefined): x is number => typeof x === 'number' && Number.isFinite(x);

/**
 * The conditions for a session window [from, to]: hourly values at its middle, the strongest gust
 * during it, and the tide from start to end. `shoreBearing` (from the analysis) labels the wind
 * offshore or onshore.
 */
export function summarizeConditions(
  data: ConditionsData,
  from: number,
  to: number,
  shoreBearing?: number,
): SessionConditions {
  const h = data.hourly;
  const at = (from + to) / 2;
  const i = nearestHour(h.t, at);
  const pick = (xs: (number | null)[]) => (i >= 0 && num(xs[i]) ? xs[i]! : undefined);

  const speedMs = interp(h.t, h.windSpeedMs, at);
  const fromDeg = pick(h.windFromDeg);
  const gusts = h.t
    .map((t, k) => (t >= from - HOUR && t <= to + HOUR ? h.windGustMs[k] : null))
    .filter(num);
  const wind =
    speedMs !== undefined && fromDeg !== undefined
      ? {
          speedMs,
          fromDeg,
          ...(gusts.length ? { gustMs: Math.max(...gusts) } : {}),
          ...(shoreBearing !== undefined ? { relation: windRelation(fromDeg, shoreBearing) } : {}),
        }
      : undefined;

  const swells: Swell[] = [
    [pick(h.swellHeightM), pick(h.swellPeriodS), pick(h.swellFromDeg)],
    [pick(h.swell2HeightM), pick(h.swell2PeriodS), pick(h.swell2FromDeg)],
  ]
    .filter((s): s is [number, number, number] => s.every(num) && s[0]! >= 0.05)
    .map(([heightM, periodS, fromDeg]) => ({ heightM, periodS, fromDeg }))
    .sort((a, b) => b.heightM - a.heightM);

  const airTempC = interp(h.t, h.airTempC, at);
  const waterTempC = interp(h.t, h.waterTempC, at);
  const windWaveHeightM = pick(h.windWaveHeightM);
  const tide = data.tide && summarizeTide(data.tide, from, to);

  return {
    at,
    ...(wind ? { wind } : {}),
    ...(airTempC !== undefined ? { airTempC } : {}),
    ...(waterTempC !== undefined ? { waterTempC } : {}),
    swells,
    ...(windWaveHeightM !== undefined ? { windWaveHeightM } : {}),
    ...(tide ? { tide } : {}),
  };
}

/** True when stored conditions cover the window [from, to] at roughly this position (within ~5 km). */
export function conditionsCover(data: ConditionsData | undefined, at: LatLon, from: number, to: number): boolean {
  if (!data || data.version !== 1) return false;
  if (haversine(at, { lat: data.lat, lon: data.lon }) > 5000) return false;
  return from >= data.from - CONDITIONS_PAD_MS + HOUR && to <= data.to + CONDITIONS_PAD_MS - HOUR;
}
