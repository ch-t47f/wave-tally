import { del, get, set, update } from 'idb-keyval';
import type { DetectOptions, TrackFormat, TrackPoint } from '@wave-tally/core';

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
}

export interface StoredSession extends SessionMeta {
  points: TrackPoint[];
  options?: Partial<DetectOptions>;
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
});

export async function saveSession(session: StoredSession): Promise<void> {
  await set(key(session.id), session);
  await update<SessionMeta[]>(INDEX_KEY, (index = []) => [
    toMeta(session),
    ...index.filter((s) => s.id !== session.id),
  ]);
}

export function loadSession(id: string): Promise<StoredSession | undefined> {
  return get<StoredSession>(key(id));
}

export async function updateSession(
  id: string,
  patch: Partial<Pick<StoredSession, 'options' | 'waveCount' | 'inWaterS' | 'name'>>,
): Promise<void> {
  const current = await loadSession(id);
  if (!current) return;
  await saveSession({ ...current, ...patch });
}

export async function deleteSession(id: string): Promise<void> {
  await del(key(id));
  await update<SessionMeta[]>(INDEX_KEY, (index = []) => index.filter((s) => s.id !== id));
}
