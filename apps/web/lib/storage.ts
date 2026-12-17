import { del, get, set, update } from 'idb-keyval';
import type { ConditionsData, DetectOptions, TrackFormat, TrackPoint } from '@wave-tally/core';

/** Sessions live only in this browser (IndexedDB); nothing is uploaded. */
export interface SessionMeta {
  id: string;
  name: string;
  filename: string;
  format: TrackFormat | 'strava';
  createdAt: number;
  start: number;
  waveCount: number;
  inWaterS: number;
  /** Set when the file was imported from a Strava activity link. */
  stravaActivityId?: string;
  /** Where `name` came from: the file (or Strava) or the detected surf break. Missing means 'file'. */
  nameFrom?: 'file' | 'break';
}

export interface StoredSession extends SessionMeta {
  points: TrackPoint[];
  options?: Partial<DetectOptions>;
  /** Tide, swell, wind and temperatures around the session, fetched once and kept. */
  conditions?: ConditionsData;
}

/**
 * A random v4 UUID for a new session. crypto.randomUUID() only exists on https or localhost
 * pages, so fall back to getRandomValues() (available everywhere) when the app is opened over
 * plain http, e.g. from another device on the local network during development.
 */
export function newSessionId(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6]! & 0x0f) | 0x40;
  b[8] = (b[8]! & 0x3f) | 0x80;
  const h = Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

const INDEX_KEY = 'sessions:index';
const key = (id: string) => `session:${id}`;

export async function listSessions(): Promise<SessionMeta[]> {
  const index = (await get<SessionMeta[]>(INDEX_KEY)) ?? [];
  return index.sort((a, b) => b.start - a.start);
}

const toMeta = (s: StoredSession): SessionMeta => ({
  id: s.id,
  name: s.name,
  filename: s.filename,
  format: s.format,
  createdAt: s.createdAt,
  start: s.start,
  waveCount: s.waveCount,
  inWaterS: s.inWaterS,
  stravaActivityId: s.stravaActivityId,
  nameFrom: s.nameFrom,
});

let persistRequest: Promise<boolean> | undefined;

/**
 * Ask the browser to keep this site's storage instead of clearing it under storage pressure or,
 * in Safari, after 7 days without a visit. Browsers decide for themselves (Chrome and Safari use
 * heuristics, Firefox may ask the user), so this can't be relied on. Runs at most once per page load.
 */
export function requestPersistentStorage(): Promise<boolean> {
  persistRequest ??= (async () => {
    const storage = typeof navigator === 'undefined' ? undefined : navigator.storage;
    if (!storage?.persist) return false;
    try {
      return (await storage.persisted()) || (await storage.persist());
    } catch {
      return false;
    }
  })();
  return persistRequest;
}

export async function saveSession(session: StoredSession): Promise<void> {
  await set(key(session.id), session);
  await update<SessionMeta[]>(INDEX_KEY, (index = []) => [
    toMeta(session),
    ...index.filter((s) => s.id !== session.id),
  ]);
  // Now there's something worth keeping. Don't wait on the answer.
  void requestPersistentStorage();
}

export function loadSession(id: string): Promise<StoredSession | undefined> {
  return get<StoredSession>(key(id));
}

export async function updateSession(
  id: string,
  patch: Partial<Pick<StoredSession, 'options' | 'waveCount' | 'inWaterS' | 'name' | 'nameFrom' | 'conditions'>>,
): Promise<void> {
  const current = await loadSession(id);
  if (!current) return;
  await saveSession({ ...current, ...patch });
}

export async function deleteSession(id: string): Promise<void> {
  await del(key(id));
  await update<SessionMeta[]>(INDEX_KEY, (index = []) => index.filter((s) => s.id !== id));
}
