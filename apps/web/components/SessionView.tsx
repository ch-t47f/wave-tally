'use client';

import { analyzeTrack, stravaActivityUrl, type DetectOptions } from '@wave-tally/core';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { use, useEffect, useMemo, useState } from 'react';
import { browser } from 'react-dom';
import { fmtClock, fmtDate } from '@/lib/format';
import { loadSession, updateSession, type StoredSession } from '@/lib/storage';
import { useUnits } from '@/lib/units';
import DetectionSettings from './DetectionSettings';
import SpeedChart from './SpeedChart';
import SummaryCards from './SummaryCards';
import Timeline from './Timeline';
import WaveTable from './WaveTable';

const SessionMap = dynamic(() => import('./SessionMap'), {
  ssr: false,
  loading: () => <div className="h-[26rem] w-full animate-pulse rounded-xl border border-border bg-card" />,
});

export default function SessionView({ id }: { id: string }) {
  use(browser('Sessions are stored in this browser.'));
  const [session, setSession] = useState<StoredSession | null | undefined>(undefined);

  useEffect(() => {
    loadSession(id).then((s) => setSession(s ?? null), () => setSession(null));
  }, [id]);

  if (session === undefined) return <p className="text-muted">Loading session…</p>;
  if (session === null) {
    return (
      <div className="space-y-3">
        <p>This session isn’t saved in this browser. Sessions are stored on the device you uploaded them from.</p>
        <Link href="/" className="text-wave underline">
          Upload a file
        </Link>
      </div>
    );
  }
  return <SessionDetails key={session.id} session={session} />;
}

function SessionDetails({ session }: { session: StoredSession }) {
  const [units, setUnits] = useUnits();
  const [overrides, setOverrides] = useState<Partial<DetectOptions>>(session.options ?? {});
  const [selected, setSelected] = useState<number | null>(null);

  const result = useMemo(() => {
    try {
      return { analysis: analyzeTrack(session.points, overrides) };
    } catch (e) {
      return { error: e instanceof Error ? e.message : 'Could not analyse this session.' };
    }
  }, [session.points, overrides]);

  const analysis = result.analysis;
  useEffect(() => {
    if (!analysis) return;
    const t = setTimeout(() => {
      void updateSession(session.id, {
        options: overrides,
        waveCount: analysis.summary.waveCount,
        inWaterS: analysis.summary.inWaterS,
      });
    }, 400);
    return () => clearTimeout(t);
  }, [analysis, overrides, session.id]);

  if (!analysis) return <p role="alert">{result.error}</p>;

  const select = (i: number | null) => setSelected(i);
  const sel = selected && selected <= analysis.waves.length ? selected : null;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <Link href="/" className="text-sm text-muted hover:text-foreground">
            ← All sessions
          </Link>
          <h1 className="text-2xl font-semibold tracking-tight">{session.name}</h1>
          <p className="text-sm text-muted">
            {fmtDate(analysis.summary.start)} · {fmtClock(analysis.summary.start)}–{fmtClock(analysis.summary.end)} · {session.filename}
            {session.stravaActivityId && (
              <>
                {' · '}
                <a href={stravaActivityUrl(session.stravaActivityId)} target="_blank" rel="noopener noreferrer" className="underline hover:text-foreground">
                  View on Strava
                </a>
              </>
            )}
          </p>
        </div>
        <div role="group" aria-label="Units" className="flex overflow-hidden rounded-lg border border-border text-sm">
          {(['metric', 'imperial'] as const).map((u) => (
            <button
              key={u}
              onClick={() => setUnits(u)}
              aria-pressed={units === u}
              className={`px-3 py-1.5 ${units === u ? 'bg-foreground text-background' : 'bg-card hover:bg-background'}`}
            >
              {u === 'metric' ? 'km/h · m' : 'mph · ft'}
            </button>
          ))}
        </div>
      </div>

      {analysis.warnings.length > 0 && (
        <ul className="space-y-1 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-100">
          {analysis.warnings.map((w) => (
            <li key={w}>⚠︎ {w}</li>
          ))}
        </ul>
      )}

      <SummaryCards analysis={analysis} units={units} />

      <div className="grid gap-5 lg:grid-cols-2">
        <SessionMap analysis={analysis} units={units} selected={sel} onSelect={select} />
        <WaveTable analysis={analysis} units={units} selected={sel} onSelect={select} />
      </div>

      <SpeedChart analysis={analysis} units={units} selected={sel} onSelect={select} />
      <Timeline analysis={analysis} selected={sel} onSelect={select} />

      <DetectionSettings
        options={analysis.options}
        units={units}
        isCustom={Object.keys(overrides).length > 0}
        onChange={(patch) => {
          // Wave numbers change when detection re-runs, so drop the selection.
          setSelected(null);
          setOverrides((o) => ({ ...o, ...patch }));
        }}
        onReset={() => {
          setSelected(null);
          setOverrides({});
        }}
      />
    </div>
  );
}
