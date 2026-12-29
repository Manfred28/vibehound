/**
 * Plain-Language Chain Readout for the Pinned Barrel Dock (docs/ORDNANCE_RULES.md).
 */

import { compileBarrelPlan, computeLinkPowerStats, getTurnCycleSec, twinBreechSplitAt } from './chainCompiler';
import { modifierFitsGun, triggerFitsGun } from './ordnance/gunFit';
import { MODULE_BLUEPRINTS } from './ordnance/moduleCatalog';
import {
  AIRFRAME_RETROFITS,
  canFitRetrofitAt,
  fitRetrofit,
  pickDefaultRetrofitSlot,
} from './upgrades/airframeRetrofits';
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
    const seen = new Set<CastNode>([first]);
    const queue: CastNode[] = [first];
    let last = first;
    while (queue.length > 0) {
      const cur = queue.shift()!;
      if (cur.sourceSlotIndex > last.sourceSlotIndex) last = cur;
      for (const trig of cur.triggers) {
        if (!seen.has(trig.payload)) {
          seen.add(trig.payload);
          queue.push(trig.payload);
        }
      }
    }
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
  const chains = getBarrelChains({ ...plan, blocks: plan.blocks.filter((b) => !b.alongside) });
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

/** Every trigger link across all chains in the plan (follows all branches, visits shared payloads once). */
export function getAllTriggerLinks(plan: CastPlan): TriggerLink[] {
  const links: TriggerLink[] = [];
  const seenNodes = new Set<CastNode>();
  for (const block of plan.blocks) {
    const queue = [...block.rootNodes];
    while (queue.length > 0) {
      const carrier = queue.shift()!;
      if (seenNodes.has(carrier)) continue;
      seenNodes.add(carrier);
      for (const binding of carrier.triggers) {
        links.push({ carrier, binding });
        if (!seenNodes.has(binding.payload)) queue.push(binding.payload);
      }
    }
  }
  return links;
}

/** Finds the compiled CastNode originating from a specific barrel chamber, if any. */
export function getCompiledNodeAtSlot(plan: CastPlan, slotIdx: number): CastNode | null {
  for (const block of plan.blocks) {
    const queue = [...block.rootNodes];
    while (queue.length > 0) {
      const node = queue.shift()!;
      if (node.sourceSlotIndex === slotIdx) return node;
      for (const trig of node.triggers) queue.push(trig.payload);
    }
  }
  return null;
}

/** Finds the trigger link owned by a specific trigger chamber, if any. */
export function getLinkByTriggerSlot(plan: CastPlan, slotIdx: number): TriggerLink | null {
  return getAllTriggerLinks(plan).find((l) => l.binding.sourceSlotIndex === slotIdx) ?? null;
}

export type LinkPowerBand = 'full' | 'amber' | 'low';

export interface LinkPowerInfo {
  recharges: boolean;
  /** Average power per trigger hit (0..1). Always 1 for non-recharging links. */
  avgPower: number;
  band: LinkPowerBand;
  /** Compact gauge label: "Full" for non-recharging links, else e.g. "78%". */
  label: string;
  /** One-line inspection readout built from real numbers. */
  summary: string;
  hitIntervalSec: number;
  rechargeSec: number;
}

const NON_RECHARGE_EVENT_WORD: Partial<Record<TriggerType, string>> = {
  on_crit: 'crit',
  on_kill: 'kill',
  on_shatter: 'shatter',
};

function shortGunName(node: CastNode): string {
  const full = MODULE_BLUEPRINTS[node.archetypeId].name;
  return full.split(' ')[0] ?? full;
}

/**
 * Computes the average power and plain-language explanation for a trigger link using the same
 * cycle and recharge math as `estimateNodeCycleDamage`.
 */
export function getLinkPower(plan: CastPlan, binding: TriggerBinding): LinkPowerInfo {
  const totalCycleSec = getTurnCycleSec(plan.blocks) || 0.5;
  let foundCarrier: CastNode | null = null;
  let foundCasts = 1;

  const search = (node: CastNode, casts: number): boolean => {
    for (const trig of node.triggers) {
      if (trig === binding) {
        foundCarrier = node;
        foundCasts = casts;
        return true;
      }
      const stats = computeLinkPowerStats(node, trig, totalCycleSec, casts);
      if (search(trig.payload, stats.hitsPerCycle)) return true;
    }
    return false;
  };

  for (const block of plan.blocks) {
    for (const root of block.rootNodes) {
      if (search(root, 1)) break;
    }
    if (foundCarrier) break;
  }

  const carrier = foundCarrier ?? binding.payload;
  const stats = computeLinkPowerStats(carrier, binding, totalCycleSec, foundCasts);
  const pct = Math.round(stats.avgPower * 100);
  const band: LinkPowerBand =
    !stats.recharges || stats.avgPower >= 0.8
      ? 'full'
      : stats.avgPower >= 0.4
      ? 'amber'
      : 'low';

  if (!stats.recharges) {
    const word = NON_RECHARGE_EVENT_WORD[binding.type] ?? 'trigger';
    return {
      recharges: false,
      avgPower: 1,
      band: 'full',
      label: 'Full',
      summary: `Fires at full power on every ${word}.`,
      hitIntervalSec: stats.hitIntervalSec,
      rechargeSec: 0,
    };
  }

  const shotsTogether = carrier.count;
  const summary =
    shotsTogether > 1
      ? `${shotsTogether} hits land together and share one charge: about ${pct}% power each.`
      : `${shortGunName(carrier)} hits every ${stats.hitIntervalSec.toFixed(2)}s, ${shortGunName(binding.payload)} needs ${stats.rechargeSec.toFixed(2)}s to recharge: about ${pct}% power.`;

  return {
    recharges: true,
    avgPower: stats.avgPower,
    band,
    label: `${pct}%`,
    summary,
    hitIntervalSec: stats.hitIntervalSec,
    rechargeSec: stats.rechargeSec,
  };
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

const NON_RECHARGE_TRIGGER_NAME: Partial<Record<string, string>> = {
  on_crit_trigger: 'On-Crit',
  on_kill_trigger: 'On-Kill',
  on_shatter_trigger: 'On-Shatter',
};

/** Warning shown when Counterweight shares a gap with a non-recharging trigger. */
export function describeCounterweightWarning(barrel: BarrelState, idx: number): string | null {
  const item = barrel.slots[idx];
  if (!item || item.archetypeId !== 'counterweight') return null;
  let prevGun = idx - 1;
  while (prevGun >= 0 && barrel.slots[prevGun]?.kind !== 'projectile') prevGun -= 1;
  let nextGun = idx + 1;
  while (nextGun < barrel.slotCount && barrel.slots[nextGun]?.kind !== 'projectile') nextGun += 1;
  if (prevGun < 0 || nextGun >= barrel.slotCount) return null;
  for (let i = prevGun + 1; i < nextGun; i += 1) {
    const s = barrel.slots[i];
    if (s && s.kind === 'trigger' && NON_RECHARGE_TRIGGER_NAME[s.archetypeId]) {
      return `${NON_RECHARGE_TRIGGER_NAME[s.archetypeId]} does not recharge, so this costs damage.`;
    }
  }
  return null;
}

/** Why a module in the barrel does nothing. */
export function describeIdleModule(plan: CastPlan, barrel: BarrelState, idx: number): string | null {
  const item = barrel.slots[idx];
  if (!item) return null;
  const isGunAt = (i: number) => barrel.slots[i]?.kind === 'projectile';
  if (plan.unusedSlotIndices.includes(idx)) {
    if (item.archetypeId === 'counterweight' && barrel.slots.some((m) => m?.archetypeId === 'alternator')) {
      return 'Does nothing next to an Alternator';
    }
    if (item.archetypeId === 'y_pipe') {
      return 'Needs a trigger in the gap and two guns after it';
    }
    if (item.archetypeId === 'hand_me_down') {
      return 'Needs a trigger in the gap between two guns';
    }
    if (item.archetypeId === 'chain_letter') {
      return 'Needs at least one trigger before it in the chain';
    }
    if (item.archetypeId === 'alternator') {
      return 'Works only between two guns taking turns (no trigger in the gap)';
    }
    if (MODULE_BLUEPRINTS[item.archetypeId]?.link) {
      return 'Works only in the gap between two guns';
    }
    const gun = barrel.slots.find((m, i) => i > idx && m?.kind === 'projectile');
    return gun && !modifierFitsGun(item.archetypeId, gun.archetypeId) ? `Does nothing for ${gun.name}` : null;
  }
  if (plan.unwiredTriggerIndices.includes(idx)) {
    let before = idx - 1;
    while (before >= 0 && !isGunAt(before)) before -= 1;
    const gun = barrel.slots[before];
    return gun && !triggerFitsGun(item.archetypeId, gun.archetypeId) ? `Does nothing after ${gun.name}` : null;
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
    warnings.push(`${label} (Slot ${idx + 1}) needs a gun before and after it.`);
  }

  for (const idx of plan.unusedSlotIndices) {
    const mod = barrel?.slots[idx];
    const label = mod ? mod.name : `Slot ${idx + 1}`;
    const misfit = barrel && describeIdleModule(plan, barrel, idx);
    if (misfit) {
      warnings.push(`${label} (Slot ${idx + 1}): ${misfit}.`);
      continue;
    }
    warnings.push(`${label} (Slot ${idx + 1}) has no gun after it — move it left.`);
  }

  if (barrel) {
    for (const [id, slot] of Object.entries(barrel.retrofitSlots ?? {}) as [RetrofitId, number][]) {
      if (barrel.retrofits.includes(id) && !canFitRetrofitAt(id, barrel, slot)) {
        warnings.push(
          `${AIRFRAME_RETROFITS[id].name} (Slot ${slot + 1}) needs ${id === 'double_stamped' ? 'a module' : 'a gun'} in its chamber.`
        );
      }
    }
  }

  if (plan.blocks.length === 0) {
    return {
      steps: [],
      warnings: warnings.length > 0 ? warnings : ['There is no gun in the barrel.'],
      hint: null,
      headline: 'No gun in the barrel. Put one in to shoot.',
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
  const next = readoutFor(
    fitRetrofit(barrel, retrofitId, pickDefaultRetrofitSlot(retrofitId, barrel))
  );
  return {
    headline: next.headline,
    changesChain: next.headline !== current.headline,
    newWarnings: next.warnings.filter((w) => !current.warnings.includes(w)),
  };
}
