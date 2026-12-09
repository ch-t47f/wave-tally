'use client';

import Link from 'next/link';
import { use, useEffect, useState } from 'react';
import { browser } from 'react-dom';
import { fmtDate, fmtDuration } from '@/lib/format';
import { deleteSession, listSessions, type SessionMeta } from '@/lib/storage';

export default function RecentSessions() {
  use(browser('Recent sessions are stored in this browser.'));
  const [sessions, setSessions] = useState<SessionMeta[] | null>(null);

  useEffect(() => {
    listSessions().then(setSessions, () => setSessions([]));
  }, []);

  if (!sessions || sessions.length === 0) return null;

  return (
    <section className="space-y-3">
      <h2 className="text-lg font-semibold">Recent sessions</h2>
      <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
        {sessions.map((s) => (
          <li key={s.id} className="flex items-center gap-4 px-4 py-3">
            <Link href={`/session/${s.id}`} className="min-w-0 flex-1 hover:underline">
              <span className="block truncate font-medium">{s.name}</span>
              <span className="block text-sm text-muted">
                {fmtDate(s.start)} · {fmtDuration(s.inWaterS)} in the water
              </span>
            </Link>
            <span className="tabular text-right">
              <span className="text-xl font-semibold">{s.waveCount}</span>{' '}
              <span className="text-sm text-muted">waves</span>
            </span>
            <button
              onClick={async () => {
                await deleteSession(s.id);
                setSessions((list) => list?.filter((x) => x.id !== s.id) ?? null);
              }}
              className="rounded-md px-2 py-1 text-sm text-muted hover:bg-background hover:text-foreground"
              aria-label={`Delete ${s.name}`}
            >
              Delete
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
