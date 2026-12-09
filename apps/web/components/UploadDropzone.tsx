'use client';

import { analyzeFile } from '@wave-tally/core';
import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import { saveSession } from '@/lib/storage';

const MAX_BYTES = 50 * 1024 * 1024;

export default function UploadDropzone() {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleFile(file: File) {
    setError(null);
    if (!/\.(gpx|tcx)$/i.test(file.name)) {
      setError('Please choose a .gpx or .tcx file.');
      return;
    }
    if (file.size > MAX_BYTES) {
      setError('That file is too large (over 50 MB).');
      return;
    }
    setBusy(true);
    try {
      const text = await file.text();
      const { track, analysis } = analyzeFile(text, file.name);
      const id = crypto.randomUUID();
      await saveSession({
        id,
        name: track.name?.trim() || file.name.replace(/\.(gpx|tcx)$/i, ''),
        filename: file.name,
        format: track.format,
        createdAt: Date.now(),
        start: analysis.summary.start,
        waveCount: analysis.summary.waveCount,
        inWaterS: analysis.summary.inWaterS,
        points: track.points,
      });
      router.push(`/session/${id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not read that file.');
      setBusy(false);
    }
  }

  return (
    <section className="space-y-4">
      <div
        role="button"
        tabIndex={0}
        aria-label="Upload a GPX or TCX file"
        onClick={() => input.current?.click()}
        onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && input.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          const f = e.dataTransfer.files[0];
          if (f) void handleFile(f);
        }}
        className={`flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed px-6 py-14 text-center transition-colors ${
          dragging ? 'border-wave bg-wave/10' : 'border-border bg-card hover:border-wave'
        }`}
      >
        <p className="text-lg font-medium">{busy ? 'Analysing…' : 'Drop a GPX or TCX file here'}</p>
        <p className="text-sm text-muted">or click to choose a file</p>
        <input
          ref={input}
          type="file"
          accept=".gpx,.tcx"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void handleFile(f);
            e.target.value = '';
          }}
        />
      </div>
      <p className="text-sm text-muted">
        No file handy?{' '}
        <button
          className="text-wave underline disabled:opacity-60"
          disabled={busy}
          onClick={async () => {
            const text = await fetch('/sample-session.gpx').then((r) => r.text());
            void handleFile(new File([text], 'sample-session.gpx'));
          }}
        >
          Try a simulated sample session
        </button>
      </p>
      {error && (
        <p role="alert" className="rounded-lg border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-900 dark:bg-red-950 dark:text-red-200">
          {error}
        </p>
      )}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <label htmlFor="strava" className="text-sm text-muted">
          Or paste a Strava activity link
        </label>
        <input
          id="strava"
          disabled
          placeholder="https://www.strava.com/activities/…  (coming soon)"
          className="flex-1 rounded-lg border border-border bg-card px-3 py-2 text-sm disabled:opacity-60"
        />
      </div>
    </section>
  );
}
