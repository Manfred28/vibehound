/**
 * Winghound Roguelike Monte Carlo Run Simulator (docs/VERIFICATION_RULES.md).
 * Simulates 200 full 3-Act runs across all 4 Starter Planes to verify:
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
import { rollRelicOffer } from '../src/game/relics/relicCatalog';
import {
  createSeededRng,
  generateRunMap,
  getActMap,
  getReachableNodeIds,
} from '../src/game/runMap/mapGenerator';
import type { BarrelState, ModuleItem, RelicId, StarterPlaneId } from '../src/game/types';
import { rollAirframeRetrofitChoices } from '../src/game/upgrades/airframeRetrofits';

const TOTAL_RUNS = 200;

function pickBestDraftChoice(
  barrel: BarrelState,
  choices: ModuleItem[],
  relicIds: readonly RelicId[],
  spreadMult: number
): ModuleItem | null {
  let best: ModuleItem | null = null;
  let bestScore = -1;

  for (const mod of choices) {
    const res = addOrFuseModuleInBarrel(barrel, mod);
    if (res.result === 'full') continue;
    const plan = compileBarrelPlan(res.barrel, relicIds, spreadMult);
    const penalty =
      plan.unwiredTriggerIndices.length * 40 + plan.unusedSlotIndices.length * 25;
    const score = plan.estimatedDps - penalty;
    if (score > bestScore) {
      bestScore = score;
      best = mod;
    }
  }
  return best ?? choices[0] ?? null;
}

function optimizeBarrelOrder(
  barrel: BarrelState,
  relicIds: readonly RelicId[],
  spreadMult: number
): BarrelState {
  const items = barrel.slots.filter((m): m is ModuleItem => Boolean(m));
  const mods = items.filter((m) => m.kind === 'modifier' || m.kind === 'multicast');
  const projs = items.filter((m) => m.kind === 'projectile');
  const trigs = items.filter((m) => m.kind === 'trigger');

  // Place modifiers/multicasts before projectiles, and triggers between projectiles
  const ordered: (ModuleItem | null)[] = [];
  if (projs.length > 0) {
    ordered.push(...mods);
    ordered.push(projs[0]);
    for (let i = 1; i < projs.length; i += 1) {
      if (trigs[i - 1]) ordered.push(trigs[i - 1]);
      ordered.push(projs[i]);
    }
    for (let t = Math.max(0, projs.length - 1); t < trigs.length; t += 1) {
      ordered.push(trigs[t]);
    }
  } else {
    ordered.push(...items);
  }

  while (ordered.length < barrel.slotCount) ordered.push(null);
  const candidate: BarrelState = { ...barrel, slots: ordered.slice(0, barrel.slotCount) };
  const origPlan = compileBarrelPlan(barrel, relicIds, spreadMult);
  const candPlan = compileBarrelPlan(candidate, relicIds, spreadMult);
  return candPlan.estimatedDps >= origPlan.estimatedDps ? candidate : barrel;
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
          includePack1: true,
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
          const relic = rollRelicOffer(relicIds, rng);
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
