/** Child process for `combatReport.ts`: flies one run per message and sends the result back. */
import type { AscensionLevel, StarterPlaneId } from '../../src/game/types';
import { runCombatRun } from './combatRun';

export interface CombatJob {
  planeId: StarterPlaneId;
  ascension: AscensionLevel;
  seed: number;
  freshChart?: boolean;
  /** Owns every Crew Ledger upgrade a player at this rank can have. */
  ledger?: boolean;
}

process.on('message', (job: CombatJob) => {
  process.send!(runCombatRun(job.planeId, job.ascension, job.seed, job.freshChart, job.ledger));
});
