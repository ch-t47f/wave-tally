/** Writes a simulated surf session GPX (for demos and manual testing): tsx scripts/make-sample.ts <out.gpx> */
import { writeFileSync } from 'node:fs';
import { synthTrack, toGpx, typicalSession } from '../test/synthetic';

const out = process.argv[2] ?? 'sample-session.gpx';
writeFileSync(
  out,
  toGpx(synthTrack(typicalSession(14, { ripPaddles: 2, seed: 7 }), {
      seed: 7,
      // South-facing beach (Malibu), so 'shoreward = north' in the simulator matches the map. 7am local.
      origin: { lat: 34.0358, lon: -118.6795 },
      start: Date.UTC(2026, 0, 10, 15, 0, 0),
    })).replace('<name>Test</name>', '<name>Simulated session</name>'),
);
console.log(`wrote ${out}`);
