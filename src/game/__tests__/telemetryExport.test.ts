import { describe, expect, it } from 'vitest';
import type { RunChoiceRecord } from '../persistence/choiceLog';
import { buildTelemetryExport } from '../persistence/telemetryExport';
import type { EncounterTelemetryRecord } from '../persistence/telemetryLog';

const fight = (runId: string, durationSec: number) =>
  ({
    runId,
    durationSec,
    outcome: 'clear',
    damageTakenHull: 0,
    hitsTaken: 0,
    repairRivetsDropped: 0,
  }) as EncounterTelemetryRecord;
const choice = (runId: string) => ({ runId, kind: 'route' }) as RunChoiceRecord;
const runIds = (records: { runId: string }[]) => records.map((r) => r.runId);

describe('telemetry export', () => {
  const encounters = [fight('a', 90), fight('b', 10), fight('b', 20), fight('c', 30)];
  const choices = [choice('a'), choice('b'), choice('c'), choice('quit_before_fighting')];

  it('exports the whole log by default', () => {
    const out = buildTelemetryExport(encounters, choices);
    expect(out.encounters).toEqual(encounters);
    expect(out.choices).toEqual(choices);
  });

  it('keeps every fight and choice of the newest runs, and summarizes only those', () => {
    const out = buildTelemetryExport(encounters, choices, 2);
    expect(runIds(out.encounters)).toEqual(['b', 'b', 'c']);
    expect(runIds(out.choices)).toEqual(['b', 'c']);
    expect(out.summary).toMatchObject({ totalEncounters: 3, avgDurationSec: 20 });
  });

  it('exports everything flown when there are fewer runs than asked for', () => {
    const out = buildTelemetryExport(encounters, choices, 5);
    expect(out.encounters).toEqual(encounters);
    expect(runIds(out.choices)).toEqual(['a', 'b', 'c']);
  });
});
