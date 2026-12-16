'use client';

import { analyzeTrack, breakLabel, parseTrack, type TrackPoint } from '@wave-tally/core';
import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import { newSessionId, saveSession, type SessionMeta } from '@/lib/storage';
import { TallyLoader, tallyBeat } from './Loader';
import StravaImport, { type StravaActivityData } from './StravaImport';

const MAX_BYTES = 50 * 1024 * 1024;
/** Longest the wave tally plays for, however many waves were found. */
const TALLY_MAX_MS = 4000;
/** Hold on the final count before handing over to the session page. */
const HOLD_MS = 700;
/** Pause after the last stroke before the label lands on the final count. */
const BEAT_PAUSE_MS = 260;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export default function UploadDropzone() {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [stravaId, setStravaId] = useState<string | null>(null);
  /** Session processing, shown with the Tally loader: waves found so far, and whether it has finished. */
  const [processing, setProcessing] = useState<{ count: number | null; done: boolean } | null>(null);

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
    setProcessing({ count: null, done: false });
    try {
      const text = await file.text();
      await sleep(0); // let the loader paint before parsing blocks the main thread
      const track = parseTrack(text, file.name);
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
      setProcessing(null);
    }
  }

  async function saveAndOpen(s: {
    points: TrackPoint[];
    name: string;
    filename: string;
    format: SessionMeta['format'];
    stravaActivityId?: string;
  }) {
    setProcessing({ count: null, done: false });
    const analysis = analyzeTrack(s.points);
    const id = newSessionId();
    const spot = analysis.spot;
    await saveSession({
      id,
      ...s,
      // Name the session after the break when we know it; the file's own name is usually generic.
      name: spot ? breakLabel(spot) : s.name,
      nameFrom: spot ? 'break' : 'file',
      createdAt: Date.now(),
      start: analysis.summary.start,
      waveCount: analysis.summary.waveCount,
      inWaterS: analysis.summary.inWaterS,
    });
    await tallyWaves(analysis.summary.waveCount);
    router.push(`/session/${id}`);
  }

  /**
   * Stamp one tally stroke per wave found, in the order they were ridden, on the loader's beat
   * (sped up so it never runs past TALLY_MAX_MS), then land on the final count.
   * Reduced motion skips straight to the count.
   */
  async function tallyWaves(n: number) {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!reduced && n > 0) {
      const scale = Math.min(1, TALLY_MAX_MS / Math.max(1, tallyBeat(n - 1)));
      let elapsed = 0;
      for (let i = 0; i < n; i++) {
        const at = tallyBeat(i) * scale;
        await sleep(at - elapsed);
        elapsed = at;
        setProcessing({ count: i + 1, done: false });
      }
      await sleep(BEAT_PAUSE_MS);
    }
    setProcessing({ count: n, done: true });
    await sleep(HOLD_MS);
  }

  async function importFromStrava(a: StravaActivityData) {
    try {
      await saveAndOpen({
        points: a.points,
        name: a.name?.trim() || `Strava activity ${a.activityId}`,
        filename: `Strava activity ${a.activityId}`,
        format: 'strava',
        stravaActivityId: a.activityId,
      });
    } catch (e) {
      setProcessing(null);
      throw e; // StravaImport shows the error
    }
  }

  return (
    <section id="upload" className="scroll-mt-24 space-y-4">
      {processing ? (
        // One loader per screen: the tally replaces the upload controls until the session opens.
        <div className="flex flex-col items-center justify-center rounded-m border-2 border-dashed border-line bg-paper px-6 py-12">
          <TallyLoader count={processing.count} done={processing.done} />
        </div>
      ) : (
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
            {stravaId ? 'Drop the file you downloaded from Strava' : 'Drop a GPX or TCX file here'}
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
      )}
      {!processing && error && (
        <p role="alert" className="tile body-s border-l-[6px] px-4 py-3">
          <span className="font-semibold">Couldn’t read that file.</span> {error}
        </p>
      )}
      {/* Stays mounted while processing so a failed Strava import can still show its error. */}
      <div hidden={!!processing}>
        <StravaImport activityId={stravaId} onActivity={setStravaId} onImport={importFromStrava} />
      </div>
      {!processing && (
        <p className="body-s text-ink-muted">
          No file handy?{' '}
          <button
            className="focus-ring font-semibold text-ink underline underline-offset-[3px] disabled:opacity-50"
            disabled={busy}
            onClick={async () => {
              setError(null);
              setProcessing({ count: null, done: false });
              try {
                const res = await fetch('/demo-session.gpx');
                if (!res.ok) throw new Error();
                void handleFile(new File([await res.text()], 'kaisers-demo.gpx'), false);
              } catch {
                setProcessing(null);
                setError('Couldn’t load the demo session. Check your connection and try again.');
              }
            }}
          >
            Try a real session from Kaisers, Waikiki
          </button>
        </p>
      )}
    </section>
  );
}
