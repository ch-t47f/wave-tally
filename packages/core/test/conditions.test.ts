import { describe, expect, it } from 'vitest';
import {
  compassPoint,
  conditionsCover,
  CONDITIONS_PAD_MS,
  fetchConditions,
  marineUrl,
  nearestTideStation,
  noaaTideUrl,
  parseNoaaTides,
  summarizeConditions,
  tideExtremesFromSeries,
  tideHeightAt,
  weatherUrl,
  windRelation,
  type TideExtreme,
} from '../src';
import { NOAA_TIDE_STATIONS } from '../src/noaa-stations';

const HOUR = 3600_000;
const SAN_ELIJO = { lat: 33.02, lon: -117.29 };
// 5 Nov 2026, 9:00-11:00 am in Cardiff (PST, UTC-8).
const FROM = Date.UTC(2026, 10, 5, 17, 0);
const TO = Date.UTC(2026, 10, 5, 19, 0);

describe('tide stations', () => {
  it('finds a NOAA station near San Elijo', () => {
    const s = nearestTideStation(SAN_ELIJO, NOAA_TIDE_STATIONS)!;
    expect(s).toBeDefined();
    expect(s.distanceM).toBeLessThan(50_000);
  });

  it('finds none in the middle of the Pacific', () => {
    expect(nearestTideStation({ lat: 0, lon: -140 }, NOAA_TIDE_STATIONS)).toBeUndefined();
  });

  it('finds none in Portugal, outside NOAA coverage', () => {
    expect(nearestTideStation({ lat: 39.6, lon: -9.07 }, NOAA_TIDE_STATIONS)).toBeUndefined();
  });
});

describe('request URLs', () => {
  it('pads the dates around the session, in UTC', () => {
    const w = weatherUrl(SAN_ELIJO, FROM, TO);
    expect(w).toContain('historical-forecast-api.open-meteo.com');
    expect(w).toContain('start_date=2026-11-05');
    expect(w).toContain('end_date=2026-11-06');
    expect(w).toContain('wind_speed_unit=ms');
    expect(marineUrl(SAN_ELIJO, FROM, TO)).toContain('secondary_swell_wave_direction');
    expect(noaaTideUrl('9410230', FROM, TO)).toContain(`begin_date=${encodeURIComponent('20261105 03:00')}`);
  });
});

describe('tides', () => {
  it('parses NOAA highs and lows in GMT', () => {
    const ex = parseNoaaTides({
      predictions: [
        { t: '2026-11-05 14:23', v: '1.661', type: 'H' },
        { t: '2026-11-05 20:47', v: '0.195', type: 'L' },
      ],
    });
    expect(ex).toEqual([
      { t: Date.UTC(2026, 10, 5, 14, 23), heightM: 1.661, type: 'high' },
      { t: Date.UTC(2026, 10, 5, 20, 47), heightM: 0.195, type: 'low' },
    ]);
  });

  it('finds highs and lows in an hourly sea level series, between the hours', () => {
    const t0 = Date.UTC(2026, 10, 5);
    // A 12.4 h tide with a high at 3.3 h.
    const t = Array.from({ length: 30 }, (_, i) => t0 + i * HOUR);
    const level = t.map((x) => Math.cos((2 * Math.PI * ((x - t0) / HOUR - 3.3)) / 12.4));
    const ex = tideExtremesFromSeries(t, level);
    expect(ex[0]!.type).toBe('high');
    expect(Math.abs(ex[0]!.t - (t0 + 3.3 * HOUR))).toBeLessThan(10 * 60_000);
    expect(ex[1]!.type).toBe('low');
    expect(Math.abs(ex[1]!.t - (t0 + 9.5 * HOUR))).toBeLessThan(10 * 60_000);
  });

  it('interpolates heights between highs and lows', () => {
    const ex: TideExtreme[] = [
      { t: 0, heightM: 0.2, type: 'low' },
      { t: 6 * HOUR, heightM: 1.6, type: 'high' },
    ];
    expect(tideHeightAt(ex, 0)).toBeCloseTo(0.2);
    expect(tideHeightAt(ex, 3 * HOUR)).toBeCloseTo(0.9);
    expect(tideHeightAt(ex, 6 * HOUR)).toBeCloseTo(1.6);
    expect(tideHeightAt(ex, 7 * HOUR)).toBeUndefined();
  });
});

describe('wind and directions', () => {
  it('labels wind against the shoreward direction', () => {
    // Rides head east (90°): the land is to the east.
    expect(windRelation(90, 90)).toBe('offshore');
    expect(windRelation(270, 90)).toBe('onshore');
    expect(windRelation(0, 90)).toBe('cross-shore');
    expect(windRelation(40, 90)).toBe('cross-offshore');
    expect(windRelation(220, 90)).toBe('cross-onshore');
  });

  it('names compass points', () => {
    expect(compassPoint(0)).toBe('N');
    expect(compassPoint(278)).toBe('W');
    expect(compassPoint(195)).toBe('SSW');
    expect(compassPoint(359)).toBe('N');
  });
});

/** Fake Open-Meteo and NOAA responses for 5-6 Nov 2026. */
function fakeApis({ noaaFails = false, withStation = true } = {}) {
  const t0 = Date.UTC(2026, 10, 5) / 1000;
  const time = Array.from({ length: 48 }, (_, i) => t0 + i * 3600);
  const series = (f: (h: number) => number) => time.map((_, i) => f(i));
  const urls: string[] = [];
  const getJson = async (url: string) => {
    urls.push(url);
    if (url.includes('historical-forecast-api')) {
      return {
        hourly: {
          time,
          temperature_2m: series(() => 22),
          wind_speed_10m: series((h) => h), // 18 m/s at 18:00 UTC
          wind_direction_10m: series(() => 270),
          wind_gusts_10m: series((h) => h + 3),
        },
      };
    }
    if (url.includes('marine-api')) {
      return {
        hourly: {
          time,
          swell_wave_height: series(() => 0.4),
          swell_wave_period: series(() => 15.3),
          swell_wave_direction: series(() => 195),
          secondary_swell_wave_height: series(() => 0.76),
          secondary_swell_wave_period: series(() => 9),
          secondary_swell_wave_direction: series(() => 278),
          wind_wave_height: series(() => 0),
          sea_surface_temperature: series(() => 23.8),
          sea_level_height_msl: series((h) => Math.cos((2 * Math.PI * (h - 14)) / 12.4)),
        },
      };
    }
    if (url.includes('tidesandcurrents')) {
      if (noaaFails) throw new Error('HTTP 500');
      return {
        predictions: [
          { t: '2026-11-05 14:23', v: '1.661', type: 'H' },
          { t: '2026-11-05 20:47', v: '0.195', type: 'L' },
          { t: '2026-11-06 02:42', v: '1.338', type: 'H' },
        ],
      };
    }
    throw new Error(`Unexpected ${url}`);
  };
  return { getJson, urls, stations: withStation ? NOAA_TIDE_STATIONS : undefined };
}

describe('fetchConditions and summarizeConditions', () => {
  it('combines weather, marine and NOAA tides, and summarises the session', async () => {
    const api = fakeApis();
    const data = await fetchConditions(SAN_ELIJO, FROM, TO, { ...api, now: 1 });
    expect(api.urls).toHaveLength(3);
    expect(data.tide?.source).toBe('noaa');
    expect(data.tide?.station).toBeDefined();
    expect(data.hourly.t.every((t) => t >= FROM - CONDITIONS_PAD_MS - HOUR && t <= TO + CONDITIONS_PAD_MS + HOUR)).toBe(true);

    // Rides head east, so a west wind is onshore.
    const c = summarizeConditions(data, FROM, TO, 90);
    expect(c.at).toBe(Date.UTC(2026, 10, 5, 18, 0));
    expect(c.wind).toMatchObject({ speedMs: 18, fromDeg: 270, gustMs: 23, relation: 'onshore' });
    expect(c.airTempC).toBe(22);
    expect(c.waterTempC).toBeCloseTo(23.8);
    // Largest swell first, whatever the model called primary.
    expect(c.swells).toEqual([
      { heightM: 0.76, periodS: 9, fromDeg: 278 },
      { heightM: 0.4, periodS: 15.3, fromDeg: 195 },
    ]);
    expect(c.tide?.trend).toBe('falling');
    expect(c.tide!.startM).toBeGreaterThan(c.tide!.endM);
    expect(c.tide?.prev?.type).toBe('high');
    expect(c.tide?.next?.type).toBe('low');
    expect(c.tide?.during).toEqual([]);
  });

  it('falls back to the modelled tide when NOAA fails or is too far away', async () => {
    for (const opts of [{ noaaFails: true }, { withStation: false }]) {
      const data = await fetchConditions(SAN_ELIJO, FROM, TO, { ...fakeApis(opts) });
      expect(data.tide?.source).toBe('model');
      expect(data.tide?.datum).toBe('MSL');
      expect(data.tide!.extremes.length).toBeGreaterThan(1);
    }
  });

  it('leaves out the wind relation when the beach direction is unknown', async () => {
    const data = await fetchConditions(SAN_ELIJO, FROM, TO, fakeApis());
    expect(summarizeConditions(data, FROM, TO).wind?.relation).toBeUndefined();
  });

  it('throws when both Open-Meteo requests fail', async () => {
    const getJson = async () => {
      throw new Error('HTTP 503');
    };
    await expect(fetchConditions(SAN_ELIJO, FROM, TO, { getJson })).rejects.toThrow();
  });

  it('knows when stored conditions still cover a session', async () => {
    const data = await fetchConditions(SAN_ELIJO, FROM, TO, fakeApis());
    expect(conditionsCover(data, SAN_ELIJO, FROM - 30 * 60_000, TO + 30 * 60_000)).toBe(true);
    expect(conditionsCover(data, { lat: 33.2, lon: -117.4 }, FROM, TO)).toBe(false);
    expect(conditionsCover(data, SAN_ELIJO, FROM + 86_400_000, TO + 86_400_000)).toBe(false);
    expect(conditionsCover(undefined, SAN_ELIJO, FROM, TO)).toBe(false);
  });
});
