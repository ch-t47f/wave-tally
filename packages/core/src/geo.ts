const R = 6371008.8; // mean Earth radius, m
const toRad = (d: number) => (d * Math.PI) / 180;
const toDeg = (r: number) => (r * 180) / Math.PI;

export interface LatLon {
  lat: number;
  lon: number;
}

/** Great-circle distance in metres. */
export function haversine(a: LatLon, b: LatLon): number {
  const dLat = toRad(b.lat - a.lat);
  const dLon = toRad(b.lon - a.lon);
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(s)));
}

/** Initial bearing from a to b, degrees clockwise from north in [0, 360). */
export function bearing(a: LatLon, b: LatLon): number {
  const φ1 = toRad(a.lat);
  const φ2 = toRad(b.lat);
  const Δλ = toRad(b.lon - a.lon);
  const y = Math.sin(Δλ) * Math.cos(φ2);
  const x = Math.cos(φ1) * Math.sin(φ2) - Math.sin(φ1) * Math.cos(φ2) * Math.cos(Δλ);
  return (toDeg(Math.atan2(y, x)) + 360) % 360;
}

/** Smallest absolute difference between two bearings, in [0, 180]. */
export function angleDiff(a: number, b: number): number {
  const d = Math.abs(a - b) % 360;
  return d > 180 ? 360 - d : d;
}

/** Weighted circular mean of bearings; undefined if the weights cancel out. */
export function circularMean(bearings: number[], weights?: number[]): number | undefined {
  let x = 0;
  let y = 0;
  bearings.forEach((b, i) => {
    const w = weights?.[i] ?? 1;
    x += w * Math.cos(toRad(b));
    y += w * Math.sin(toRad(b));
  });
  if (Math.hypot(x, y) < 1e-9) return undefined;
  return (toDeg(Math.atan2(y, x)) + 360) % 360;
}

/** Offset a point by metres north/east (small distances only). */
export function offset(p: LatLon, northM: number, eastM: number): LatLon {
  return {
    lat: p.lat + toDeg(northM / R),
    lon: p.lon + toDeg(eastM / (R * Math.cos(toRad(p.lat)))),
  };
}
