import { describe, expect, it } from 'vitest';
import {
  BREAKS,
  CALIFORNIA_CAMS,
  camRewinds,
  nearestBreak,
  REWIND_LEAD_S,
  rewindWindowStart,
  startOfDayIn,
  SURFLINE_CAMS,
  surflineRewindUrl,
  surflineSlug,
  type BreakMatch,
} from '../src';

const LA = 'America/Los_Angeles';
const swamis = (): BreakMatch => {
  const b = BREAKS.find((x) => x[0] === "Swami's")!;
  return nearestBreak({ lat: b[3], lon: b[4] })!;
};
// Dec 15 2026, 2:00 pm in Encinitas (PST, UTC-8).
const DEC15_2PM = Date.UTC(2026, 11, 15, 22, 0, 0);

describe('surfline links', () => {
  it('slugs spot names the way Surfline does', () => {
    expect(surflineSlug("Swami's")).toBe('swami-s');
    expect(surflineSlug('Seal Beach Pier, Southside')).toBe('seal-beach-pier-southside');
    expect(surflineSlug('Pipeline')).toBe('pipeline');
  });

  it('builds a Surfline share link to a rewind', () => {
    expect(surflineRewindUrl("Swami's", '5842041f4e65fad6a77088b4', '5834a1203421b20545c4b590', DEC15_2PM)).toBe(
      'https://www.surfline.com/share/surf-report/swami-s/5842041f4e65fad6a77088b4/rewind' +
        '?currentTimestamp=1797372000000&camId=5834a1203421b20545c4b590',
    );
  });

  it('has the generated California cam list, plus Kaisers', () => {
    const ca = Object.keys(CALIFORNIA_CAMS);
    expect(ca).toHaveLength(132);
    expect(Object.values(CALIFORNIA_CAMS).reduce((n, s) => n + s.cams.length, 0)).toBe(277);
    for (const id of ca) expect(SURFLINE_CAMS[id]!.timeZone).toBe('America/Los_Angeles');
    expect(SURFLINE_CAMS['5842041f4e65fad6a7708b38']!.timeZone).toBe('Pacific/Honolulu');
    // Malibu First Point: 4 cams, its main cam first.
    expect(SURFLINE_CAMS['584204214e65fad6a7709b9f']!.cams.map((c) => c.id)).toEqual([
      '5a2039099c7bba001b256977',
      '649f9eff93dac4bf1090995a',
      '58349c1fe411dc743a5d52ad',
      '5a32cb64eb1f33000fe276a7',
    ]);
  });

  it('only lists cams for spots that exist in the break data', () => {
    const ids = new Set(BREAKS.map((b) => b[5]).filter(Boolean));
    for (const id of Object.keys(SURFLINE_CAMS)) expect(ids.has(id)).toBe(true);
  });
});

describe('rewind window', () => {
  it('finds local midnight across time zones and DST', () => {
    expect(startOfDayIn(DEC15_2PM, LA)).toBe(Date.UTC(2026, 11, 15, 8));
    // 11 pm Dec 15 in LA is already Dec 16 in UTC.
    expect(startOfDayIn(Date.UTC(2026, 11, 16, 7), LA)).toBe(Date.UTC(2026, 11, 15, 8));
    // Day after spring-forward (Mar 8 2026): midnight is PDT, UTC-7.
    expect(startOfDayIn(Date.UTC(2026, 2, 9, 20), LA)).toBe(Date.UTC(2026, 2, 9, 7));
    // Spring-forward day itself: midnight was still PST.
    expect(startOfDayIn(Date.UTC(2026, 2, 8, 20), LA)).toBe(Date.UTC(2026, 2, 8, 8));
  });

  it('opens at midnight four days before today, five days counting today', () => {
    const now = Date.UTC(2026, 11, 16, 1, 0); // Dec 15, 5 pm in LA
    expect(rewindWindowStart(now, LA)).toBe(Date.UTC(2026, 11, 11, 8)); // Dec 11, 00:00 PST
  });
});

describe('camRewinds', () => {
  const now = Date.UTC(2026, 11, 16, 1, 0); // Dec 15, 5 pm in LA

  it("links a wave at Swami's to both cams, a little before takeoff", () => {
    const links = camRewinds(swamis(), DEC15_2PM, now);
    expect(links.map((l) => l.cam.name)).toEqual(["Swami's", 'Action Cam']);
    expect(links[0]!.url).toContain(`currentTimestamp=${DEC15_2PM - REWIND_LEAD_S * 1000}`);
    expect(links[1]!.url).toContain('camId=60217e6509d50e645947efb6');
  });

  it('links a wave at Kaisers to its cam, in Hawaii time', () => {
    const b = BREAKS.find((x) => x[0] === 'Kaisers')!;
    const kaisers = nearestBreak({ lat: b[3], lon: b[4] })!;
    const wave = Date.UTC(2026, 11, 15, 23, 49); // Dec 15, 1:49 pm HST
    const links = camRewinds(kaisers, wave, now);
    expect(links).toHaveLength(1);
    expect(links[0]!.url).toBe(
      'https://www.surfline.com/share/surf-report/kaisers/5842041f4e65fad6a7708b38/rewind' +
        `?currentTimestamp=${wave - REWIND_LEAD_S * 1000}&camId=61a92bdd3af8291a1223ce51`,
    );
    // The window opens at midnight Hawaii time (UTC-10), not Pacific.
    expect(rewindWindowStart(now, 'Pacific/Honolulu')).toBe(Date.UTC(2026, 11, 11, 10));
  });

  it('has nothing once Surfline has dropped the footage', () => {
    expect(camRewinds(swamis(), Date.UTC(2026, 11, 11, 8, 0, 10), now)).toHaveLength(2);
    expect(camRewinds(swamis(), Date.UTC(2026, 11, 11, 7, 59), now)).toEqual([]);
    expect(camRewinds(swamis(), Date.UTC(2026, 10, 5, 20), now)).toEqual([]);
  });

  it('has nothing for future times, breaks without cams, or sessions only near a break', () => {
    expect(camRewinds(swamis(), now + 60_000, now)).toEqual([]);
    const noCam = nearestBreak({ lat: 41.9922, lon: -124.2115 })!; // Pelican State Beach
    expect(camRewinds(noCam, DEC15_2PM, now)).toEqual([]);
    expect(camRewinds({ ...swamis(), near: true }, DEC15_2PM, now)).toEqual([]);
    expect(camRewinds(undefined, DEC15_2PM, now)).toEqual([]);
  });
});
