/**
 * Draft and barrel-ordering choices shared by both halves of `npm run run-sim`.
 */
import { compileBarrelPlan } from '../../src/game/chainCompiler';
import { addOrFuseModuleInBarrel } from '../../src/game/ordnance/draftPool';
import { isLinkModule } from '../../src/game/ordnance/gunFit';
import type { BarrelState, ModuleItem, RelicId } from '../../src/game/types';

export function pickBestDraftChoice(
  barrel: BarrelState,
  choices: ModuleItem[],
  relicIds: readonly RelicId[],
  spreadMult: number
): ModuleItem | null {
  let best: ModuleItem | null = null;
  let bestScore = -Infinity;

  for (const mod of choices) {
    const res = addOrFuseModuleInBarrel(barrel, mod);
    if (res.result === 'full') continue;
    const plan = compileBarrelPlan(res.barrel, relicIds, spreadMult);
    const penalty =
      plan.unwiredTriggerIndices.length * 40 + plan.unusedSlotIndices.length * 25;
    // A trigger with no gun to link, in the last open slot, can never be put to use.
    const isDeadEnd =
      mod.kind === 'trigger' &&
      plan.unwiredTriggerIndices.length > 0 &&
      res.barrel.slots.slice(0, res.barrel.slotCount).every(Boolean);
    const score = isDeadEnd ? -penalty - 1000 : plan.estimatedDps - penalty;
    if (score > bestScore) {
      bestScore = score;
      best = mod;
    }
  }
  return best ?? choices[0] ?? null;
}

export function optimizeBarrelOrder(
  barrel: BarrelState,
  relicIds: readonly RelicId[],
  spreadMult: number
): BarrelState {
  const items = barrel.slots.filter((m): m is ModuleItem => Boolean(m));
  const linkMods = items.filter((m) => isLinkModule(m.archetypeId));
  const mods = items.filter(
    (m) => (m.kind === 'modifier' || m.kind === 'multicast') && !isLinkModule(m.archetypeId)
  );
  const projs = items.filter((m) => m.kind === 'projectile');
  const trigs = items.filter((m) => m.kind === 'trigger');

  const toCandidate = (ordered: ModuleItem[]): BarrelState => {
    const padded: (ModuleItem | null)[] = [...ordered];
    while (padded.length < barrel.slotCount) padded.push(null);
    return { ...barrel, slots: padded.slice(0, barrel.slotCount) };
  };

  let bestBarrel = barrel;
  let bestDps = compileBarrelPlan(barrel, relicIds, spreadMult).estimatedDps;

  const tryOrder = (ordered: ModuleItem[]) => {
    const candidate = toCandidate(ordered);
    const dps = compileBarrelPlan(candidate, relicIds, spreadMult).estimatedDps;
    if (dps >= bestDps) {
      bestDps = dps;
      bestBarrel = candidate;
    }
  };

  if (projs.length > 0) {
    const base: ModuleItem[] = [...mods, projs[0]];
    const gapInsertIndices: number[] = [];
    for (let i = 1; i < projs.length; i += 1) {
      gapInsertIndices.push(base.length);
      if (trigs[i - 1]) base.push(trigs[i - 1]);
      base.push(projs[i]);
    }
    for (let t = Math.max(0, projs.length - 1); t < trigs.length; t += 1) {
      base.push(trigs[t]);
    }

    if (linkMods.length === 0 || gapInsertIndices.length === 0) {
      tryOrder([...base, ...linkMods]);
    } else {
      // Try placing link cards into each gap between guns so the test pilot uses them.
      for (const gapIdx of gapInsertIndices) {
        tryOrder([...base.slice(0, gapIdx), ...linkMods, ...base.slice(gapIdx)]);
      }
    }
  } else {
    tryOrder(items);
  }

  return bestBarrel;
}
