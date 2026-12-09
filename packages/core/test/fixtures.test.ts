/**
 * Accuracy check against real sessions. Put files in packages/core/fixtures/ and list them in
 * fixtures/expected.json as [{ "file": "x.gpx", "waves": 12, "device": "Garmin ..." }].
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { analyzeFile } from '../src';

interface Expected {
  file: string;
  waves: number;
  device?: string;
}

const dir = join(__dirname, '..', 'fixtures');
const manifest = join(dir, 'expected.json');
const cases: Expected[] = existsSync(manifest) ? JSON.parse(readFileSync(manifest, 'utf8')) : [];

describe.skipIf(cases.length === 0)('real session fixtures', () => {
  const rows: Record<string, unknown>[] = [];

  it.each(cases)('$file', ({ file, waves, device }) => {
    const { analysis } = analyzeFile(readFileSync(join(dir, file), 'utf8'), file);
    const detected = analysis.summary.waveCount;
    rows.push({ file, device, expected: waves, detected, diff: detected - waves });
    const tolerance = Math.max(1, Math.round(waves * 0.1));
    expect(Math.abs(detected - waves)).toBeLessThanOrEqual(tolerance);
  });

  it('summary', () => {
    console.table(rows);
  });
});
