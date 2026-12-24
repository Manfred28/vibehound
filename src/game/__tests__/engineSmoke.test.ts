import { describe, expect, it } from 'vitest';
import {
  buildStandardTraceCases,
  runHeadlessTraceCase,
} from '../../../scripts/lib/headlessEngine';

describe('WinghoundEngine roguelike headless smoke', () => {
  it('runs all standard roguelike traces cleanly without NaN and with deterministic replay', () => {
    const cases = buildStandardTraceCases();
    expect(cases.length).toBeGreaterThanOrEqual(4);

    for (const tc of cases) {
      const res = runHeadlessTraceCase(tc);
      expect(res.hadNaN, `${tc.id} had NaN`).toBe(false);
      expect(res.framesStepped, `${tc.id} frames`).toBeGreaterThan(0);
      expect(res.rootShotsFired, `${tc.id} fired shots`).toBeGreaterThan(0);
      expect(res.dashesUsed, `${tc.id} used Barrel-Roll`).toBeGreaterThan(0);
    }

    // Determinism check on first trace case
    const runA = runHeadlessTraceCase(cases[0]);
    const runB = runHeadlessTraceCase(cases[0]);
    expect(runA).toEqual(runB);
  });
});
