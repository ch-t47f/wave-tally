# Real session fixtures

Drop real GPX/TCX surf sessions here and list them in `expected.json` with the number of waves
you actually caught (count them from memory, a video, or your watch's own surf count):

```json
[
  { "file": "2026-01-10-malibu.gpx", "waves": 14, "device": "Garmin Fenix 7, 1s recording" }
]
```

`npm test` then checks each detected count is within ±1 wave (or ±10% for big sessions) and
prints a table of expected vs detected, which is what we use to tune the detection defaults.
GPS tracks reveal where you surf and live; don't commit files you don't want in the repo.
