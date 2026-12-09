'use client';

import { parseStravaLink, stravaActivityUrl, stravaExportUrl } from '@wave-tally/core';
import { useState } from 'react';

interface Props {
  activityId: string | null;
  onActivity: (activityId: string | null) => void;
}

/**
 * Strava only lets an activity's owner download its file, while logged in on strava.com.
 * So we turn the pasted link into an export link the user's own browser opens; the downloaded
 * file is then dropped into the upload area as usual.
 */
export default function StravaImport({ activityId, onActivity }: Props) {
  const [link, setLink] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const parsed = parseStravaLink(link);
    if (!parsed) {
      setError('That doesn’t look like a Strava activity link. It should look like strava.com/activities/1234567890.');
      return;
    }
    if (parsed.kind === 'activity') {
      onActivity(parsed.activityId);
      return;
    }
    setBusy(true);
    try {
      const res = await fetch('/api/strava', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ url: parsed.url }),
      });
      const data = (await res.json()) as { activityId?: string; error?: string };
      if (data.activityId) onActivity(data.activityId);
      else setError(data.error ?? 'Couldn’t open that link.');
    } catch {
      setError('Couldn’t reach the server. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  if (activityId) {
    return (
      <div className="space-y-3 rounded-xl border border-wave bg-card p-4">
        <div className="flex items-start justify-between gap-3">
          <p className="font-medium">
            Strava activity{' '}
            <a href={stravaActivityUrl(activityId)} target="_blank" rel="noopener noreferrer" className="tabular underline">
              {activityId}
            </a>
          </p>
          <button onClick={() => onActivity(null)} className="text-sm text-muted hover:text-foreground">
            Cancel
          </button>
        </div>
        <ol className="list-decimal space-y-3 pl-5 text-sm">
          <li>
            <a
              href={stravaExportUrl(activityId, 'tcx')}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-block rounded-lg bg-wave px-3 py-1.5 font-medium text-white hover:opacity-90"
            >
              Download the TCX file from Strava
            </a>
            <span className="mt-1 block text-muted">
              Opens Strava, which downloads the file. You need to be logged in, and it must be your own activity.
              Didn’t work?{' '}
              <a href={stravaExportUrl(activityId, 'gpx')} target="_blank" rel="noopener noreferrer" className="underline">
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

  return (
    <form onSubmit={submit} className="space-y-2">
      <label htmlFor="strava" className="block text-sm text-muted">
        Or paste a Strava activity link
      </label>
      <div className="flex gap-2">
        <input
          id="strava"
          value={link}
          onChange={(e) => setLink(e.target.value)}
          placeholder="https://www.strava.com/activities/…"
          inputMode="url"
          autoComplete="off"
          className="min-w-0 flex-1 rounded-lg border border-border bg-card px-3 py-2 text-sm"
        />
        <button
          type="submit"
          disabled={busy || !link.trim()}
          className="rounded-lg border border-border bg-card px-4 py-2 text-sm font-medium hover:bg-background disabled:opacity-50"
        >
          {busy ? 'Opening…' : 'Next'}
        </button>
      </div>
      {error && (
        <p role="alert" className="text-sm text-red-700 dark:text-red-300">
          {error}
        </p>
      )}
    </form>
  );
}
