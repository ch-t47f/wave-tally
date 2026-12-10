/**
 * Design-token colours for SVG (charts) and Leaflet paths. CSS variables work in SVG
 * presentation attributes, so these follow light/dark automatically.
 * `casing` is `on-signal` (always the dark ink): the casing that carries a wax-yellow line.
 */
export const T = {
  glass: 'var(--glass)',
  glassStrong: 'var(--glass-strong)',
  foam: 'var(--foam)',
  surface: 'var(--surface)',
  paper: 'var(--paper)',
  ink: 'var(--ink)',
  inkMuted: 'var(--ink-muted)',
  line: 'var(--line)',
  hairline: 'var(--hairline)',
  signal: 'var(--signal)',
  casing: 'var(--on-signal)',
  /** Dark ink in both themes: for marks on grounds that stay light (glass, the street basemap). */
  onGlass: 'var(--on-glass)',
} as const;
