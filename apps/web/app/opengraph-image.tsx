import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { cacheLife } from 'next/cache';
import { ImageResponse } from 'next/og';
import { SITE } from '@/lib/site';

/**
 * Link preview (Open Graph) for the site: the design system's 1200 × 630 card. Glass ground,
 * horizontal lockup, the tagline and tally marks. Built once at build time.
 */
export const alt = 'Wave Tally: count every ride. Upload a surf session’s GPS file and see every wave you caught.';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

const HEADLINE = 'COUNT EVERY RIDE';
const WORDMARK = 'WAVE TALLY';
const BODY = 'Upload your surf session’s GPS file. See every wave you caught.';
const URL_TEXT = SITE.url.replace('https://', '');

/** Light-theme token values from tokens.css (cards never follow dark mode). */
function tokens() {
  const css = readFileSync(join(process.cwd(), 'app/tokens.css'), 'utf8');
  const light = css.slice(0, css.indexOf('[data-theme="dark"]'));
  const v = (name: string) => {
    const m = light.match(new RegExp(`--${name}:\\s*([^;]+);`));
    if (!m) throw new Error(`Token --${name} not found in tokens.css`);
    return m[1]!.trim();
  };
  return { glass: v('glass'), ink: v('ink'), inkMuted: v('ink-muted'), signal: v('signal'), onSignal: v('on-signal') };
}

/** Just the glyphs we need, as TTF (ImageResponse can't read WOFF2). Cached, so this runs at build time only. */
async function googleFont(family: string, weight: number, text: string) {
  'use cache';
  cacheLife('max');
  const q = `family=${family.replace(/ /g, '+')}:wght@${weight}&text=${encodeURIComponent(text)}`;
  const css = await (await fetch(`https://fonts.googleapis.com/css2?${q}`)).text();
  const url = css.match(/src: url\((.+?)\) format\('(?:opentype|truetype)'\)/)?.[1];
  if (!url) throw new Error(`Couldn't load the ${family} font for the link preview`);
  return (await fetch(url)).arrayBuffer();
}

/** Tally marks: four uprights and a wave-shaped fifth, one stroke in wax yellow (port of TallyMarks.tsx). */
function Tally({
  count,
  size: h,
  highlight,
  colour,
  c,
}: {
  count: number;
  size: number;
  highlight: number;
  colour: string;
  c: ReturnType<typeof tokens>;
}) {
  const w = h * 0.95;
  const gap = h * 0.25;
  const groups = Math.ceil(count / 5);
  const width = groups * w + (groups - 1) * gap;
  const strokes = [];
  for (let i = 0; i < count; i++) {
    const x0 = Math.floor(i / 5) * (w + gap);
    const hi = i === highlight;
    if (i % 5 < 4) {
      const x = x0 + h * 0.12 + (i % 5) * h * 0.22;
      const d = `M${x} ${h * 0.08} L${x} ${h * 0.92}`;
      if (hi)
        strokes.push(<path key={`c${i}`} d={d} stroke={c.onSignal} strokeWidth={h * 0.15} strokeLinecap="round" />);
      strokes.push(<path key={i} d={d} stroke={hi ? c.signal : colour} strokeWidth={h * 0.08} strokeLinecap="round" />);
    } else {
      const d = `M${x0} ${h * 0.72} C${x0 + w * 0.3} ${h * 0.4} ${x0 + w * 0.45} ${h * 0.85} ${x0 + w * 0.65} ${h * 0.5} S${x0 + w * 0.9} ${h * 0.25} ${x0 + w} ${h * 0.22}`;
      if (hi)
        strokes.push(
          <path key={`c${i}`} d={d} fill="none" stroke={c.onSignal} strokeWidth={h * 0.16} strokeLinecap="round" />,
        );
      strokes.push(
        <path key={i} d={d} fill="none" stroke={hi ? c.signal : colour} strokeWidth={h * 0.09} strokeLinecap="round" />,
      );
    }
  }
  return (
    <svg width={width} height={h} viewBox={`0 0 ${width} ${h}`}>
      {strokes}
    </svg>
  );
}

export default async function OpengraphImage() {
  const c = tokens();
  const stamp = readFileSync(join(process.cwd(), 'public/brand/wave-tally-stamp.svg'));
  const stampSrc = `data:image/svg+xml;base64,${stamp.toString('base64')}`;
  const [display, sans, mono] = await Promise.all([
    googleFont('Londrina Solid', 900, HEADLINE + WORDMARK),
    googleFont('DM Sans', 600, BODY),
    googleFont('DM Mono', 500, URL_TEXT.toUpperCase()),
  ]);

  return new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        background: c.glass,
        color: c.ink,
        padding: 72,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 24 }}>
        <img src={stampSrc} width={104} height={104} alt="" />
        <div style={{ fontFamily: 'Londrina', fontSize: 64, letterSpacing: 2 }}>{WORDMARK}</div>
      </div>
      <div style={{ fontFamily: 'Londrina', fontSize: 136, lineHeight: 1, marginTop: 36, letterSpacing: 2 }}>
        {HEADLINE}
      </div>
      <div style={{ display: 'flex', marginTop: 24 }}>
        <Tally count={14} size={72} highlight={13} colour={c.ink} c={c} />
      </div>
      <div
        style={{ display: 'flex', marginTop: 'auto', alignItems: 'flex-end', justifyContent: 'space-between', gap: 32 }}
      >
        <div style={{ fontFamily: 'DM Sans', fontSize: 30, maxWidth: 640, lineHeight: 1.3 }}>{BODY}</div>
        <div style={{ fontFamily: 'DM Mono', fontSize: 24, letterSpacing: 1 }}>{URL_TEXT.toUpperCase()}</div>
      </div>
    </div>,
    {
      ...size,
      fonts: [
        { name: 'Londrina', data: display, weight: 900, style: 'normal' },
        { name: 'DM Sans', data: sans, weight: 600, style: 'normal' },
        { name: 'DM Mono', data: mono, weight: 500, style: 'normal' },
      ],
    },
  );
}
