'use client';

import {
  compassPoint,
  conditionsCover,
  summarizeConditions,
  takeoffZone,
  type ConditionsData,
  type SessionAnalysis,
  type Swell,
  type TideExtreme,
  type WindRelation,
} from '@wave-tally/core';
import { useEffect, useState } from 'react';
import { fmtClock, fmtDistance, fmtHeight, fmtTemp, fmtWind, type Units } from '@/lib/format';
import { updateSession } from '@/lib/storage';

interface Props {
  sessionId: string;
  stored?: ConditionsData;
  analysis: SessionAnalysis;
  units: Units;
}

const RELATION: Record<WindRelation, string> = {
  offshore: 'Offshore',
  'cross-offshore': 'Cross-offshore',
  'cross-shore': 'Cross-shore',
  'cross-onshore': 'Cross-onshore',
  onshore: 'Onshore',
};

/** The session's water window, or the whole recording if it never found one. */
function sessionWindow(a: SessionAnalysis): [number, number] {
  const { waterStart, waterEnd, start, end } = a.summary;
  return waterEnd > waterStart ? [waterStart, waterEnd] : [start, end];
}

/**
 * Tide, swell, wind and temperatures at the time and place of the session. Fetched once from
 * /api/conditions and saved with the session.
 */
export default function ConditionsSection({ sessionId, stored, analysis, units }: Props) {
  const [data, setData] = useState<ConditionsData | undefined>(stored);
  const [failed, setFailed] = useState<string | null>(null);

  const at = takeoffZone(analysis.samples, analysis.waves, analysis.summary);
  const [from, to] = sessionWindow(analysis);
  const covered = !!at && conditionsCover(data, at, from, to);
  // Round so small shifts from changing the detection settings don't refetch.
  const lat = at ? Math.round(at.lat * 1000) / 1000 : undefined;
  const lon = at ? Math.round(at.lon * 1000) / 1000 : undefined;

  useEffect(() => {
    if (covered || lat === undefined || lon === undefined) return;
    const ctrl = new AbortController();
    const q = new URLSearchParams({ lat: String(lat), lon: String(lon), from: String(Math.round(from)), to: String(Math.round(to)) });
    fetch(`/api/conditions?${q}`, { signal: ctrl.signal })
      .then(async (res) => {
        const body = await res.json();
        if (!res.ok) throw new Error(body?.error ?? 'Couldn’t get the conditions.');
        const fresh = body as ConditionsData;
        setData(fresh);
        setFailed(null);
        void updateSession(sessionId, { conditions: fresh });
      })
      .catch((e: unknown) => {
        if (ctrl.signal.aborted) return;
        setFailed(e instanceof Error ? e.message : 'Couldn’t get the conditions.');
      });
    return () => ctrl.abort();
  }, [covered, lat, lon, from, to, sessionId]);

  if (!at) return null;

  const heading = <h2 className="display-s">Conditions</h2>;

  if (!data || !covered) {
    return (
      <section aria-label="Conditions" className="tile space-y-2 p-4">
        {heading}
        <p className="body-s text-ink-muted" role={failed ? 'alert' : 'status'}>
          {failed ?? 'Looking up the tide, swell and wind for this session…'}
        </p>
      </section>
    );
  }

  const c = summarizeConditions(data, from, to, analysis.shoreBearing);
  const items: Array<{ label: string; value: string; detail?: string }> = [];

  if (c.tide) {
    const t = c.tide;
    const turn = (e: TideExtreme) => `${e.type} ${fmtClock(e.t)}`;
    const detail = [
      t.trend === 'rising' ? 'Rising' : 'Falling',
      ...t.during.map(turn),
      ...(t.next && t.during.length === 0 ? [`${turn(t.next)}`] : []),
    ].join(' · ');
    items.push({ label: 'Tide', value: `${fmtHeight(t.startM, units)} → ${fmtHeight(t.endM, units)}`, detail });
  }
  c.swells.forEach((s: Swell, i) => {
    items.push({
      label: i === 0 ? 'Primary swell' : 'Secondary swell',
      value: `${fmtHeight(s.heightM, units)} · ${Math.round(s.periodS)} s`,
      detail: `From ${compassPoint(s.fromDeg)} ${Math.round(s.fromDeg)}°`,
    });
  });
  if (c.wind) {
    const w = c.wind;
    items.push({
      label: 'Wind',
      value: `${fmtWind(w.speedMs, units)} ${compassPoint(w.fromDeg)}`,
      detail: [w.relation && RELATION[w.relation], w.gustMs !== undefined && `gusts ${fmtWind(w.gustMs, units)}`]
        .filter(Boolean)
        .join(' · '),
    });
  }
  if (c.waterTempC !== undefined) items.push({ label: 'Water', value: fmtTemp(c.waterTempC, units) });
  if (c.airTempC !== undefined) items.push({ label: 'Air', value: fmtTemp(c.airTempC, units) });

  if (items.length === 0) {
    return (
      <section aria-label="Conditions" className="tile space-y-2 p-4">
        {heading}
        <p className="body-s text-ink-muted">No tide, swell or wind data for this time and place.</p>
      </section>
    );
  }

  const tide = c.tide;
  const tideSource = tide
    ? tide.station
      ? `Tide predictions for ${tide.station.name} (${fmtDistance(tide.station.distanceM, units)} away), heights above mean lower low water, from NOAA.`
      : 'Tide modelled offshore by Open-Meteo, heights above mean sea level; times can be an hour or so off.'
    : null;

  return (
    <section aria-label="Conditions" className="tile p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        {heading}
        <p className="mono text-ink-muted">At {fmtClock(c.at)}</p>
      </div>
      <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3 lg:grid-cols-6">
        {items.map((it) => (
          <div key={it.label} className="min-w-0">
            <dt className="label uppercase text-ink-muted">{it.label}</dt>
            <dd className="title tabular mt-0.5">{it.value}</dd>
            {it.detail && <dd className="body-s first-letter:uppercase">{it.detail}</dd>}
          </div>
        ))}
      </dl>
      <p className="body-s mt-4 text-ink-muted">
        Swell is measured offshore, not at the beach.{tideSource && <> {tideSource}</>} Weather and swell from{' '}
        <a href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer" className="focus-ring underline underline-offset-[3px]">
          Open-Meteo
        </a>
        .
      </p>
    </section>
  );
}
