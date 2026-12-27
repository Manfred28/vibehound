/**
 * Plain-Language Chain Readout for the Pinned Barrel Dock (docs/ORDNANCE_RULES.md).
 */

import { compileBarrelPlan, twinBreechSplitAt } from './chainCompiler';
import { hasFlyingShot, modifierFitsGun } from './ordnance/gunFit';
import { MODULE_BLUEPRINTS } from './ordnance/moduleCatalog';
import type {
  BarrelState,
  CastNode,
  CastPlan,
  RelicId,
  RetrofitId,
  TriggerBinding,
  TriggerType,
} from './types';

export interface ChainReadoutStep {
  blockNumber: number;
  summary: string;
  fireRateText: string;
  warning?: string;
}

export interface ChainReadoutSummary {
  steps: ChainReadoutStep[];
  warnings: string[];
  /** Two neighbouring guns that take turns and could be linked. Advice, not a mistake. */
  hint: string | null;
  headline: string;
}

/** Guns that fire as one: a projectile, what modifies it, and everything its triggers set off. */
export interface BarrelChain {
  /** First and last chamber the chain covers. */
  start: number;
  end: number;
  first: CastNode;
  last: CastNode;
}

/** The barrel's chains from left to right. Neighbouring chains take turns. */
export function getBarrelChains(plan: CastPlan): BarrelChain[] {
  const roots = plan.blocks
    .flatMap((block) => block.rootNodes.map((first) => ({ first, slots: block.slotIndices })))
    .sort((a, b) => a.first.sourceSlotIndex - b.first.sourceSlotIndex);
  let previousEnd = -1;
  return roots.map(({ first, slots }) => {
    let last = first;
    while (last.triggers.length > 0) last = last.triggers[last.triggers.length - 1].payload;
    // Looping Feed and Master Chamber lend a chain modifiers from elsewhere: those are not part of it.
    const own = slots.filter((s) => s > previousEnd && s <= first.sourceSlotIndex);
    const chain = {
      start: Math.min(first.sourceSlotIndex, ...own),
      end: last.sourceSlotIndex,
      first,
      last,
    };
    previousEnd = chain.end;
    return chain;
  });
}

function describeTurns(plan: CastPlan, splitAt: number | null): string | null {
  const chains = getBarrelChains(plan);
  for (let i = 1; i < chains.length; i += 1) {
    const left = chains[i - 1];
    const right = chains[i];
    // Twin barrels fire together, so nothing takes turns across the cut.
    if (splitAt !== null && left.end < splitAt && right.start >= splitAt) continue;
    const a = MODULE_BLUEPRINTS[left.last.archetypeId].name;
    const b = MODULE_BLUEPRINTS[right.first.archetypeId].name;
    return `${a} and ${b} take turns. Put a trigger between them to fire both.`;
  }
  return null;
}

export interface TriggerLink {
  carrier: CastNode;
  binding: TriggerBinding;
}

/** The first link made by a trigger module. Welded Free Relay links guns without one. */
export function findTriggerLink(plan: CastPlan, barrel: BarrelState): TriggerLink | null {
  for (const { first } of getBarrelChains(plan)) {
    const nodes = [first];
    for (const carrier of nodes) {
      for (const binding of carrier.triggers) {
        if (barrel.slots[binding.sourceSlotIndex]?.kind === 'trigger') return { carrier, binding };
        nodes.push(binding.payload);
      }
    }
  }
  return null;
}

const TRIGGER_LABELS: Record<TriggerType, string> = {
  on_hit: 'on hit',
  on_kill: 'on kill',
  on_crit: 'on crit',
  on_bounce: 'on bounce',
  on_expire: 'on expire',
  on_shatter: 'on shatter',
  in_flight: 'in flight',
  orbit: 'circled by',
};

/** Why a module in the barrel does nothing. */
export function describeIdleModule(plan: CastPlan, barrel: BarrelState, idx: number): string | null {
  const item = barrel.slots[idx];
  if (!item) return null;
  const isGunAt = (i: number) => barrel.slots[i]?.kind === 'projectile';
  if (plan.unusedSlotIndices.includes(idx)) {
    const gun = barrel.slots.find((m, i) => i > idx && m?.kind === 'projectile');
    return gun && !modifierFitsGun(item.archetypeId, gun.archetypeId) ? `Does nothing for ${gun.name}` : null;
  }
  if (plan.unwiredTriggerIndices.includes(idx) && item.archetypeId === 'in_flight_trigger') {
    let before = idx - 1;
    while (before >= 0 && !isGunAt(before)) before -= 1;
    const gun = barrel.slots[before];
    return gun && !hasFlyingShot(gun.archetypeId) ? `Does nothing after ${gun.name}` : null;
  }
  return null;
}

function describeNode(node: CastNode, depth = 0): string {
  const bp = MODULE_BLUEPRINTS[node.archetypeId];
  const name = node.upgraded ? `${bp.name}+` : bp.name;
  const countPrefix = node.count > 1 ? `${node.count}x ` : '';
  const tags: string[] = [];
  if (node.ringVolley) tags.push('360°');
  if (node.burstRepeats > 1) tags.push(`${node.burstRepeats}-burst`);
  if (node.pierce > 0) tags.push(`pierce ${node.pierce}`);
  if (node.bounces > 0) tags.push(`${node.bounces} bounce`);
  if (node.boomerangTurns > 0) tags.push('returns');
  if (node.orbits) tags.push('orbits');
  if (node.appliesIgnite) tags.push('Ignite');
  if (node.appliesRime > 0) tags.push('Frost');
  if (node.appliesAcid > 0) tags.push('Acid');
  if (node.appliesCharge) tags.push('Charge');

  const tagStr = tags.length > 0 ? ` (${tags.join(', ')})` : '';
  let phrase = `${countPrefix}${name}${tagStr}`;

  if (depth < 3 && node.triggers.length > 0) {
    const chainParts = node.triggers.map((t) => {
      if (t.type === 'orbit') return `circled by ${describeNode(t.payload, depth + 1)}`;
      return `${TRIGGER_LABELS[t.type]} → fires ${describeNode(t.payload, depth + 1)}`;
    });
    phrase += ` — ${chainParts.join('; ')}`;
  }

  return phrase;
}

export function buildPlainLanguageChainReadout(
  plan: CastPlan,
  barrel?: BarrelState
): ChainReadoutSummary {
  const warnings: string[] = [];

  for (const idx of plan.unwiredTriggerIndices) {
    const mod = barrel?.slots[idx];
    const label = mod ? mod.name : `Slot ${idx + 1}`;
    const misfit = barrel && describeIdleModule(plan, barrel, idx);
    if (misfit) {
      warnings.push(`${label} (Slot ${idx + 1}): ${misfit}.`);
      continue;
    }
    warnings.push(`${label} (Slot ${idx + 1}) needs a Projectile before and after it.`);
  }

  for (const idx of plan.unusedSlotIndices) {
    const mod = barrel?.slots[idx];
    const label = mod ? mod.name : `Slot ${idx + 1}`;
    const misfit = barrel && describeIdleModule(plan, barrel, idx);
    if (misfit) {
      warnings.push(`${label} (Slot ${idx + 1}): ${misfit}.`);
      continue;
    }
    warnings.push(`${label} (Slot ${idx + 1}) has no Projectile after it — move it left.`);
  }

  if (plan.blocks.length === 0) {
    return {
      steps: [],
      warnings: warnings.length > 0 ? warnings : ['Barrel has no Projectile module slotted.'],
      hint: null,
      headline: 'No active weapon — slot a Projectile module.',
    };
  }

  const splitAt = plan.hasTwinBreechSplit && barrel ? twinBreechSplitAt(barrel.slotCount) : null;
  const steps: ChainReadoutStep[] = plan.blocks.map((block, i) => {
    const describeRoots = (nodes: readonly CastNode[]) =>
      nodes.map((n) => describeNode(n)).join(' + ') || 'nothing';
    const rate = `${(1 / Math.max(0.05, block.fireIntervalSec)).toFixed(1)}/s`;
    return {
      blockNumber: i + 1,
      summary:
        splitAt === null
          ? `Fires ${describeRoots(block.rootNodes)}`
          : `A fires ${describeRoots(block.rootNodes.filter((n) => n.sourceSlotIndex < splitAt))}, B fires ${describeRoots(
              block.rootNodes.filter((n) => n.sourceSlotIndex >= splitAt)
            )}`,
      fireRateText: rate,
    };
  });

  const headline =
    steps.length === 1
      ? `${steps[0].summary} (${steps[0].fireRateText})`
      : `${steps.length}-step cycle · ${steps
          .map((s) => `${s.blockNumber}) ${s.summary} (${s.fireRateText})`)
          .join(' · ')}`;

  return { steps, warnings, hint: describeTurns(plan, splitAt), headline };
}

export interface RetrofitPreview {
  headline: string;
  changesChain: boolean;
  newWarnings: string[];
}

/** What a retrofit would do to the barrel as it is wired right now, before it is bolted on. */
export function previewRetrofitOnBarrel(
  barrel: BarrelState,
  retrofitId: RetrofitId,
  relicIds: readonly RelicId[] = []
): RetrofitPreview {
  const readoutFor = (b: BarrelState) =>
    buildPlainLanguageChainReadout(compileBarrelPlan(b, relicIds), b);
  const current = readoutFor(barrel);
  const next = readoutFor({ ...barrel, retrofits: [...barrel.retrofits, retrofitId] });
  return {
    headline: next.headline,
    changesChain: next.headline !== current.headline,
    newWarnings: next.warnings.filter((w) => !current.warnings.includes(w)),
  };
}
