/** Builds the playtest JSON that the flight recorder in Settings downloads. */
import { VERSION_COMPACT } from '../version';
import type { RunChoiceRecord } from './choiceLog';
import {
  summarizeTelemetryLog,
  type EncounterTelemetryRecord,
  type TelemetryAggregateSummary,
} from './telemetryLog';

export const RECENT_RUNS_EXPORTED = 5;

export interface TelemetryExport {
  exportedAt: string;
  version: string;
  summary: TelemetryAggregateSummary;
  encounters: EncounterTelemetryRecord[];
  choices: RunChoiceRecord[];
}

/**
 * Pass `latestRuns` to keep only that many of the newest runs.
 * Runs abandoned before their first fight do not count towards it and are left out.
 */
export function buildTelemetryExport(
  encounters: readonly EncounterTelemetryRecord[],
  choices: readonly RunChoiceRecord[],
  latestRuns?: number
): TelemetryExport {
  let keptEncounters = [...encounters];
  let keptChoices = [...choices];
  if (latestRuns !== undefined) {
    const newestFirst = [...new Set(encounters.map((e) => e.runId).reverse())];
    const kept = new Set(newestFirst.slice(0, latestRuns));
    keptEncounters = keptEncounters.filter((e) => kept.has(e.runId));
    keptChoices = keptChoices.filter((c) => kept.has(c.runId));
  }
  return {
    exportedAt: new Date().toISOString(),
    version: VERSION_COMPACT,
    summary: summarizeTelemetryLog(keptEncounters),
    encounters: keptEncounters,
    choices: keptChoices,
  };
}
