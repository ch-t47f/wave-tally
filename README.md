# Wave Tally

Analyse a surf session's GPS file (GPX or TCX): count the waves caught and show per-wave stats,
a session summary, a map of every ride, a speed chart and a session timeline.

Files are parsed and analysed **in the browser**; nothing is uploaded. Recent sessions are kept in
the browser's IndexedDB. Strava link import is stubbed (`/api/strava` returns 501) until the
Strava → TCX details are in.

## Layout

| Path | What |
|---|---|
| `packages/core` | `@wave-tally/core`: platform-independent TypeScript engine (parsing, preprocessing, wave detection, stats). No DOM/Node APIs, so the future mobile app can reuse it. |
| `apps/web` | Next.js 16 web app (App Router, Tailwind, Leaflet + OpenStreetMap, Recharts). |

## Commands

```bash
npm install
npm run dev          # web app on http://localhost:3000
npm test             # core unit tests + real-fixture accuracy check
npm run build        # typecheck core, production build of web
npm run sample -w @wave-tally/core -- apps/web/public/sample-session.gpx   # regenerate the simulated sample
```

## How wave detection works (v1 heuristic)

1. **Clean**: sort, de-duplicate, drop GPS spikes (> 15 m/s), resample to 1 Hz, median-smooth speed.
2. **Find rides**: stretches where speed reaches 2.5 m/s (~9 km/h), extended outward while above
   1.8 m/s, merging dips of 2 s or less; keep those ≥ 3 s and ≥ 15 m.
3. **Shoreward check**: rides go toward the beach. The shoreward direction is the weighted mean
   heading of the rides; anything heading > 100° away (fast paddle-outs, rips) is dropped.
4. **Time in water**: leading/trailing track further shoreward than where any ride ended
   (+15 m) is treated as the beach and excluded.
5. **Paddling**: movement outside rides, measured over 5 s chunks so GPS jitter while sitting
   doesn't count.

All thresholds are adjustable per session in the UI (**Detection settings**).

Known limitations, to tune with real sessions in `packages/core/fixtures/`:
- The time-in-water trim also cuts paddling between the beach and where rides end (matters at
  point/reef breaks where rides finish well out).
- Sparse recordings (> 3 s between points) miss short rides; the app warns when this happens.
- Fewer than 3 rides → no shoreward estimate, so paddle-outs aren't filtered.
