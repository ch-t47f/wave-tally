'use client';

import { parseStravaLink, stravaActivityUrl, stravaExportUrl, type TrackPoint } from '@wave-tally/core';
import { useEffect, useRef, useState } from 'react';
import { RackUp } from './Loader';
import StravaPicker from './StravaPicker';

export interface StravaActivityData {
  activityId: string;
  name?: string;
  sport?: string;
  points: TrackPoint[];
}

interface Status {
  configured: boolean;
  connected: boolean;
  athleteName: string | null;
}

interface Props {
  /** Activity whose file the user is downloading by hand (manual fallback). */
  activityId: string | null;
  onActivity: (activityId: string | null) => void;
  /** Called with the activity's GPS data when it was fetched automatically. */
  onImport: (activity: StravaActivityData) => Promise<void>;
}

const CALLBACK_ERRORS: Record<string, string> = {
  denied: 'Strava access wasn’t granted, so the activity couldn’t be imported.',
  scope: 'Wave Tally needs permission to read your activities. Please connect again and leave “View data about your activities” ticked.',
  state: 'The Strava sign-in expired or didn’t match. Please try again.',
  token: 'Strava refused the sign-in. Please try again.',
  not_configured: 'Strava connection isn’t set up on this server yet.',
};

/** Strava's own brand colour, required on its Connect button (third-party brand, not a Wave Tally token). */
const STRAVA_ORANGE = '#fc5200';

/**
 * Paste a Strava activity link. If the user has connected Strava, the activity's GPS data is
 * fetched in the background and analysed straight away. Otherwise they connect first (once),
 * or, if the server has no Strava API credentials, download the file by hand.
 */
export default function StravaImport({ activityId, onActivity, onImport }: Props) {
  const [link, setLink] = useState('');
  const [busy, setBusy] = useState<null | 'resolving' | 'importing'>(null);
  const [error, setError] = useState<string | null>(null);
  const [needsConnect, setNeedsConnect] = useState<string | null>(null);
  const [failedId, setFailedId] = useState<string | null>(null);
  const [status, setStatus] = useState<Status | null>(null);
  const [picking, setPicking] = useState(false);
  const [importingId, setImportingId] = useState<string | null>(null);
  const resumed = useRef(false);

  useEffect(() => {
    fetch('/api/strava/status')
      .then((r) => r.json() as Promise<Status>)
      .then(setStatus, () => setStatus({ configured: false, connected: false, athleteName: null }));
  }, []);

  async function importActivity(id: string) {
    setError(null);
    setFailedId(null);
    setNeedsConnect(null);
    setBusy('importing');
    setImportingId(id);
    try {
      const res = await fetch(`/api/strava/activity/${id}`, { method: 'POST' });
      const data = (await res.json()) as Partial<StravaActivityData> & { error?: string; needsConnect?: boolean; notConfigured?: boolean };
      if (res.ok && data.points) {
        await onImport({ activityId: id, name: data.name, sport: data.sport, points: data.points });
        return; // navigating away
      }
      if (data.needsConnect) {
        setPicking(false);
        setNeedsConnect(id);
        setStatus((s) => (s ? { ...s, connected: false } : s));
      } else if (data.notConfigured) {
        onActivity(id);
      } else {
        setError(data.error ?? 'Couldn’t import that activity.');
        setFailedId(id);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Couldn’t reach the server. Please try again.');
      setFailedId(id);
    }
    setBusy(null);
    setImportingId(null);
  }

  // Resume after returning from "Connect with Strava" (/?strava=<id>, or /?strava=pick to open
  // the activity picker) or show its error.
  useEffect(() => {
    if (resumed.current) return;
    resumed.current = true;
    const params = new URLSearchParams(window.location.search);
    const id = params.get('strava');
    const err = params.get('strava_error');
    if (!id && !err) return;
    window.history.replaceState(null, '', window.location.pathname);
    // Defer so state updates happen outside the effect body.
    queueMicrotask(() => {
      if (err) setError(CALLBACK_ERRORS[err] ?? 'Connecting to Strava failed. Please try again.');
      else if (id === 'pick') setPicking(true);
      else if (id && /^\d{1,20}$/.test(id)) void importActivity(id);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setFailedId(null);
    const parsed = parseStravaLink(link);
    if (!parsed) {
      setError('That doesn’t look like a Strava activity link. It should look like strava.com/activities/1234567890.');
      return;
    }
    let id = parsed.kind === 'activity' ? parsed.activityId : null;
    if (parsed.kind === 'short') {
      setBusy('resolving');
      try {
        const res = await fetch('/api/strava', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ url: parsed.url }),
        });
        const data = (await res.json()) as { activityId?: string; error?: string };
        id = data.activityId ?? null;
        if (!id) setError(data.error ?? 'Couldn’t open that link.');
      } catch {
        setError('Couldn’t reach the server. Please try again.');
      }
      setBusy(null);
    }
    if (!id) return;
    if (status && !status.configured) onActivity(id);
    else await importActivity(id);
  }

  async function disconnect() {
    await fetch('/api/strava/disconnect', { method: 'POST' }).catch(() => undefined);
    setPicking(false);
    setStatus((s) => (s ? { ...s, connected: false, athleteName: null } : s));
  }

  if (activityId) return <ManualDownload activityId={activityId} onCancel={() => onActivity(null)} />;

  if (needsConnect) {
    return (
      <div className="tile space-y-3 p-4">
        <p className="title">Connect Strava to import this activity automatically</p>
        <p className="body-s text-ink-muted">
          You’ll be asked to let Wave Tally read your activities. This is only needed once; after that, pasting a
          link imports the session straight away.
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <a
            href={`/api/strava/connect?activity=${needsConnect}`}
            className="btn focus-ring text-white"
            style={{ background: STRAVA_ORANGE, borderColor: STRAVA_ORANGE }}
          >
            Connect with Strava
          </a>
          <button onClick={() => { onActivity(needsConnect); setNeedsConnect(null); }} className="btn btn-ghost">
            Download the file by hand instead
          </button>
          <button onClick={() => setNeedsConnect(null)} className="btn btn-ghost">
            Cancel
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <form onSubmit={submit} className="space-y-2">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <label htmlFor="strava" className="body-s font-semibold">
            Or paste a Strava activity link
          </label>
          {status?.connected && (
            <span className="body-s text-ink-muted">
              Connected to Strava{status.athleteName ? ` as ${status.athleteName}` : ''} ·{' '}
              <button type="button" onClick={disconnect} className="focus-ring underline underline-offset-[3px]">
                Disconnect
              </button>
            </span>
          )}
        </div>
        <div className="flex gap-2">
          <input
            id="strava"
            value={link}
            onChange={(e) => setLink(e.target.value)}
            placeholder="https://www.strava.com/activities/…"
            inputMode="url"
            autoComplete="off"
            disabled={!!busy}
            className="focus-ring body min-h-12 min-w-0 flex-1 rounded-m border-2 border-line bg-paper px-3 sm:min-h-11"
          />
          <button
            type="submit"
            disabled={!!busy || !link.trim()}
            className="btn btn-secondary"
          >
            {busy && <RackUp size={20} decorative />}
            {busy === 'importing' ? 'Importing from Strava…' : busy === 'resolving' ? 'Opening link…' : 'Next'}
          </button>
        </div>
        {error && (
          <p role="alert" className="body-s font-semibold">
            {error}
            {failedId && (
              <>
                {' '}
                <button type="button" onClick={() => onActivity(failedId)} className="font-normal underline underline-offset-[3px]">
                  Download the file by hand instead
                </button>
              </>
            )}
          </p>
        )}
      </form>
      {status?.configured &&
        (status.connected ? (
          picking ? (
            <StravaPicker
              importingId={importingId}
              onPick={(id) => void importActivity(id)}
              onNeedsConnect={() => {
                setPicking(false);
                setStatus((s) => (s ? { ...s, connected: false, athleteName: null } : s));
              }}
              onClose={() => setPicking(false)}
            />
          ) : (
            <button type="button" onClick={() => setPicking(true)} disabled={!!busy} className="btn btn-secondary">
              Choose from your Strava activities
            </button>
          )
        ) : (
          <div className="space-y-2">
            <p className="body-s font-semibold">Or choose from your recent Strava activities</p>
            <a
              href="/api/strava/connect?pick=1"
              className="btn focus-ring text-white"
              style={{ background: STRAVA_ORANGE, borderColor: STRAVA_ORANGE }}
            >
              Connect with Strava
            </a>
          </div>
        ))}
    </div>
  );
}

function ManualDownload({ activityId, onCancel }: { activityId: string; onCancel: () => void }) {
  return (
    <div className="tile space-y-3 p-4">
      <div className="flex items-start justify-between gap-3">
        <p className="title">
          Strava activity{' '}
          <a href={stravaActivityUrl(activityId)} target="_blank" rel="noopener noreferrer" className="mono underline underline-offset-[3px]">
            {activityId}
          </a>
        </p>
        <button onClick={onCancel} className="btn btn-ghost min-h-0 py-1">
          Cancel
        </button>
      </div>
      <ol className="body-s list-decimal space-y-3 pl-5">
        <li>
          <a
            href={stravaExportUrl(activityId, 'tcx')}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-primary"
          >
            Download the TCX file from Strava
          </a>
          <span className="mt-2 block text-ink-muted">
            Opens Strava, which downloads the file. You need to be logged in, and it must be your own activity.
            Didn’t work?{' '}
            <a href={stravaExportUrl(activityId, 'gpx')} target="_blank" rel="noopener noreferrer" className="underline underline-offset-[3px]">
              Try the GPX file
            </a>
            .
          </span>
        </li>
        <li>Drop the downloaded file in the box above (it’s usually in your Downloads folder).</li>
      </ol>
    </div>
  );
}
