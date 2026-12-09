'use client';

import { useSyncExternalStore } from 'react';

/**
 * Chart/map colours, validated with the dataviz palette checker in light and dark mode:
 * wave = categorical slot 1 (blue), selected = slot 2 (orange). Selection is also shown by a
 * thicker stroke and the highlighted table row, so it never relies on colour alone.
 * Literal values (not CSS variables) because SVG attributes and Leaflet need them.
 */
const LIGHT = { wave: '#257de0', selected: '#f47230', track: '#6b6b6b', grid: '#ececec', axis: '#666666', water: '#e8f1fc', surface: '#ffffff' };
const DARK = { wave: '#338ced', selected: '#e76624', track: '#9c9c9c', grid: '#2a2a2a', axis: '#9c9c9c', water: '#17263a', surface: '#191919' };
export type VizColors = typeof LIGHT;

const query = '(prefers-color-scheme: dark)';

export function useVizColors(): VizColors {
  const dark = useSyncExternalStore(
    (cb) => {
      const m = window.matchMedia(query);
      m.addEventListener('change', cb);
      return () => m.removeEventListener('change', cb);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
  return dark ? DARK : LIGHT;
}
