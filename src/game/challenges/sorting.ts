/** The Sorting Room: laying out a barrel under a rule, and what is wrong with it. */
import { compileBarrelPlan } from '../chainCompiler';
import { buildPlainLanguageChainReadout, describeIdleModule } from '../chainReadout';
import { reverseBarrel } from '../relics/relicOffers';
import type { BarrelState, CastNode, CastPlan, ModuleItem } from '../types';
import type { SortingRule } from './flightLogs';

export interface TrayPlace {
  place: 'slot' | 'tray';
  index: number;
}

export const SORTING_RULES: Record<SortingRule, { name: string; text: string }> = {
  free: { name: 'Any order', text: 'Sort it however you like.' },
  jammed: { name: 'Slot 1 is jammed', text: 'Five slots left. Choose what stays on the tray.' },
  reversed: { name: 'It fires right to left', text: 'The last slot goes first today.' },
  welded: {
    name: 'Slots 3 and 4 are welded',
    text: 'Together they must hold a gun and something that helps it.',
  },
};

export const isJammed = (rule: SortingRule, slot: number): boolean =>
  rule === 'jammed' && slot === 0;
export const isWelded = (rule: SortingRule, slot: number): boolean =>
  rule === 'welded' && (slot === 2 || slot === 3);

/** Swaps two places. Taking from the tray into an empty slot closes the gap on the tray. */
export function moveOnTray(
  barrel: BarrelState,
  from: TrayPlace,
  to: TrayPlace,
  rule: SortingRule
): BarrelState {
  if ([from, to].some((p) => p.place === 'slot' && isJammed(rule, p.index))) return barrel;
  const slots = [...barrel.slots];
  const tray: (ModuleItem | null)[] = [...barrel.reserve];
  const read = (p: TrayPlace) => (p.place === 'slot' ? slots : tray)[p.index] ?? null;
  const write = (p: TrayPlace, item: ModuleItem | null) => {
    (p.place === 'slot' ? slots : tray)[p.index] = item;
  };
  const moving = read(from);
  if (!moving) return barrel;
  const displaced = read(to);
  write(to, moving);
  write(from, displaced);
  return { ...barrel, slots, reserve: tray.filter((m): m is ModuleItem => Boolean(m)) };
}

/** A jammed slot drops its module back on the tray. */
export function applyRule(barrel: BarrelState, rule: SortingRule): BarrelState {
  const first = barrel.slots[0];
  if (rule !== 'jammed' || !first) return barrel;
  return { ...barrel, slots: [null, ...barrel.slots.slice(1)], reserve: [...barrel.reserve, first] };
}

/** The barrel in the order it fires. */
export function getFiringBarrel(barrel: BarrelState, rule: SortingRule): BarrelState {
  return rule === 'reversed' ? reverseBarrel(barrel) : barrel;
}

export interface SortingCheck {
  plan: CastPlan;
  headline: string;
  /** Why a module in the barrel does nothing, by slot as the player sees it. */
  idle: Record<number, string>;
  /** Why the plane cannot take off like this. */
  problem: string | null;
  /** Every usable slot filled, and every module in it working. */
  tidy: boolean;
}

/** Guns waiting on a trigger that never comes: nothing in the sorting room freezes. */
function findDeadPayloads(nodes: readonly CastNode[], dead = false): number[] {
  return nodes.flatMap((n) => [
    ...(dead ? [n.sourceSlotIndex] : []),
    ...n.triggers.flatMap((t) => findDeadPayloads([t.payload], dead || t.type === 'on_shatter')),
  ]);
}

function weldHolds(barrel: BarrelState, idle: Record<number, string>): boolean {
  const [left, right] = [barrel.slots[2], barrel.slots[3]];
  if (!left || !right || idle[2] || idle[3]) return false;
  const helpsNext = left.kind !== 'projectile' && right.kind === 'projectile';
  const helpsPrevious = left.kind === 'projectile' && right.kind === 'trigger';
  return helpsNext || helpsPrevious;
}

export function checkSorting(barrel: BarrelState, rule: SortingRule): SortingCheck {
  const firing = getFiringBarrel(barrel, rule);
  const plan = compileBarrelPlan(firing);
  const seen = (firingSlot: number) =>
    rule === 'reversed' ? barrel.slotCount - 1 - firingSlot : firingSlot;

  const idle: Record<number, string> = {};
  for (const i of plan.unusedSlotIndices) idle[seen(i)] = describeIdleModule(plan, firing, i) ?? 'Needs a gun after it';
  for (const i of plan.unwiredTriggerIndices) idle[seen(i)] = describeIdleModule(plan, firing, i) ?? 'Needs a gun on both sides';
  for (const i of findDeadPayloads(plan.blocks.flatMap((b) => b.rootNodes))) {
    idle[seen(i)] = 'Waits for a frozen cat';
  }
  barrel.slots.forEach((m, i) => {
    if (m?.archetypeId === 'on_shatter_trigger') idle[i] = 'Nothing here freezes';
  });

  let problem: string | null = null;
  if (plan.blocks.length === 0) problem = 'Nothing will fire. Put a gun in the barrel.';
  else if (rule === 'welded' && !weldHolds(barrel, idle)) problem = 'Slots 3 and 4 need a gun and something that helps it.';

  const allFilled = Array.from({ length: barrel.slotCount }, (_, i) => i).every(
    (i) => isJammed(rule, i) || barrel.slots[i]
  );
  return {
    plan,
    headline: buildPlainLanguageChainReadout(plan, firing).headline,
    idle,
    problem,
    tidy: allFilled && Object.keys(idle).length === 0 && problem === null,
  };
}
