/**
 * Winghound Roguelike Run Simulator (docs/VERIFICATION_RULES.md).
 *
 * Part 2 flies full 3-act runs on the real engine and prints a combat report (`lib/combatReport.ts`).
 * `--runs N` sets the runs per launch plane and ascension (default 10), `--asc 0,1,2` the ranks
 * (default 0 and 3). `--ledger` gives each rank the Crew Ledger upgrades its players can own.
 *
 * Part 1 walks 200 draft-only runs across all 4 Starter Planes to verify:
 *  - Act 1 DeadDraft@N3 rate (< 5% target)
 *  - Clean 4 -> 6 -> 8 barrel slot progression
 *  - Tag-gated payoff safety (no orphaned payoffs without matching enablers)
 *  - Module & Boss pool diversity across runs
 */

import { ALL_STARTER_PLANE_IDS, getStarterPlane } from '../src/game/airframes/starterPlanes';
import { compileBarrelPlan } from '../src/game/chainCompiler';
import { compileFlatDefenseProfile } from '../src/game/flight/defense';
import {
  addOrFuseModuleInBarrel,
  createStarterBarrel,
  expandBarrelSlots,
  hasAcidEnabler,
  hasFireEnabler,
  hasFrostEnabler,
  rollModuleDraftChoices,
} from '../src/game/ordnance/draftPool';
import { rollRelicOffer } from '../src/game/relics/relicOffers';
import { flyCombatRuns, flyFreshChartRuns, printCombatReport } from './lib/combatReport';
import { optimizeBarrelOrder, pickBestDraftChoice } from './lib/barrelPolicy';
import {
  createSeededRng,
  generateRunMap,
  getActMap,
  getReachableNodeIds,
} from '../src/game/runMap/mapGenerator';
import type { RelicId, StarterPlaneId } from '../src/game/types';
import { rollAirframeRetrofitChoices } from '../src/game/upgrades/airframeRetrofits';

const TOTAL_RUNS = 200;

const runsFlag = process.argv.indexOf('--runs');
const combatRunsPerSetup = runsFlag >= 0 ? Number(process.argv[runsFlag + 1]) : 10;
if (!Number.isInteger(combatRunsPerSetup) || combatRunsPerSetup < 1) {
  console.error('--runs needs a whole number of at least 1.');
  process.exit(1);
}

let deadDraftAtN3Count = 0;
let orphanedPayoffCount = 0;
let slotExpansionViolations = 0;
const bossesSeen = new Set<string>();
const modulesDrafted = new Map<string, number>();

for (let i = 0; i < TOTAL_RUNS; i += 1) {
  const seed = 1000 + i * 37;
  const rng = createSeededRng(seed);
  const planeId: StarterPlaneId = ALL_STARTER_PLANE_IDS[i % ALL_STARTER_PLANE_IDS.length];
  const plane = getStarterPlane(planeId);

  const map = generateRunMap(seed);
  let barrel = createStarterBarrel(planeId);
  const relicIds: RelicId[] = [plane.starterRelicId];
  let draftsCompleted = 0;

  for (const act of [1, 2, 3] as const) {
    const actMap = getActMap(map, act);
    bossesSeen.add(actMap.bossKind);
    let currentNodeId: string | null = null;

    for (let step = 0; step < actMap.rows; step += 1) {
      const reachable: string[] = Array.from(getReachableNodeIds(actMap, currentNodeId));
      if (reachable.length === 0) break;
      const chosenId: string = reachable[Math.floor(rng() * reachable.length)];
      const node = actMap.nodes.find((n) => n.id === chosenId)!;
      currentNodeId = node.id;

      const def = compileFlatDefenseProfile(planeId, relicIds, [], barrel.retrofits, 0);

      if (node.type === 'skirmish' || node.type === 'elite' || node.type === 'sky_event') {
        const choices = rollModuleDraftChoices({
          barrel,
          relicIds,
          isFirstDraft: draftsCompleted === 0,
          count: 3,
          rng,
        });

        // Verify tag-gated payoffs never appear without matching enablers
        for (const c of choices) {
          if (c.tags.includes('fire_payoff') && !hasFireEnabler(barrel, relicIds)) {
            orphanedPayoffCount += 1;
          }
          if (c.tags.includes('frost_payoff') && !hasFrostEnabler(barrel)) {
            orphanedPayoffCount += 1;
          }
          if (c.tags.includes('acid_payoff') && !hasAcidEnabler(barrel)) {
            orphanedPayoffCount += 1;
          }
        }

        const pick = pickBestDraftChoice(barrel, choices, relicIds, def.spreadReductionMult);
        if (pick) {
          const added = addOrFuseModuleInBarrel(barrel, pick);
          if (added.result !== 'full') {
            barrel = optimizeBarrelOrder(added.barrel, relicIds, def.spreadReductionMult);
            modulesDrafted.set(pick.archetypeId, (modulesDrafted.get(pick.archetypeId) ?? 0) + 1);
          }
        }
        draftsCompleted += 1;

        if (node.type === 'elite') {
          const relic = rollRelicOffer({ ownedRelicIds: relicIds, barrel, rng });
          if (relic) relicIds.push(relic.id);
        }

        if (act === 1 && draftsCompleted === 3) {
          const planAtN3 = compileBarrelPlan(barrel, relicIds, def.spreadReductionMult);
          if (
            planAtN3.blocks.length === 0 ||
            planAtN3.unwiredTriggerIndices.length > 0 ||
            planAtN3.unusedSlotIndices.length > 0
          ) {
            deadDraftAtN3Count += 1;
          }
        }
      } else if (node.type === 'boss') {
        if (act < 3) {
          const expectedSlots = act === 1 ? 6 : 8;
          barrel = expandBarrelSlots(barrel, 2);
          if (barrel.slotCount !== expectedSlots) {
            slotExpansionViolations += 1;
          }
          const rets = rollAirframeRetrofitChoices(barrel.retrofits, 3, rng);
          if (rets[0]) {
            barrel = { ...barrel, retrofits: [...barrel.retrofits, rets[0].id] };
          }
        }
      }
    }
  }
}

const deadDraftPct = (deadDraftAtN3Count / TOTAL_RUNS) * 100;
console.log('=== Winghound Roguelike 200-Run Simulator ===');
console.log(`Runs simulated:           ${TOTAL_RUNS}`);
console.log(`Act 1 DeadDraft@N3:       ${deadDraftAtN3Count}/${TOTAL_RUNS} (${deadDraftPct.toFixed(2)}%)`);
console.log(`Orphaned status payoffs:  ${orphanedPayoffCount}`);
console.log(`Slot expansion errors:    ${slotExpansionViolations}`);
console.log(`Unique Bosses seen:       ${bossesSeen.size}/9`);
console.log(`Unique Modules drafted:   ${modulesDrafted.size}`);

if (deadDraftPct >= 5) {
  console.error(`FAIL: Act 1 DeadDraft@N3 (${deadDraftPct.toFixed(2)}%) exceeded 5% guardrail.`);
  process.exit(1);
}
if (orphanedPayoffCount > 0 || slotExpansionViolations > 0) {
  console.error('FAIL: Draft safety or slot expansion invariant violated.');
  process.exit(1);
}
console.log('PASS: All roguelike run invariants satisfied.');

const combatRuns = await flyCombatRuns(combatRunsPerSetup);
printCombatReport(combatRuns);
const freshRuns = await flyFreshChartRuns(combatRunsPerSetup * 3);
const freshWins = freshRuns.filter((r) => r.outcome === 'victory').length;
console.log(`\nFresh chart (new save, Barnaby, Ascension 0): ${freshWins}/${freshRuns.length} runs won`);
if (freshWins === 0) {
  console.error('FAIL: A new player could not win a run.');
  process.exit(1);
}
if ([...combatRuns, ...freshRuns].some((r) => r.hadNaN)) {
  console.error('FAIL: A combat run produced NaN positions or hull.');
  process.exit(1);
}
