'use client';

import { analyzeTrack, breakLabel, stravaActivityUrl, type DetectOptions } from '@wave-tally/core';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { use, useEffect, useMemo, useState } from 'react';
import { browser } from 'react-dom';
import { fmtClock, fmtDate } from '@/lib/format';
import { loadSession, updateSession, type StoredSession } from '@/lib/storage';
import { useUnits } from '@/lib/units';
import ConditionsSection from './ConditionsSection';
import DetectionSettings from './DetectionSettings';
import { PageLoader, RackUp } from './Loader';
import ShareSection from './ShareSection';
import SummaryCards from './SummaryCards';
import TallyMarks, { TALLY_MAX } from './TallyMarks';
import Timeline from './Timeline';
import WaveTable from './WaveTable';

const SessionMap = dynamic(() => import('./SessionMap'), {
  ssr: false,
  loading: () => (
    <div className="tile flex h-[24rem] w-full items-center justify-center lg:h-[30rem]">
      <RackUp size={48} />
    </div>
  ),
});

export default function SessionView({ id }: { id: string }) {
  use(browser('Sessions are stored in this browser.'));
  const [session, setSession] = useState<StoredSession | null | undefined>(undefined);

  useEffect(() => {
    loadSession(id).then((s) => setSession(s ?? null), () => setSession(null));
  }, [id]);

  if (session === undefined) return <PageLoader />;
  if (session === null) {
    return (
      <div className="tile space-y-4 p-6">
        <p className="body">This session isn’t saved in this browser. Sessions stay on the device you uploaded them from.</p>
        <Link href="/#upload" className="btn btn-primary">
          Upload session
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
  // Sessions saved before break detection (or before their break was listed) take the break's name.
  const spot = analysis?.spot;
  const renameToBreak = session.nameFrom !== 'break' && !!spot;
  const name = renameToBreak ? breakLabel(spot) : session.name;
  useEffect(() => {
    if (!analysis) return;
    const t = setTimeout(() => {
      void updateSession(session.id, {
        options: overrides,
        waveCount: analysis.summary.waveCount,
        inWaterS: analysis.summary.inWaterS,
        ...(renameToBreak ? { name, nameFrom: 'break' as const } : {}),
      });
    }, 400);
    return () => clearTimeout(t);
  }, [analysis, overrides, session.id, renameToBreak, name]);

  if (!analysis) return <p role="alert">{result.error}</p>;

  const select = (i: number | null) => setSelected(i);
  const sel = selected && selected <= analysis.waves.length ? selected : null;

  const { summary } = analysis;
  const best = summary.longestWaveByDistance;

  return (
    <div className="space-y-6">
      <Link href="/" className="focus-ring body-s inline-block rounded-s font-semibold underline underline-offset-[3px]">
        ← Sessions
      </Link>

      {/* Hero band: glass, session, date, giant wave count, tally. */}
      <section className="on-glass rounded-m border-2 border-on-glass bg-glass p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <h1 className="title truncate">{name}</h1>
            <p className="mono mt-1">
              {fmtDate(summary.start)} · {fmtClock(summary.start)}–{fmtClock(summary.end)}
            </p>
            <p className="body-s mt-1">
              {spot && <>{[spot.town, spot.region].filter(Boolean).join(' · ')} · </>}
              {session.filename}
              {session.stravaActivityId && (
                <>
                  {' · '}
                  <a href={stravaActivityUrl(session.stravaActivityId)} target="_blank" rel="noopener noreferrer" className="focus-ring font-semibold underline underline-offset-[3px]">
                    View on Strava
                  </a>
                </>
              )}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
          <a href="#share" className="btn btn-secondary">
            Share
          </a>
          <div role="group" aria-label="Units" className="flex overflow-hidden rounded-m border-2 border-on-glass">
            {(['metric', 'imperial'] as const).map((u) => (
              <button
                key={u}
                onClick={() => setUnits(u)}
                aria-pressed={units === u}
                className={`focus-ring body-s min-h-11 px-3 font-semibold ${units === u ? 'bg-on-glass text-glass' : 'text-on-glass hover:bg-glass-strong'}`}
              >
                {u === 'metric' ? 'km/h · m' : 'mph · ft'}
              </button>
            ))}
          </div>
          </div>
        </div>
        <div className="mt-5 flex flex-wrap items-end gap-x-8 gap-y-4">
          <p className="display-hero tabular" aria-label={`${summary.waveCount} waves`}>
            {summary.waveCount}
            <span className="ml-2 text-[0.45em]">{summary.waveCount === 1 ? 'wave' : 'waves'}</span>
          </p>
          {summary.waveCount > 0 && summary.waveCount <= TALLY_MAX && (
            <div className="pb-1" aria-hidden>
              <TallyMarks key={summary.waveCount} count={summary.waveCount} size={48} highlight={best ? best - 1 : undefined} colour="var(--on-glass)" />
            </div>
          )}
        </div>
      </section>

      {analysis.warnings.length > 0 && (
        <ul className="tile body-s space-y-1 border-l-[6px] px-4 py-3">
          {analysis.warnings.map((w) => (
            <li key={w}>{w}</li>
          ))}
        </ul>
      )}

      <SummaryCards analysis={analysis} units={units} />

      <ConditionsSection sessionId={session.id} stored={session.conditions} analysis={analysis} units={units} />

      <div className="grid gap-6 lg:grid-cols-[3fr_2fr]">
        <SessionMap analysis={analysis} units={units} selected={sel} onSelect={select} />
        <WaveTable analysis={analysis} units={units} selected={sel} onSelect={select} />
      </div>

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

      <Timeline analysis={analysis} units={units} selected={sel} onSelect={select} />

      <ShareSection analysis={analysis} name={name} units={units} />
    </div>
  );
}
