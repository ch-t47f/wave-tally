'use client';

/**
 * Branded loaders, ported from design/wave-tally-design-system/components/Loader.
 * - RackUp: short, unknown waits (page, list, map). The logo's boards stamp into the rack on a 2.6 s loop.
 * - TallyLoader: session processing. One stroke stamps in per wave found; the label keeps the real count.
 * Stamping only (scale 1.18 → 1 over 90 ms); reduced motion shows the completed mark (see globals.css).
 */
import { useEffect, useRef, useState } from 'react';

/** Show nothing for the first `ms`: most waits end before a loader would flash. */
function useDelayed(ms: number) {
  const [shown, setShown] = useState(ms <= 0);
  useEffect(() => {
    if (ms <= 0) return;
    const t = setTimeout(() => setShown(true), ms);
    return () => clearTimeout(t);
  }, [ms]);
  return shown;
}

const BOARDS = [
  'M13 48 C10 36 11 18 15 11 C19 18 20 36 17 48 Z',
  'M22 48 C19 36 20 18 24 11 C28 18 29 36 26 48 Z',
  'M31 48 C28 36 29 18 33 11 C37 18 38 36 35 48 Z',
  'M40 48 C37 36 38 18 42 11 C46 18 47 36 44 48 Z',
];

interface RackUpProps {
  /** 72 default, 48 in cards, 24 or less inline. */
  size?: number;
  /** Caps label under the mark; dropped below 24 px. */
  label?: string;
  delay?: number;
  /** Inside a control whose own text already says what's happening (a busy button): no status role. */
  decorative?: boolean;
  className?: string;
}

export function RackUp({ size = 72, label, delay = 300, decorative = false, className = '' }: RackUpProps) {
  const shown = useDelayed(delay);
  const withLabel = label && size >= 24;
  return (
    <span
      role={decorative ? undefined : 'status'}
      aria-label={decorative ? undefined : 'Loading'}
      aria-hidden={decorative || undefined}
      className={`loader inline-flex flex-col items-center gap-3 ${className}`}
    >
      {shown && (
        <>
          <svg width={size} height={size} viewBox="0 0 60 60" aria-hidden="true" className="shrink-0">
            <rect x="3" y="3" width="54" height="54" rx="3" fill="var(--rack-block)" />
            <g fill="var(--rack-board)">
              {BOARDS.map((d, i) => (
                <path key={i} className="rack-board" style={{ animationName: `rack-${i}` }} d={d} />
              ))}
            </g>
            <path
              className="rack-board rack-fifth"
              style={{ animationName: 'rack-4' }}
              d="M8 43 C20 34 36 26 54 16 C55 19 53 21 51 22 C35 31 21 39 10 46 Z"
              fill="var(--signal)"
              stroke="var(--rack-block)"
              strokeWidth="1.4"
              paintOrder="stroke"
            />
            <path d="M6 51 L54 51" stroke="var(--rack-board)" strokeWidth="2.5" strokeLinecap="round" />
          </svg>
          {withLabel && (
            <span aria-hidden="true" className="display-s tabular">
              {label}
            </span>
          )}
        </>
      )}
    </span>
  );
}

/** Rack up centred in the page, for whole-page waits. */
export function PageLoader() {
  return (
    <div className="flex min-h-[50vh] items-center justify-center">
      <RackUp label="LOADING" />
    </div>
  );
}

/** Tally strokes shown at most: above this, the last three groups stay and only the number moves. */
const TALLY_SHOWN = 15;
const BEAT_MS = 260;
const GROUP_MS = 1600;

/** When stroke `i` (0-based) lands: 260 ms beat inside a group, groups 1.6 s apart. */
export function tallyBeat(i: number) {
  return Math.floor(i / 5) * GROUP_MS + (i % 5) * BEAT_MS;
}

interface TallyLoaderProps {
  /** Waves found so far; null before the first. */
  count: number | null;
  /** Processing finished: the label lands on the final count. */
  done?: boolean;
  /** Height in px (the reference is 60). */
  size?: number;
}

export function TallyLoader({ count, done = false, size = 60 }: TallyLoaderProps) {
  const n = count ?? 0;
  const shown = Math.min(n, TALLY_SHOWN);
  const label = done
    ? n === 0
      ? 'NO WAVES FOUND'
      : `${n} WAVE${n === 1 ? '' : 'S'} FOUND`
    : n
      ? `FINDING WAVES ${n}`
      : 'FINDING WAVES';
  const spoken = useThrottled(done ? label.toLowerCase() : n ? `Finding waves: ${n}` : 'Finding waves', 1000);

  const strokes = [];
  for (let i = 0; i < shown; i++) {
    const g = Math.floor(i / 5);
    const k = i % 5;
    const x0 = g * 56;
    if (k < 4) {
      const x = x0 + 14 + k * 10;
      strokes.push(
        <line
          key={i}
          className="loader-stamp"
          x1={x}
          y1={8}
          x2={x}
          y2={52}
          stroke="var(--ink)"
          strokeWidth={4}
          strokeLinecap="round"
        />,
      );
    } else {
      const d = `M${x0 + 8} 42 C${x0 + 20} 26 ${x0 + 28} 48 ${x0 + 38} 30 S${x0 + 50} 16 ${x0 + 54} 14`;
      strokes.push(
        <g key={i} className="loader-stamp">
          <path d={d} fill="none" stroke="var(--on-signal)" strokeWidth={8} strokeLinecap="round" />
          <path d={d} fill="none" stroke="var(--signal)" strokeWidth={4.5} strokeLinecap="round" />
        </g>,
      );
    }
  }
  // Always three groups wide, so strokes land in fixed places and the label never jumps.
  const vw = 170;
  return (
    <div role="status" className="loader flex flex-col items-center gap-3">
      <svg
        width={(vw * size) / 60}
        height={size}
        viewBox={`0 0 ${vw} 60`}
        aria-hidden="true"
        className="max-w-full overflow-visible"
      >
        {strokes}
      </svg>
      <span aria-hidden="true" className="display-s tabular min-h-[1.375rem]">
        {label}
      </span>
      <span aria-live="polite" className="sr-only">
        {spoken}
      </span>
    </div>
  );
}

/** The latest value, updated at most once per `ms` (live regions shouldn't chatter). */
function useThrottled<T>(value: T, ms: number) {
  const [out, setOut] = useState(value);
  const latest = useRef(value);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    latest.current = value;
    if (timer.current) return;
    timer.current = setTimeout(() => {
      timer.current = null;
      setOut(latest.current);
    }, ms);
  }, [value, ms]);
  useEffect(() => () => void (timer.current && clearTimeout(timer.current)), []);
  return out;
}
