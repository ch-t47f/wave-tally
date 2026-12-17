export type Units = 'metric' | 'imperial';

export const speedUnit = (u: Units) => (u === 'metric' ? 'km/h' : 'mph');
export const toSpeed = (ms: number, u: Units) => ms * (u === 'metric' ? 3.6 : 2.236936);
export const fromSpeed = (v: number, u: Units) => v / (u === 'metric' ? 3.6 : 2.236936);

export function fmtSpeed(ms: number, u: Units): string {
  return `${toSpeed(ms, u).toFixed(1)} ${speedUnit(u)}`;
}

export function fmtDistance(m: number, u: Units): string {
  if (u === 'imperial') {
    const ft = m * 3.28084;
    return ft < 1000 ? `${Math.round(ft)} ft` : `${(m / 1609.344).toFixed(2)} mi`;
  }
  return m < 1000 ? `${Math.round(m)} m` : `${(m / 1000).toFixed(2)} km`;
}

export function fmtDuration(s: number): string {
  const total = Math.round(s);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const sec = total % 60;
  if (h > 0) return `${h}h ${String(m).padStart(2, '0')}m`;
  if (m > 0) return `${m}m ${String(sec).padStart(2, '0')}s`;
  return `${sec}s`;
}

export const fmtClock = (t: number) =>
  new Date(t).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });

export const fmtClockSec = (t: number) =>
  new Date(t).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', second: '2-digit' });

export const fmtDate = (t: number) =>
  new Date(t).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });

/** [value, unit] for display type, where the unit is set smaller on the same baseline. */
export function distanceParts(m: number, u: Units): [string, string] {
  if (u === 'imperial') {
    const ft = m * 3.28084;
    return ft < 1000 ? [String(Math.round(ft)), 'ft'] : [(m / 1609.344).toFixed(2), 'mi'];
  }
  return m < 1000 ? [String(Math.round(m)), 'm'] : [(m / 1000).toFixed(2), 'km'];
}

export function speedParts(ms: number, u: Units): [string, string] {
  return [toSpeed(ms, u).toFixed(1), speedUnit(u)];
}

/** Ride-length style: "15" s, or "2:05" for a minute or more. */
export function secondsParts(s: number): [string, string] {
  const t = Math.round(s);
  return t < 60 ? [String(t), 's'] : [`${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`, 'min'];
}

/** Session-length style: "1:52" (h:mm), or "48" min under an hour. */
export function hoursParts(s: number): [string, string] {
  const m = Math.round(s / 60);
  return m < 60 ? [String(m), 'min'] : [`${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`, 'h'];
}

/** Wave or tide height: "0.8 m" or "2.6 ft". */
export function fmtHeight(m: number, u: Units, digits = 1): string {
  return u === 'imperial' ? `${(m * 3.28084).toFixed(digits)} ft` : `${m.toFixed(digits)} m`;
}

/** Temperature: "24 °C" or "75 °F". */
export function fmtTemp(c: number, u: Units): string {
  return u === 'imperial' ? `${Math.round((c * 9) / 5 + 32)} °F` : `${Math.round(c)} °C`;
}

/** Wind speed, rounded: "14 km/h" or "9 mph". */
export function fmtWind(ms: number, u: Units): string {
  return `${Math.round(toSpeed(ms, u))} ${speedUnit(u)}`;
}
