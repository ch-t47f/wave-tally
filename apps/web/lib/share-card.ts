/**
 * Share images for Instagram, drawn on a canvas in the browser (nothing is uploaded).
 * Follows the ShareCard rules in the design system: fixed light-theme colours (cards don't
 * follow dark mode), flat exports, one wax-yellow highlight, Londrina caps for display type.
 */
import type { SessionAnalysis } from '@wave-tally/core';
import {
  distanceParts,
  fmtClock,
  fmtDate,
  fmtDistance,
  fmtDuration,
  fmtSpeed,
  hoursParts,
  secondsParts,
  speedParts,
  type Units,
} from './format';

export type Template = 'tally' | 'stats' | 'track' | 'receipt' | 'check' | 'news';
export type Format = 'story' | 'post' | 'square';

export const TEMPLATES: { id: Template; name: string; hint: string }[] = [
  { id: 'tally', name: 'Tally', hint: 'Count, tally marks and your best ride' },
  { id: 'stats', name: 'Stats', hint: 'Count and four key numbers' },
  { id: 'track', name: 'Track', hint: 'Your whole session drawn out' },
  { id: 'receipt', name: 'Receipt', hint: 'A till receipt with a line for every wave' },
  { id: 'check', name: 'Guest check', hint: 'Your session as a restaurant bill' },
  { id: 'news', name: 'Front page', hint: 'Your session as the day’s top story' },
];

export const FORMATS: { id: Format; name: string; ratio: string; w: number; h: number }[] = [
  { id: 'story', name: 'Story', ratio: '9:16', w: 1080, h: 1920 },
  { id: 'post', name: 'Post', ratio: '4:5', w: 1080, h: 1350 },
  { id: 'square', name: 'Square', ratio: '1:1', w: 1080, h: 1080 },
];

export const SHARE_URL = 'wavetally.the47thfloor.com';

type XY = [number, number];

/** Web Mercator in pixels at zoom 20 (x east, y south): true shapes and directions at surf-spot scale. */
const WORLD = 256 * 2 ** 20;
function mercator(lat: number, lon: number): XY {
  const s = Math.sin((Math.max(-85, Math.min(85, lat)) * Math.PI) / 180);
  return [((lon + 180) / 360) * WORLD, (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * WORLD];
}

export interface CardData {
  title: string;
  date: string;
  count: number;
  /** 0-based index of the best ride (longest by distance), if any. */
  best?: number;
  /** Whole session in local metres, screen orientation (x east, y south). */
  track: XY[];
  rides: XY[][];
  bestLine?: string;
  /** Estimated coast for the map illustration: unit vector toward the beach, and a point on the shoreline. */
  shore?: { dir: XY; at: XY };
  stats: { label: string; value: [string, string] }[];
  /** For the bill templates: every wave, and session totals as display strings. */
  waves: { n: number; time: string; dist: string }[];
  startMs: number;
  start: string;
  end: string;
  bill: {
    longest: string;
    longestN?: number;
    longestTime: string;
    fastestN?: number;
    topSpeed: string;
    riding: string;
    paddled: string;
    inWater: string;
    perHour: string;
  };
}

/**
 * Where the beach is, as the detector sees it: rides head shoreward (`shoreBearing`, or the rides'
 * mean heading), and the shoreline sits just past the furthest ride end (like the land trim in core).
 */
function estimateShore(a: SessionAnalysis, rides: XY[][]): CardData['shore'] {
  let bearing = a.shoreBearing;
  if (bearing === undefined && a.waves.length > 0) {
    const sx = a.waves.reduce((t, w) => t + Math.sin((w.bearing * Math.PI) / 180), 0);
    const sy = a.waves.reduce((t, w) => t + Math.cos((w.bearing * Math.PI) / 180), 0);
    if (Math.hypot(sx, sy) > 0.3 * a.waves.length) bearing = (Math.atan2(sx, sy) * 180) / Math.PI;
  }
  if (bearing === undefined) return undefined;
  const rad = (bearing * Math.PI) / 180;
  const dir: XY = [Math.sin(rad), -Math.cos(rad)]; // world y points south
  let best: XY | undefined;
  let far = -Infinity;
  for (const r of rides) {
    const end = r[r.length - 1];
    if (!end) continue;
    const along = end[0] * dir[0] + end[1] * dir[1];
    if (along > far) {
      far = along;
      best = end;
    }
  }
  if (!best) return undefined;
  const lat = a.samples[0]?.lat ?? 0;
  const perMetre = WORLD / (40_075_017 * Math.cos((lat * Math.PI) / 180));
  return { dir, at: [best[0] + dir[0] * 15 * perMetre, best[1] + dir[1] * 15 * perMetre] };
}

export function cardData(a: SessionAnalysis, title: string, units: Units): CardData {
  const { samples, waves, summary: s } = a;
  const project = (i: number): XY => mercator(samples[i]!.lat, samples[i]!.lon);
  const step = Math.max(1, Math.ceil(samples.length / 4000));
  const track: XY[] = [];
  // Only the time in the water: the walk to and from the car would shrink the surf zone.
  for (let i = 0; i < samples.length; i += step) {
    const t = samples[i]!.t;
    if (t >= s.waterStart && t <= s.waterEnd) track.push(project(i));
  }
  const rides = waves.map((w) => {
    const line: XY[] = [];
    for (let i = w.startIdx; i <= w.endIdx; i++) line.push(project(i));
    return line;
  });

  const wave = (i?: number) => (i ? waves[i - 1] : undefined);
  const longest = wave(s.longestWaveByDistance);
  const fastest = wave(s.fastestWave);
  const none: [string, string] = ['–', ''];

  return {
    title: title.trim(),
    date: fmtDate(s.start),
    count: s.waveCount,
    best: longest ? longest.index - 1 : undefined,
    shore: estimateShore(a, rides),
    track,
    rides,
    bestLine: longest && `Best ride ${fmtDistance(longest.distanceM, units)} · ${fmtSpeed(longest.maxSpeedMs, units)}`,
    waves: waves.map((w) => ({ n: w.index, time: fmtDuration(w.durationS), dist: fmtDistance(w.distanceM, units) })),
    startMs: s.start,
    start: fmtClock(s.start),
    end: fmtClock(s.end),
    bill: {
      longest: longest ? fmtDistance(longest.distanceM, units) : '–',
      longestN: longest?.index,
      longestTime: longest ? fmtDuration(longest.durationS) : '–',
      fastestN: fastest?.index,
      topSpeed: fastest ? fmtSpeed(fastest.maxSpeedMs, units) : '–',
      riding: fmtDuration(s.totalWaveTimeS),
      paddled: fmtDistance(s.paddleDistanceM, units),
      inWater: fmtDuration(s.inWaterS),
      perHour: s.wavesPerHour.toFixed(1),
    },
    stats: [
      { label: 'Longest ride', value: longest ? distanceParts(longest.distanceM, units) : none },
      { label: 'Top speed', value: fastest ? speedParts(fastest.maxSpeedMs, units) : none },
      { label: 'In the water', value: hoursParts(s.inWaterS) },
      { label: 'Riding time', value: secondsParts(s.totalWaveTimeS) },
    ],
  };
}

/** Colours, fonts and logos, read from the design tokens once per page. */
export interface CardKit {
  c: {
    glass: string;
    foam: string;
    surface: string;
    paper: string;
    ink: string;
    inkMuted: string;
    signal: string;
    onSignal: string;
  };
  font: { display: string; sans: string; mono: string };
  stamp: HTMLImageElement;
  stampReverse: HTMLImageElement;
}

async function loadImage(src: string) {
  const img = new Image();
  img.src = src;
  await img.decode();
  return img;
}

export async function loadKit(): Promise<CardKit> {
  // Share cards always use the light palette, whatever the page theme is.
  const probe = document.createElement('div');
  probe.setAttribute('data-theme', 'light');
  probe.hidden = true;
  document.body.append(probe);
  const cs = getComputedStyle(probe);
  const v = (name: string) => cs.getPropertyValue(name).trim();
  const c = {
    glass: v('--glass'),
    foam: v('--foam'),
    surface: v('--surface'),
    paper: v('--paper'),
    ink: v('--ink'),
    inkMuted: v('--ink-muted'),
    signal: v('--signal'),
    onSignal: v('--on-signal'),
  };
  const font = { display: v('--font-display'), sans: v('--font-sans'), mono: v('--font-mono') };
  probe.remove();

  await Promise.all([
    document.fonts.load(`900 100px ${font.display}`, 'WAVES0123456789'),
    document.fonts.load(`400 40px ${font.sans}`),
    document.fonts.load(`600 40px ${font.sans}`),
    document.fonts.load(`500 40px ${font.mono}`),
  ]);
  const [stamp, stampReverse] = await Promise.all([
    loadImage('/brand/wave-tally-stamp.svg'),
    loadImage('/brand/wave-tally-stamp-reverse.svg'),
  ]);
  return { c, font, stamp, stampReverse };
}

// ---------------------------------------------------------------------------------------------
// Drawing helpers. All coordinates are in output pixels (1080 wide).

const P = 88;
type Ctx = CanvasRenderingContext2D;

function font(ctx: Ctx, family: string, weight: number, size: number, tracking = 0) {
  ctx.font = `${weight} ${size}px ${family}`;
  if ('letterSpacing' in ctx) ctx.letterSpacing = `${tracking * size}px`;
}

function ellipsize(ctx: Ctx, text: string, maxW: number) {
  if (ctx.measureText(text).width <= maxW) return text;
  let t = text;
  while (t.length > 1 && ctx.measureText(`${t}…`).width > maxW) t = t.slice(0, -1);
  return `${t.trimEnd()}…`;
}

/** Mono caps label; returns nothing, draws at the baseline. */
function mono(
  ctx: Ctx,
  k: CardKit,
  text: string,
  x: number,
  y: number,
  size: number,
  colour: string,
  maxW: number,
  align: CanvasTextAlign = 'left',
) {
  font(ctx, k.font.mono, 500, size, 0.04);
  ctx.fillStyle = colour;
  ctx.textAlign = align;
  ctx.fillText(ellipsize(ctx, text.toUpperCase(), maxW), x, y);
  ctx.textAlign = 'left';
}

/** "14 WAVES": count in Londrina, the word at 45% on the same baseline. Shrinks to fit maxW. Returns cap height. */
function count(
  ctx: Ctx,
  k: CardKit,
  n: number,
  x: number,
  baseline: number,
  maxSize: number,
  maxW: number,
  colour: string,
) {
  const word = n === 1 ? 'WAVE' : 'WAVES';
  const measure = (size: number) => {
    font(ctx, k.font.display, 900, size, 0.01);
    const a = ctx.measureText(String(n)).width;
    font(ctx, k.font.display, 900, size * 0.45, 0.02);
    return a + size * 0.08 + ctx.measureText(word).width;
  };
  let size = maxSize;
  const w = measure(size);
  if (w > maxW) size = Math.floor((size * maxW) / w);
  ctx.fillStyle = colour;
  font(ctx, k.font.display, 900, size, 0.01);
  ctx.fillText(String(n), x, baseline);
  const nw = ctx.measureText(String(n)).width;
  font(ctx, k.font.display, 900, size * 0.45, 0.02);
  ctx.fillText(word, x + nw + size * 0.08, baseline);
  return size * 0.74;
}

/** Tally marks (four uprights and a wave-shaped fifth), wrapping into rows. Port of TallyMarks.tsx. */
function tallyLayout(n: number, size: number, maxW: number) {
  const w = size * 0.95;
  const gap = size * 0.25;
  const groups = Math.ceil(n / 5);
  const perRow = Math.max(1, Math.floor((maxW + gap) / (w + gap)));
  const rows = Math.ceil(groups / perRow);
  return { w, gap, perRow, rows, height: rows * size + (rows - 1) * size * 0.35 };
}

function tally(
  ctx: Ctx,
  n: number,
  x: number,
  y: number,
  size: number,
  maxW: number,
  highlight: number | undefined,
  colour: string,
  k: CardKit,
) {
  const { w, gap, perRow } = tallyLayout(n, size, maxW);
  const h = size;
  ctx.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const g = Math.floor(i / 5);
    const x0 = x + (g % perRow) * (w + gap);
    const y0 = y + Math.floor(g / perRow) * size * 1.35;
    const upright = i % 5 < 4;
    const sx = x0 + size * 0.12 + (i % 5) * size * 0.22;
    const path = new Path2D(
      upright
        ? `M${sx} ${y0 + h * 0.08} L${sx} ${y0 + h * 0.92}`
        : `M${x0} ${y0 + h * 0.72} C${x0 + w * 0.3} ${y0 + h * 0.4} ${x0 + w * 0.45} ${y0 + h * 0.85} ${x0 + w * 0.65} ${y0 + h * 0.5} S${x0 + w * 0.9} ${y0 + h * 0.25} ${x0 + w} ${y0 + h * 0.22}`,
    );
    if (i === highlight) {
      ctx.lineWidth = size * (upright ? 0.15 : 0.16);
      ctx.strokeStyle = k.c.onSignal;
      ctx.stroke(path);
    }
    ctx.lineWidth = size * (upright ? 0.08 : 0.09);
    ctx.strokeStyle = i === highlight ? k.c.signal : colour;
    ctx.stroke(path);
  }
}

/** Maps points into a box (keeping aspect), optionally rotated first. */
function fitter(points: XY[], box: { x: number; y: number; w: number; h: number }, pad: number, rotate = 0) {
  const cos = Math.cos(rotate);
  const sin = Math.sin(rotate);
  const rot = ([x, y]: XY): XY => [x * cos - y * sin, x * sin + y * cos];
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of points) {
    const [x, y] = rot(p);
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
    minY = Math.min(minY, y);
    maxY = Math.max(maxY, y);
  }
  const sw = maxX - minX || 1;
  const sh = maxY - minY || 1;
  const scale = Math.min((box.w - 2 * pad) / sw, (box.h - 2 * pad) / sh);
  const ox = box.x + (box.w - sw * scale) / 2;
  const oy = box.y + (box.h - sh * scale) / 2;
  const map = (p: XY): XY => {
    const [x, y] = rot(p);
    return [ox + (x - minX) * scale, oy + (y - minY) * scale];
  };
  return Object.assign(map, { scale, minX, minY, ox, oy });
}

function polyline(ctx: Ctx, pts: XY[], map: (p: XY) => XY) {
  ctx.beginPath();
  pts.forEach((p, i) => {
    const [x, y] = map(p);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
}

/** Best ride: wax yellow on an ink casing, with a cased end dot (RideTrack rules). */
function bestRide(ctx: Ctx, k: CardKit, pts: XY[], map: (p: XY) => XY, width: number) {
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  polyline(ctx, pts, map);
  ctx.strokeStyle = k.c.onSignal;
  ctx.lineWidth = width * 1.75;
  ctx.stroke();
  ctx.strokeStyle = k.c.signal;
  ctx.lineWidth = width;
  ctx.stroke();
  const last = pts[pts.length - 1];
  if (!last) return;
  const [x, y] = map(last);
  ctx.fillStyle = k.c.onSignal;
  ctx.beginPath();
  ctx.arc(x, y, width * 1.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = k.c.signal;
  ctx.beginPath();
  ctx.arc(x, y, width * 0.9, 0, Math.PI * 2);
  ctx.fill();
}

function stamp(ctx: Ctx, img: HTMLImageElement, size: number) {
  ctx.drawImage(img, P, P, size, size);
}

/** Stat cells: a rule on top, a mono label, a Londrina value with its unit at 55%. */
function statGrid(
  ctx: Ctx,
  k: CardKit,
  d: CardData,
  top: number,
  cols: number,
  cellH: number,
  valueSize: number,
  rule: string,
  label: string,
  value: string,
  n = d.stats.length,
) {
  const gap = 32;
  const cellW = (1080 - 2 * P - (cols - 1) * gap) / cols;
  d.stats.slice(0, n).forEach((s, i) => {
    const x = P + (i % cols) * (cellW + gap);
    const y = top + Math.floor(i / cols) * (cellH + 24);
    ctx.fillStyle = rule;
    ctx.fillRect(x, y, cellW, 4);
    mono(ctx, k, s.label, x, y + 48, 26, label, cellW);
    font(ctx, k.font.display, 900, valueSize, 0.01);
    ctx.fillStyle = value;
    ctx.fillText(s.value[0], x, y + cellH - 12);
    const vw = ctx.measureText(s.value[0]).width;
    if (s.value[1]) {
      font(ctx, k.font.display, 900, valueSize * 0.55, 0.02);
      ctx.fillText(s.value[1].toUpperCase(), x + vw + 8, y + cellH - 12);
    }
  });
  const rows = Math.ceil(n / cols);
  return rows * cellH + (rows - 1) * 24;
}

// ---------------------------------------------------------------------------------------------
// Templates

export function drawCard(ctx: Ctx, template: Template, format: Format, d: CardData, k: CardKit) {
  const { w: W, h: H } = FORMATS.find((f) => f.id === format)!;
  ctx.textBaseline = 'alphabetic';
  ctx.setLineDash([]);
  if (template === 'tally') drawTally(ctx, W, H, format, d, k);
  else if (template === 'stats') drawStats(ctx, W, H, format, d, k);
  else if (template === 'track') drawTrack(ctx, W, H, format, d, k);
  else if (template === 'receipt') drawReceipt(ctx, W, H, format, d, k);
  else if (template === 'check') drawCheck(ctx, W, H, format, d, k);
  else drawNews(ctx, W, H, format, d, k);
}

const TALLY_ROWS_MAX = 2;

/** Glass ground: stamp, date, the best ride, title, giant count, tally marks, best-ride line. */
function drawTally(ctx: Ctx, W: number, H: number, format: Format, d: CardData, k: CardKit) {
  const { glass, ink } = k.c;
  const inner = W - 2 * P;
  ctx.fillStyle = glass;
  ctx.fillRect(0, 0, W, H);
  const S = 148;
  stamp(ctx, k.stamp, S);
  mono(ctx, k, d.date, W - P, P + S / 2 + 12, 32, ink, inner - S - 40, 'right');

  let y = H - P;
  mono(ctx, k, SHARE_URL, P, y, 28, ink, inner);
  y -= 28 + 48;

  if (d.bestLine) {
    font(ctx, k.font.sans, 600, 40);
    ctx.fillStyle = ink;
    ctx.fillText(ellipsize(ctx, d.bestLine, inner), P, y);
    ctx.fillRect(P, y - 40 - 28, inner, 4);
    y -= 40 + 28 + 48;
  }

  const tSize = format === 'story' ? 96 : 76;
  const t = tallyLayout(d.count, tSize, inner);
  if (d.count > 0 && t.rows <= TALLY_ROWS_MAX) {
    tally(ctx, d.count, P, y - t.height, tSize, inner, d.best, ink, k);
    y -= t.height + 48;
  }

  const cap = count(ctx, k, d.count, P, y, format === 'story' ? 400 : format === 'post' ? 300 : 240, inner, ink);
  y -= cap + 40;

  if (d.title) {
    mono(ctx, k, d.title, P, y, 36, ink, inner);
    y -= 36 + 56;
  }

  const top = P + S + 64;
  const ride = d.best !== undefined ? d.rides[d.best] : undefined;
  if (ride && ride.length > 1 && y - top >= 140) {
    // Turn the ride so it runs left to right: a portrait of the wave, not a map.
    const a = ride[0]!;
    const b = ride[ride.length - 1]!;
    const angle = -Math.atan2(b[1] - a[1], b[0] - a[0]);
    const map = fitter(ride, { x: P, y: top, w: inner, h: y - top }, 40, angle);
    bestRide(ctx, k, ride, map, 18);
  }
}

/** Ink ground: reverse stamp, title, giant count, tally, a grid of four stats in glass. */
function drawStats(ctx: Ctx, W: number, H: number, format: Format, d: CardData, k: CardKit) {
  const { glass, foam, ink } = k.c;
  const inner = W - 2 * P;
  ctx.fillStyle = ink;
  ctx.fillRect(0, 0, W, H);
  const S = 148;
  stamp(ctx, k.stampReverse, S);
  mono(ctx, k, d.date, W - P, P + S / 2 + 12, 32, glass, inner - S - 40, 'right');

  let y = H - P;
  mono(ctx, k, SHARE_URL, P, y, 28, glass, inner);
  y -= 28 + 64;

  const cols = format === 'square' ? 4 : 2;
  const cellH = format === 'square' ? 140 : 180;
  const valueSize = format === 'square' ? 64 : 100;
  const rows = Math.ceil(d.stats.length / cols);
  const gridH = rows * cellH + (rows - 1) * 24;
  statGrid(ctx, k, d, y - gridH, cols, cellH, valueSize, glass, glass, foam);
  y -= gridH + 64;

  const tSize = format === 'story' ? 96 : 72;
  const t = tallyLayout(d.count, tSize, inner);
  if (d.count > 0 && t.rows <= TALLY_ROWS_MAX) {
    tally(ctx, d.count, P, y - t.height, tSize, inner, d.best, foam, k);
    y -= t.height + 48;
  }

  const cap = count(ctx, k, d.count, P, y, format === 'story' ? 400 : format === 'post' ? 280 : 220, inner, foam);
  y -= cap + 40;
  if (d.title) mono(ctx, k, d.title, P, y, 36, glass, inner);
}

/** The session from above: paddling dashed, rides in ink, the best ride in wax yellow (RideTrack rules). */
function trackMap(
  ctx: Ctx,
  k: CardKit,
  d: CardData,
  box: { x: number; y: number; w: number; h: number },
  scale = 1,
  radius = 12,
) {
  const { surface, ink } = k.c;
  const frame = () => {
    ctx.beginPath();
    ctx.roundRect(box.x, box.y, box.w, box.h, radius);
  };
  ctx.save();
  frame();
  ctx.fillStyle = surface;
  ctx.fill();
  ctx.clip();

  // Fit the track plus a strip of beach, so the coast sits inside the frame.
  const fitPts = d.track.slice();
  if (d.shore && d.track.length >= 2) {
    const [ux, uy] = d.shore.dir;
    const along = d.track.map((p) => p[0] * ux + p[1] * uy);
    const extent = Math.max(...along) - Math.min(...along);
    fitPts.push([d.shore.at[0] + ux * extent * 0.3, d.shore.at[1] + uy * extent * 0.3]);
  }
  const map = d.track.length >= 2 ? fitter(fitPts, box, 64 * scale) : undefined;
  if (map) {
    topo(ctx, k, d, map, box, scale);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    // Whole session: ink at 40%, dashed (paddling).
    polyline(ctx, d.track, map);
    ctx.globalAlpha = 0.45;
    ctx.setLineDash([8 * scale, 12 * scale]);
    ctx.lineWidth = 3 * scale;
    ctx.strokeStyle = ink;
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.setLineDash([]);
    // Rides in ink, the best ride last and on top.
    d.rides.forEach((r, i) => {
      if (i === d.best) return;
      polyline(ctx, r, map);
      ctx.lineWidth = 8 * scale;
      ctx.stroke();
    });
    const best = d.best !== undefined ? d.rides[d.best] : undefined;
    if (best) bestRide(ctx, k, best, map, 12 * scale);
  }
  ctx.restore();

  frame();
  ctx.lineWidth = 4 * scale;
  ctx.strokeStyle = ink;
  ctx.stroke();
  if (map) mono(ctx, k, 'N ↑', box.x + box.w - 28 * scale, box.y + 52 * scale, 26 * scale, ink, 120, 'right');
}

/** Small seeded random numbers, so a session's illustration is the same every time. */
function rng(seed: number) {
  let r = Math.abs(Math.floor(seed)) % 2147483647 || 1;
  return () => (r = (r * 48271) % 2147483647) / 2147483647;
}

/** A gentle hand-drawn wobble: a few sine waves with random phases. */
function wobble(rand: () => number, amp: number) {
  // Broad meanders carry most of the movement; the short ones just roughen the pen line.
  const parts = [
    [420, 1.5],
    [170, 0.6],
    [55, 0.18],
  ].map(([wl, k]) => ({ f: (Math.PI * 2) / wl!, p: rand() * Math.PI * 2, a: amp * k! }));
  return (s: number) => parts.reduce((t, w) => t + Math.sin(s * w.f + w.p) * w.a, 0);
}

/**
 * Hand-drawn topographic illustration under the track: land in glass at 55% with stippled sand at
 * the shoreline, and depth-style contour lines parallel to the shore, spreading out offshore. It is
 * drawn from the estimated shoreline, not from survey data, so it carries no depth numbers.
 */
function topo(
  ctx: Ctx,
  k: CardKit,
  d: CardData,
  map: ReturnType<typeof fitter>,
  box: { x: number; y: number; w: number; h: number },
  scale: number,
) {
  const { glass, ink } = k.c;
  const rand = rng(d.startMs / 1000);
  const diag = Math.hypot(box.w, box.h);
  const cx = box.x + box.w / 2;
  const cy = box.y + box.h / 2;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const sketch = (pts: XY[], width: number, alpha: number) => {
    // Two light passes, slightly apart, read as pencil rather than vector.
    for (const [dx, dy, a] of [
      [0, 0, alpha],
      [0.8 * scale, 0.6 * scale, alpha * 0.45],
    ] as const) {
      ctx.beginPath();
      pts.forEach(([x, y], i) => (i ? ctx.lineTo(x + dx, y + dy) : ctx.moveTo(x + dx, y + dy)));
      ctx.globalAlpha = a;
      ctx.lineWidth = width;
      ctx.strokeStyle = ink;
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  };

  if (!d.shore) {
    // No clear shore: rings around the session, like a contour map of a reef.
    const c = map([
      d.track.reduce((t, p) => t + p[0], 0) / d.track.length,
      d.track.reduce((t, p) => t + p[1], 0) / d.track.length,
    ]);
    for (let i = 1; ; i++) {
      const r = 34 * scale * i ** 1.25;
      if (r > diag) break;
      const w = wobble(rand, Math.min(7, 2 + i * 0.6) * scale);
      const pts: XY[] = [];
      for (let a = 0; a <= Math.PI * 2 + 0.01; a += 0.05)
        pts.push([c[0] + Math.cos(a) * (r + w(a * r)), c[1] + Math.sin(a) * (r + w(a * r))]);
      sketch(pts, (i % 4 === 0 ? 2.4 : 1.4) * scale, 0.28);
    }
    ctx.restore();
    return;
  }

  const [ux, uy] = d.shore.dir; // toward the beach, same in canvas space (no rotation)
  const [tx, ty] = [-uy, ux]; // along the beach
  const [sx, sy] = map(d.shore.at);
  // Shift the reference so lines are centred on the box, then run them across its full diagonal.
  const along0 = (cx - sx) * tx + (cy - sy) * ty;
  const line = (offset: number, w: (s: number) => number): XY[] => {
    const pts: XY[] = [];
    for (let s = along0 - diag; s <= along0 + diag; s += 10 * scale) {
      const o = offset + w(s);
      pts.push([sx + tx * s - ux * o, sy + ty * s - uy * o]);
    }
    return pts;
  };

  // Land: past the shoreline, glass at 55%.
  const coastWobble = wobble(rand, 9 * scale);
  const coast = line(0, coastWobble);
  ctx.beginPath();
  coast.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.lineTo(coast[coast.length - 1]![0] + ux * diag * 2, coast[coast.length - 1]![1] + uy * diag * 2);
  ctx.lineTo(coast[0]![0] + ux * diag * 2, coast[0]![1] + uy * diag * 2);
  ctx.closePath();
  ctx.globalAlpha = 0.55;
  ctx.fillStyle = glass;
  ctx.fill();
  ctx.globalAlpha = 1;

  // Sand: stipple just above the waterline, thinning inland.
  ctx.fillStyle = ink;
  for (let i = 0; i < 700; i++) {
    const s = along0 - diag + rand() * diag * 2;
    const depth = -Math.log(1 - rand() * 0.98) * 18 * scale;
    const o = coastWobble(s) - 3 * scale - depth;
    const x = sx + tx * s - ux * o;
    const y = sy + ty * s - uy * o;
    if (x < box.x || x > box.x + box.w || y < box.y || y > box.y + box.h) continue;
    ctx.globalAlpha = 0.18 + rand() * 0.2;
    ctx.beginPath();
    ctx.arc(x, y, (0.9 + rand() * 0.9) * scale, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Inland hachures: short strokes along the shore, a sketched dune line.
  const dune = wobble(rand, 10 * scale);
  for (let s = along0 - diag; s < along0 + diag; s += (14 + rand() * 18) * scale) {
    const o = coastWobble(s) - (70 + dune(s)) * scale;
    const len = (6 + rand() * 8) * scale;
    const x = sx + tx * s - ux * o;
    const y = sy + ty * s - uy * o;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + ux * len + tx * len * 0.3, y + uy * len + ty * len * 0.3);
    ctx.globalAlpha = 0.3;
    ctx.lineWidth = 1.4 * scale;
    ctx.strokeStyle = ink;
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // Shoreline, then contours seaward, closer near the beach and wider offshore.
  sketch(coast, 2.6 * scale, 0.75);
  for (let i = 1; ; i++) {
    const offset = 26 * scale * i ** 1.3;
    if (offset > diag) break;
    sketch(line(offset, wobble(rand, Math.min(16, 4 + i * 1.5) * scale)), (i % 4 === 0 ? 2.2 : 1.3) * scale, 0.32);
  }
  ctx.restore();
}

/** Foam ground: the whole session drawn out, rides in ink, the best ride in wax yellow. */
function drawTrack(ctx: Ctx, W: number, H: number, format: Format, d: CardData, k: CardKit) {
  const { foam, ink } = k.c;
  const inner = W - 2 * P;
  ctx.fillStyle = foam;
  ctx.fillRect(0, 0, W, H);
  const S = 128;
  stamp(ctx, k.stamp, S);
  const tx = P + S + 32;
  const titleW = W - P - tx;
  const titleText = (d.title || 'Surf session').toUpperCase();
  let titleSize = 76;
  font(ctx, k.font.display, 900, titleSize, 0.02);
  const tw = ctx.measureText(titleText).width;
  if (tw > titleW) titleSize = Math.max(44, Math.floor((titleSize * titleW) / tw));
  font(ctx, k.font.display, 900, titleSize, 0.02);
  ctx.fillStyle = ink;
  ctx.fillText(ellipsize(ctx, titleText, titleW), tx, P + 66);
  mono(ctx, k, d.date, tx, P + S - 12, 30, ink, titleW);

  let y = H - P;
  mono(ctx, k, SHARE_URL, P, y, 28, ink, inner);
  y -= 28 + 64;

  const cellH = 140;
  statGrid(ctx, k, d, y - cellH, 3, cellH, format === 'square' ? 60 : 72, ink, ink, ink, 3);
  y -= cellH + 56;

  const cap = count(ctx, k, d.count, P, y, format === 'story' ? 260 : format === 'post' ? 200 : 150, inner, ink);
  y -= cap + 48;

  const box = { x: P, y: P + S + 48, w: inner, h: y - (P + S + 48) };
  if (box.h < 160) return;
  trackMap(ctx, k, d, box);
}

// ---------------------------------------------------------------------------------------------
// Bill templates

interface Row {
  h: number;
  draw: (top: number) => void;
}

/** Paper with zigzag torn edges top and bottom, like a till roll. */
function tornPaper(ctx: Ctx, x: number, y: number, w: number, h: number, tooth: number, fill: string) {
  const n = Math.max(2, Math.round(w / (tooth * 2)));
  const step = w / n;
  ctx.beginPath();
  ctx.moveTo(x, y + tooth);
  for (let i = 0; i < n; i++) {
    ctx.lineTo(x + i * step + step / 2, y);
    ctx.lineTo(x + (i + 1) * step, y + tooth);
  }
  ctx.lineTo(x + w, y + h - tooth);
  for (let i = n; i > 0; i--) {
    ctx.lineTo(x + i * step - step / 2, y + h);
    ctx.lineTo(x + (i - 1) * step, y + h - tooth);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

/** A barcode that is always the same for the same session. */
function barcode(ctx: Ctx, x: number, y: number, w: number, h: number, seed: number, colour: string) {
  let r = Math.abs(Math.floor(seed / 1000)) % 2147483647 || 1;
  const rand = () => (r = (r * 48271) % 2147483647) / 2147483647;
  ctx.fillStyle = colour;
  let cx = x;
  let bar = true;
  while (cx < x + w) {
    const bw = Math.min(x + w - cx, 3 + Math.floor(rand() * 4) * 3);
    if (bar) ctx.fillRect(cx, y, bw, h);
    cx += bw;
    bar = !bar;
  }
}

function dashedRule(ctx: Ctx, x: number, y: number, w: number, colour: string, width = 3) {
  ctx.save();
  ctx.strokeStyle = colour;
  ctx.lineWidth = width;
  ctx.setLineDash([10, 8]);
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + w, y);
  ctx.stroke();
  ctx.restore();
}

/** Till receipt on a glass ground: one line per wave, best ride highlighted, totals, barcode. */
function drawReceipt(ctx: Ctx, W: number, H: number, format: Format, d: CardData, k: CardKit) {
  const { glass, paper, ink, inkMuted, signal } = k.c;
  ctx.fillStyle = glass;
  ctx.fillRect(0, 0, W, H);

  const z = format === 'square' ? 0.78 : 1;
  const pw = format === 'square' ? 700 : 800;
  const px = (W - pw) / 2;
  const pad = 52 * z;
  const tx = px + pad;
  const tw = pw - 2 * pad;
  const fs = 30 * z;
  const rowH = 46 * z;
  const tooth = 14;

  const text = (t: string, x: number, y: number, align: CanvasTextAlign = 'left', size = fs, colour = ink) => {
    font(ctx, k.font.mono, 500, size, 0.02);
    ctx.fillStyle = colour;
    ctx.textAlign = align;
    ctx.fillText(t, x, y);
    ctx.textAlign = 'left';
  };
  const pair =
    (l: string, r: string, size = fs) =>
    (top: number) => {
      const base = top + rowH * 0.7 * (size / fs);
      font(ctx, k.font.mono, 500, size, 0.02);
      const rw = ctx.measureText(r).width;
      text(ellipsize(ctx, l, tw - rw - 24), tx, base, 'left', size);
      text(r, tx + tw, base, 'right', size);
    };
  const centre =
    (t: string, colour = ink) =>
    (top: number) => {
      font(ctx, k.font.mono, 500, fs, 0.02);
      text(ellipsize(ctx, t, tw), tx + tw / 2, top + rowH * 0.7, 'center', fs, colour);
    };
  const rule = (h = 32 * z): Row => ({ h, draw: (top) => dashedRule(ctx, tx, top + h / 2, tw, ink) });

  const head: Row[] = [];
  const logo = 104 * z;
  // Square is short: drop the logo, subtotals and sign-off so the waves themselves fit.
  const roomy = format !== 'square';
  if (roomy)
    head.push({ h: logo + 20 * z, draw: (top) => ctx.drawImage(k.stamp, tx + tw / 2 - logo / 2, top, logo, logo) });
  head.push({
    h: 76 * z,
    draw: (top) => {
      font(ctx, k.font.display, 900, 64 * z, 0.03);
      ctx.fillStyle = ink;
      ctx.textAlign = 'center';
      ctx.fillText('WAVE TALLY', tx + tw / 2, top + 60 * z);
      ctx.textAlign = 'left';
    },
  });
  if (d.title) head.push({ h: rowH, draw: centre(d.title.toUpperCase()) });
  head.push({ h: rowH, draw: centre(`${d.date} · ${d.start}`.toUpperCase(), inkMuted) });
  head.push(rule());
  head.push({
    h: rowH,
    draw: (top) => {
      const base = top + rowH * 0.7;
      text('ITEM', tx, base, 'left', fs, inkMuted);
      text('TIME', tx + tw * 0.58, base, 'right', fs, inkMuted);
      text('DIST', tx + tw, base, 'right', fs, inkMuted);
    },
  });

  const tail: Row[] = [];
  if (roomy) {
    tail.push(rule());
    tail.push({ h: rowH, draw: pair('RIDING TIME', d.bill.riding) });
    tail.push({ h: rowH, draw: pair('PADDLED', d.bill.paddled) });
    tail.push({ h: rowH, draw: pair('TOP SPEED', d.bill.topSpeed) });
    tail.push({ h: rowH, draw: pair('IN THE WATER', d.bill.inWater) });
  }
  tail.push({
    h: 20 * z,
    draw: (top) => {
      ctx.fillStyle = ink;
      ctx.fillRect(tx, top + 6 * z, tw, 3);
      ctx.fillRect(tx, top + 14 * z, tw, 3);
    },
  });
  const totalSize = 52 * z;
  tail.push({
    h: 84 * z,
    draw: (top) => {
      const base = top + 66 * z;
      text('TOTAL', tx, base, 'left', totalSize);
      text(`${d.count} ${d.count === 1 ? 'WAVE' : 'WAVES'}`, tx + tw, base, 'right', totalSize);
    },
  });
  tail.push(rule());
  tail.push({ h: rowH, draw: centre('THANK YOU FOR SURFING') });
  if (roomy) tail.push({ h: rowH, draw: centre('PLEASE COME AGAIN', inkMuted) });
  const bh = 84 * z;
  tail.push({ h: bh + 16 * z, draw: (top) => barcode(ctx, tx + tw * 0.1, top + 12 * z, tw * 0.8, bh, d.startMs, ink) });
  tail.push({ h: rowH, draw: centre(SHARE_URL.toUpperCase(), inkMuted) });

  const sum = (rows: Row[]) => rows.reduce((a, r) => a + r.h, 0);
  const vpad = pad + tooth;
  const maxPaper = H - 2 * (format === 'story' ? 64 : 40);
  const room = maxPaper - 2 * vpad - sum(head) - sum(tail);
  // Squeeze item lines (down to 36px) before dropping waves off the slip.
  const itemH = d.waves.length ? Math.min(rowH, Math.max(36 * z, room / d.waves.length)) : rowH;
  const fits = Math.max(1, Math.floor(room / itemH));

  const items: Row[] = [];
  const waveRow = (w: CardData['waves'][number]): Row => ({
    h: itemH,
    draw: (top) => {
      if (w.n - 1 === d.best) {
        ctx.fillStyle = signal;
        ctx.fillRect(tx - 12, top + 3 * z, tw + 24, itemH - 6 * z);
      }
      const base = top + itemH * 0.5 + fs * 0.36;
      text(`WAVE ${String(w.n).padStart(2, '0')}${w.n - 1 === d.best ? ' ★' : ''}`, tx, base);
      text(w.time, tx + tw * 0.58, base, 'right');
      text(w.dist, tx + tw, base, 'right');
    },
  });
  if (d.waves.length === 0) items.push({ h: rowH, draw: centre('NO RIDES COUNTED', inkMuted) });
  else if (d.waves.length <= fits) d.waves.forEach((w) => items.push(waveRow(w)));
  else {
    // Too many to list: keep the session order, but make sure the best ride is on the slip.
    const keep = new Set(d.waves.slice(0, fits - 1).map((w) => w.n));
    if (d.best !== undefined && !keep.has(d.best + 1)) {
      keep.delete(Math.max(...keep));
      keep.add(d.best + 1);
    }
    d.waves.filter((w) => keep.has(w.n)).forEach((w) => items.push(waveRow(w)));
    items.push({ h: rowH, draw: centre(`+ ${d.waves.length - keep.size} MORE WAVES`, inkMuted) });
  }

  const rows = [...head, ...items, ...tail];
  const ph = sum(rows) + 2 * vpad;
  const py = (H - ph) / 2;
  tornPaper(ctx, px, py, pw, ph, tooth, paper);
  let y = py + vpad;
  for (const r of rows) {
    r.draw(y);
    y += r.h;
  }
}

/** Restaurant guest check on an ink ground: header band, ruled item lines, a wax-yellow total box. */
function drawCheck(ctx: Ctx, W: number, H: number, format: Format, d: CardData, k: CardKit) {
  const { glass, paper, ink, inkMuted, signal } = k.c;
  ctx.fillStyle = ink;
  ctx.fillRect(0, 0, W, H);

  const margin = format === 'story' ? 110 : 64;
  const pw = W - 2 * margin;
  const ph = H - 2 * margin - (format === 'story' ? 120 : 0);
  ctx.save();
  ctx.translate(W / 2, H / 2);
  ctx.rotate((-1.5 * Math.PI) / 180);
  ctx.translate(-pw / 2, -ph / 2);

  const pad = 44;
  const inner = pw - 2 * pad;
  ctx.fillStyle = paper;
  ctx.fillRect(0, 0, pw, ph);

  // Header band.
  const band = 136;
  ctx.fillStyle = glass;
  ctx.fillRect(0, 0, pw, band);
  ctx.fillStyle = ink;
  ctx.fillRect(0, band - 4, pw, 4);
  font(ctx, k.font.display, 900, 76, 0.03);
  ctx.fillText('GUEST CHECK', pad, 96);
  const logo = 92;
  ctx.drawImage(k.stamp, pw - pad - logo, (band - logo) / 2 - 2, logo, logo);

  // Date / spot / in / out boxes.
  const date = new Date(d.startMs);
  const cells: [string, string, number][] = [
    ['DATE', date.toLocaleDateString(undefined, { day: '2-digit', month: 'short' }).toUpperCase(), 0.2],
    ['SPOT', (d.title || '—').toUpperCase(), 0.36],
    ['IN', d.start, 0.22],
    ['OUT', d.end, 0.22],
  ];
  const infoTop = band + 24;
  const infoH = 104;
  let cx = pad;
  cells.forEach(([label, value, frac], i) => {
    const cw = inner * frac;
    if (i > 0) {
      ctx.fillStyle = ink;
      ctx.fillRect(cx - 2, infoTop, 2, infoH);
    }
    mono(ctx, k, label, cx + 16, infoTop + 34, 22, inkMuted, cw - 24);
    // Shrink to fit (times like "07:11 AM" vary by locale), then truncate.
    let size = 34;
    font(ctx, k.font.sans, 600, size);
    while (size > 24 && ctx.measureText(value).width > cw - 28) font(ctx, k.font.sans, 600, --size);
    ctx.fillStyle = ink;
    ctx.fillText(ellipsize(ctx, value, cw - 28), cx + 16, infoTop + 84);
    cx += cw;
  });
  ctx.fillStyle = ink;
  ctx.fillRect(pad, infoTop + infoH + 16, inner, 4);

  // Item lines.
  const totalH = format === 'square' ? 140 : 170;
  const footH = 70;
  const tableTop = infoTop + infoH + 36;
  const tableBottom = ph - pad - totalH - footH;
  const rowH = format === 'square' ? 58 : 70;
  const qtyW = inner * 0.16;
  const amtX = pad + inner;
  mono(ctx, k, 'QTY', pad + 8, tableTop + 32, 22, inkMuted, qtyW);
  mono(ctx, k, 'DESCRIPTION', pad + qtyW + 16, tableTop + 32, 22, inkMuted, inner * 0.5);
  mono(ctx, k, 'AMOUNT', amtX - 8, tableTop + 32, 22, inkMuted, inner * 0.3, 'right');
  const linesTop = tableTop + 48;
  const lineCount = Math.max(0, Math.floor((tableBottom - linesTop) / rowH));
  ctx.fillStyle = glass;
  for (let i = 1; i <= lineCount; i++) ctx.fillRect(pad, linesTop + i * rowH, inner, 3);
  ctx.fillRect(pad + qtyW, tableTop, 3, linesTop + lineCount * rowH - tableTop);

  const items: [string, string, string][] = [
    [String(d.count), d.count === 1 ? 'Wave caught' : 'Waves caught', `${d.bill.perHour} /h`],
    ['1', d.bill.longestN ? `Longest ride (wave ${d.bill.longestN})` : 'Longest ride', d.bill.longest],
    ['1', 'Top speed', d.bill.topSpeed],
    ['', 'Riding time', d.bill.riding],
    ['', 'Paddling', d.bill.paddled],
    ['', 'Time in the water', d.bill.inWater],
  ];
  items.slice(0, lineCount).forEach(([qty, desc, amt], i) => {
    const base = linesTop + (i + 1) * rowH - 18;
    font(ctx, k.font.sans, 600, format === 'square' ? 30 : 34);
    ctx.fillStyle = ink;
    ctx.textAlign = 'center';
    ctx.fillText(qty, pad + qtyW / 2, base);
    ctx.textAlign = 'right';
    const aw = ctx.measureText(amt).width;
    ctx.fillText(amt, amtX - 8, base);
    ctx.textAlign = 'left';
    ctx.fillText(ellipsize(ctx, desc, inner - qtyW - aw - 56), pad + qtyW + 16, base);
  });

  // Total box: the one wax-yellow highlight.
  const boxTop = ph - pad - footH - totalH + 16;
  const boxH = totalH - 16;
  ctx.fillStyle = signal;
  ctx.fillRect(pad, boxTop, inner, boxH);
  ctx.lineWidth = 4;
  ctx.strokeStyle = ink;
  ctx.strokeRect(pad, boxTop, inner, boxH);
  mono(ctx, k, 'TOTAL', pad + 24, boxTop + boxH / 2 + 12, 34, ink, 200);
  font(ctx, k.font.display, 900, boxH * 0.62, 0.02);
  ctx.fillStyle = ink;
  ctx.textAlign = 'right';
  ctx.fillText(`${d.count} ${d.count === 1 ? 'WAVE' : 'WAVES'}`, pad + inner - 24, boxTop + boxH * 0.76);
  ctx.textAlign = 'left';

  mono(ctx, k, `Thank you · ${SHARE_URL}`, pw / 2, ph - pad - 12, 24, inkMuted, inner, 'center');
  ctx.restore();

  if (format === 'story') mono(ctx, k, 'Paid in full', W / 2, H - 92, 30, glass, W - 2 * P, 'center');
}

// ---------------------------------------------------------------------------------------------
// Newspaper front page

function wrapLines(ctx: Ctx, text: string, maxW: number) {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(/\s+/)) {
    const next = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(next).width > maxW) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

/** The story, written from the numbers. Dry newspaper voice, no exclamation marks. */
function article(d: CardData) {
  const when = new Date(d.startMs);
  const day = when.toLocaleDateString(undefined, { weekday: 'long' });
  const hour = when.getHours();
  const part = hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : 'evening';
  const place = d.title || 'A local break';
  const b = d.bill;
  const paras = [
    d.count > 0
      ? `${place.toUpperCase()} — A surfer logged ${d.count} ${d.count === 1 ? 'wave' : 'waves'} in ${b.inWater} in the water on ${day} ${part}, according to GPS records analysed by Wave Tally.`
      : `${place.toUpperCase()} — A surfer spent ${b.inWater} in the water on ${day} ${part} without a single ride being counted, according to GPS records analysed by Wave Tally.`,
  ];
  if (b.longestN) {
    paras.push(
      `The longest ride of the session, wave ${b.longestN}, ran ${b.longest} in ${b.longestTime}.` +
        (b.fastestN ? ` Wave ${b.fastestN} was the quickest, topping out at ${b.topSpeed}.` : ''),
    );
    paras.push(
      `In all, ${b.riding} was spent riding and ${b.paddled} paddling between sets, a rate of ${b.perHour} waves an hour.`,
    );
  } else {
    paras.push(
      `Records show ${b.paddled} of paddling. Sources close to the surfer described the conditions as “a bit flat”.`,
    );
  }
  paras.push('The ocean was not available for comment.');
  return paras;
}

/** Newsprint ground: masthead, headline, the session as the front-page photo, a story and a numbers box. */
function drawNews(ctx: Ctx, W: number, H: number, format: Format, d: CardData, k: CardKit) {
  const { surface, ink, inkMuted } = k.c;
  const M = 64;
  const inner = W - 2 * M;
  ctx.fillStyle = surface;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = ink;
  const rule = (y: number, h = 2) => {
    ctx.fillStyle = ink;
    ctx.fillRect(M, y, inner, h);
  };
  const sq = format === 'square';
  let y = M;

  // Masthead with ears: the stamp on the left, the edition on the right.
  rule(y);
  y += 16;
  const mh = sq ? 84 : format === 'post' ? 104 : 120;
  const ear = mh * 0.8;
  ctx.drawImage(k.stamp, M, y + (mh - ear) / 2, ear, ear);
  const earW = 180;
  mono(ctx, k, 'Late edition', W - M, y + mh / 2 - 4, 18, ink, earW, 'right');
  mono(ctx, k, d.start, W - M, y + mh / 2 + 22, 18, inkMuted, earW, 'right');
  let ms = mh;
  font(ctx, k.font.display, 900, ms, 0.02);
  const mw = ctx.measureText('THE WAVE TALLY').width;
  const room = inner - 2 * (earW + 20);
  if (mw > room) ms = Math.floor((ms * room) / mw);
  font(ctx, k.font.display, 900, ms, 0.02);
  ctx.fillStyle = ink;
  ctx.textAlign = 'center';
  ctx.fillText('THE WAVE TALLY', W / 2, y + mh / 2 + ms * 0.36);
  ctx.textAlign = 'left';
  y += mh + 10;
  rule(y);
  y += 12;

  // Dateline.
  const doy = Math.floor((d.startMs - new Date(new Date(d.startMs).getFullYear(), 0, 0).getTime()) / 86_400_000);
  const dl = y + 22;
  mono(ctx, k, `Vol. ${new Date(d.startMs).getFullYear()} · No. ${doy}`, M, dl, 19, ink, inner / 3);
  mono(ctx, k, d.date, W / 2, dl, 19, ink, inner / 3, 'center');
  mono(ctx, k, 'Free', W - M, dl, 19, ink, inner / 3, 'right');
  y += 36;
  rule(y, 5);
  rule(y + 9, 2);
  y += 11 + (sq ? 22 : 30);

  // Kicker, headline, subhead.
  mono(ctx, k, `Surf report · ${d.title || 'Local break'}`, M, y + 20, 22, inkMuted, inner);
  y += 20 + (sq ? 14 : 20);
  const head =
    d.count === 0
      ? 'NO WAVES COUNTED IN DRAWN-OUT SESSION'
      : `LOCAL SURFER CATCHES ${d.count === 1 ? 'ONE WAVE' : `${d.count} WAVES`}`;
  let hs = sq ? 104 : format === 'post' ? 124 : 148;
  let lines: string[] = [];
  for (; hs > 48; hs -= 4) {
    font(ctx, k.font.display, 900, hs, 0.01);
    lines = wrapLines(ctx, head, inner);
    if (lines.length <= 2 && lines.every((l) => ctx.measureText(l).width <= inner)) break;
  }
  ctx.fillStyle = ink;
  lines.forEach((l, i) => ctx.fillText(l, M, y + hs * 0.78 + i * hs * 0.9));
  y += lines.length * hs * 0.9 + (sq ? 12 : 20);

  if (d.bill.longestN) {
    const ss = sq ? 28 : 34;
    font(ctx, k.font.sans, 600, ss);
    ctx.fillStyle = ink;
    const sub = `Longest ride runs ${d.bill.longest} as top speed hits ${d.bill.topSpeed}`;
    const sl = wrapLines(ctx, sub, inner).slice(0, 2);
    sl.forEach((l, i) => ctx.fillText(l, M, y + ss + i * ss * 1.25));
    y += sl.length * ss * 1.25 + (sq ? 18 : 26);
  }
  rule(y);
  y += sq ? 22 : 28;

  // Footer.
  const footY = H - M;
  rule(footY - 40);
  mono(ctx, k, `Continued at ${SHARE_URL}`, W / 2, footY, 20, ink, inner, 'center');
  const bottom = footY - 40 - (sq ? 22 : 28);

  // Front-page photo: the session from above, with a caption.
  const capH = 34;
  const photo = (x: number, top: number, w: number, h: number) => {
    trackMap(ctx, k, d, { x, y: top, w, h: h - capH }, 0.75, 0);
    font(ctx, k.font.sans, 400, 19);
    ctx.fillStyle = inkMuted;
    const cap = d.bill.longestN
      ? `The session from above. Wave ${d.bill.longestN}, the longest of the day, in yellow.`
      : 'The session from above.';
    ctx.fillText(ellipsize(ctx, cap, w), x, top + h - 8);
  };

  // By the numbers: label in mono, value in Londrina, rules between.
  const numbers = (x: number, top: number, w: number, h: number) => {
    font(ctx, k.font.display, 900, 32, 0.02);
    ctx.fillStyle = ink;
    ctx.fillText('BY THE NUMBERS', x, top + 28);
    ctx.fillRect(x, top + 42, w, 5);
    const items: [string, string][] = [
      ['Waves', String(d.count)],
      ['Longest ride', d.bill.longest],
      ['Top speed', d.bill.topSpeed],
      ['In the water', d.bill.inWater],
      ['Paddled', d.bill.paddled],
      ['Waves an hour', d.bill.perHour],
    ];
    const ih = 86;
    let iy = top + 50;
    for (const [label, value] of items) {
      if (iy + ih > top + h) break;
      mono(ctx, k, label, x, iy + 28, 17, inkMuted, w);
      font(ctx, k.font.display, 900, 44, 0.01);
      ctx.fillStyle = ink;
      ctx.fillText(ellipsize(ctx, value.toUpperCase(), w), x, iy + 72);
      iy += ih;
      if (iy + ih <= top + h) ctx.fillRect(x, iy - 4, w, 1.5);
    }
  };

  const gap = 32;
  if (sq) {
    const pw = Math.round(inner * 0.6);
    photo(M, y, pw, bottom - y);
    ctx.fillStyle = ink;
    ctx.fillRect(M + pw + gap / 2 - 1, y, 2, bottom - y);
    numbers(M + pw + gap, y, inner - pw - gap, bottom - y);
    return;
  }

  const ph = Math.round((bottom - y) * (format === 'story' ? 0.46 : 0.42));
  photo(M, y, inner, ph);
  y += ph + 24;
  rule(y);
  y += 24;

  // Two columns of story, then the numbers box.
  const colW = (inner - 2 * gap) / 3;
  const fs = format === 'story' ? 25 : 21;
  const lh = fs * 1.42;
  mono(ctx, k, 'By Wave Tally staff', M, y + 18, 17, inkMuted, colW);
  const textTop = y + 36;
  font(ctx, k.font.sans, 400, fs);
  const flow: string[] = [];
  article(d).forEach((p, i) => {
    if (i > 0) flow.push('');
    flow.push(...wrapLines(ctx, p, colW));
  });
  const perCol0 = Math.floor((bottom - textTop) / lh);
  const perCol1 = Math.floor((bottom - y) / lh);
  const shown = flow.slice(0, perCol0 + perCol1);
  if (flow.length > shown.length && shown.length)
    shown[shown.length - 1] = `${shown[shown.length - 1]!.replace(/\S+$/, '')}…`;
  ctx.fillStyle = ink;
  shown.forEach((l, i) => {
    const col = i < perCol0 ? 0 : 1;
    const row = col === 0 ? i : i - perCol0;
    const top = col === 0 ? textTop : y;
    if (col === 1 && row === 0 && l === '') return;
    ctx.fillText(l, M + col * (colW + gap), top + fs + row * lh);
  });
  ctx.fillStyle = ink;
  ctx.fillRect(M + colW + gap / 2 - 1, y, 2, bottom - y);
  ctx.fillRect(M + 2 * colW + 1.5 * gap - 1, y, 2, bottom - y);
  numbers(M + 2 * (colW + gap), y, colW, bottom - y);
}
