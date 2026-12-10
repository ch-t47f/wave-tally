/**
 * Wave count as tally marks: groups of four strokes with a wave-shaped fifth (brand signature).
 * Ported from design/wave-tally-design-system/components/TallyMarks/preview.html.
 * One highlighted stroke in signal on an ink casing; strokes stamp in at 60 ms each.
 */
interface Props {
  count: number;
  /** Height in px. */
  size: number;
  /** 0-based stroke to highlight; defaults to the last. */
  highlight?: number;
  animate?: boolean;
  /** Stroke colour token; use `var(--on-glass)` on glass grounds so it stays ink in dark mode. */
  colour?: string;
}

export const TALLY_MAX = 40;

export default function TallyMarks({ count, size, highlight = count - 1, animate = true, colour: base = 'var(--ink)' }: Props) {
  const groups = Math.ceil(count / 5);
  const w = size * 0.95;
  const gap = size * 0.25;
  const h = size;
  const width = groups * w + Math.max(0, groups - 1) * gap;
  const strokes = [];

  for (let i = 0; i < count; i++) {
    const k = i % 5;
    const x0 = Math.floor(i / 5) * (w + gap);
    const hi = i === highlight;
    const colour = hi ? 'var(--signal)' : base;
    // The fifth (wave) stroke of each group lands after its four uprights.
    const style = animate ? { animationDelay: `${i * 60}ms` } : undefined;
    if (k < 4) {
      const x = x0 + size * 0.12 + k * size * 0.22;
      strokes.push(
        <g key={i} className={animate ? 'tally-stroke' : undefined} style={style}>
          {hi && <line x1={x} y1={h * 0.08} x2={x} y2={h * 0.92} stroke="var(--on-signal)" strokeWidth={size * 0.15} strokeLinecap="round" />}
          <line x1={x} y1={h * 0.08} x2={x} y2={h * 0.92} stroke={colour} strokeWidth={size * 0.08} strokeLinecap="round" />
        </g>,
      );
    } else {
      const d = `M${x0} ${h * 0.72} C${x0 + w * 0.3} ${h * 0.4} ${x0 + w * 0.45} ${h * 0.85} ${x0 + w * 0.65} ${h * 0.5} S${x0 + w * 0.9} ${h * 0.25} ${x0 + w} ${h * 0.22}`;
      strokes.push(
        <g key={i} className={animate ? 'tally-stroke' : undefined} style={style}>
          {hi && <path d={d} fill="none" stroke="var(--on-signal)" strokeWidth={size * 0.16} strokeLinecap="round" />}
          <path d={d} fill="none" stroke={colour} strokeWidth={size * 0.09} strokeLinecap="round" />
        </g>,
      );
    }
  }

  return (
    <svg width={width} height={h} viewBox={`0 0 ${width} ${h}`} role="img" aria-label={`${count} wave${count === 1 ? '' : 's'}`} className="max-w-full overflow-visible">
      {strokes}
    </svg>
  );
}
