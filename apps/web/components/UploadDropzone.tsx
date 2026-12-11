'use client';

import { analyzeTrack, parseTrack, type TrackPoint } from '@wave-tally/core';
import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import { saveSession, type SessionMeta } from '@/lib/storage';
import StravaImport, { type StravaActivityData } from './StravaImport';

const MAX_BYTES = 50 * 1024 * 1024;

export default function UploadDropzone() {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [stravaId, setStravaId] = useState<string | null>(null);

  async function handleFile(file: File, fromStrava = true) {
    setError(null);
    if (!/\.(gpx|tcx)$/i.test(file.name)) {
      setError('Try a .gpx or .tcx file.');
      return;
    }
    if (file.size > MAX_BYTES) {
      setError('It’s over 50 MB, which is bigger than any surf session should be.');
      return;
    }
    setBusy(true);
    try {
      const track = parseTrack(await file.text(), file.name);
      await saveAndOpen({
        points: track.points,
        name: track.name?.trim() || file.name.replace(/\.(gpx|tcx)$/i, ''),
        filename: file.name,
        format: track.format,
        stravaActivityId: (fromStrava && stravaId) || undefined,
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not read that file.');
      setBusy(false);
    }
  }

  async function saveAndOpen(s: {
    points: TrackPoint[];
    name: string;
    filename: string;
    format: SessionMeta['format'];
    stravaActivityId?: string;
  }) {
    const analysis = analyzeTrack(s.points);
    const id = crypto.randomUUID();
    await saveSession({
      id,
      ...s,
      createdAt: Date.now(),
      start: analysis.summary.start,
      waveCount: analysis.summary.waveCount,
      inWaterS: analysis.summary.inWaterS,
    });
    router.push(`/session/${id}`);
  }

  async function importFromStrava(a: StravaActivityData) {
    await saveAndOpen({
      points: a.points,
      name: a.name?.trim() || `Strava activity ${a.activityId}`,
      filename: `Strava activity ${a.activityId}`,
      format: 'strava',
      stravaActivityId: a.activityId,
    });
  }

  return (
    <section id="upload" className="scroll-mt-24 space-y-4">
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
        className={`focus-ring flex cursor-pointer flex-col items-center justify-center gap-3 rounded-m border-2 border-dashed border-line px-6 py-12 text-center ${
          dragging ? 'bg-glass' : 'bg-paper hover:bg-surface'
        }`}
      >
        <p className="title">
          {busy ? 'Reading your session…' : stravaId ? 'Drop the file you downloaded from Strava' : 'Drop a GPX or TCX file here'}
        </p>
        <span className="btn btn-secondary pointer-events-none">Choose a file</span>
        <p className="body-s text-ink-muted">GPX or TCX from your watch, Strava or Garmin Connect</p>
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
      {error && (
        <p role="alert" className="tile body-s border-l-[6px] px-4 py-3">
          <span className="font-semibold">Couldn’t read that file.</span> {error}
        </p>
      )}
      <StravaImport activityId={stravaId} onActivity={setStravaId} onImport={importFromStrava} />
      <p className="body-s text-ink-muted">
        No file handy?{' '}
        <button
          className="focus-ring font-semibold text-ink underline underline-offset-[3px] disabled:opacity-50"
          disabled={busy}
          onClick={async () => {
            const text = await fetch('/demo-session.gpx').then((r) => r.text());
            void handleFile(new File([text], 'kaisers-demo.gpx'), false);
          }}
        >
          Try a real session from Kaisers, Waikiki
        </button>
      </p>
    </section>
  );
}
