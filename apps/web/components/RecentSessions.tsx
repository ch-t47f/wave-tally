'use client';

import Link from 'next/link';
import { use, useEffect, useState } from 'react';
import { browser } from 'react-dom';
import { fmtDate, fmtDuration } from '@/lib/format';
import { deleteSession, listSessions, type SessionMeta } from '@/lib/storage';
import { RackUp } from './Loader';

export default function RecentSessions() {
  use(browser('Recent sessions are stored in this browser.'));
  const [sessions, setSessions] = useState<SessionMeta[] | null>(null);

  useEffect(() => {
    listSessions().then(setSessions, () => setSessions([]));
  }, []);

  if (!sessions) {
    return (
      <div className="flex justify-center py-6">
        <RackUp size={48} />
      </div>
    );
  }
  if (sessions.length === 0) return null;

  return (
    <section className="space-y-3">
      <h2 className="display-s">Sessions</h2>
      <ul className="tile overflow-hidden">
        {sessions.map((s) => (
          <li key={s.id} className="flex min-h-12 items-center gap-4 border-b-2 border-line px-4 py-3 last:border-b-0">
            <Link href={`/session/${s.id}`} className="focus-ring min-w-0 flex-1 rounded-s hover:underline">
              <span className="title block truncate">{s.name}</span>
              <span className="body-s block text-ink-muted">
                <span className="mono">{fmtDate(s.start)}</span> · {fmtDuration(s.inWaterS)} in the water
              </span>
            </Link>
            <span className="tabular flex items-baseline gap-1.5">
              <span className="display-m">{s.waveCount}</span>
              <span className="label text-ink-muted">WAVES</span>
            </span>
            <button
              onClick={async () => {
                await deleteSession(s.id);
                setSessions((list) => list?.filter((x) => x.id !== s.id) ?? null);
              }}
              className="btn btn-ghost min-h-0 px-2 py-1 text-sm"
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
