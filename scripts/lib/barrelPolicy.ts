/**
 * Draft and barrel-ordering choices shared by both halves of `npm run run-sim`.
 */
import { compileBarrelPlan } from '../../src/game/chainCompiler';
import { addOrFuseModuleInBarrel } from '../../src/game/ordnance/draftPool';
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
