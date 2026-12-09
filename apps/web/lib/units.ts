'use client';

import { useCallback, useSyncExternalStore } from 'react';
import type { Units } from './format';

const KEY = 'wave-tally:units';
const listeners = new Set<() => void>();

function read(): Units {
  return localStorage.getItem(KEY) === 'imperial' ? 'imperial' : 'metric';
}

/** Metric/imperial preference, persisted in localStorage and shared across components. */
export function useUnits(): [Units, (u: Units) => void] {
  const units = useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    read,
    () => 'metric' as Units,
  );
  const setUnits = useCallback((u: Units) => {
    localStorage.setItem(KEY, u);
    listeners.forEach((l) => l());
  }, []);
  return [units, setUnits];
}
