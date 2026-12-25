/**
 * Plain-Language Chain Readout for the Pinned Barrel Dock (docs/ORDNANCE_RULES.md).
 */

import { compileBarrelPlan, twinBreechSplitAt } from './chainCompiler';
import { MODULE_BLUEPRINTS } from './ordnance/moduleCatalog';
import type {
  BarrelState,
  CastNode,
  CastPlan,
  RelicId,
  RetrofitId,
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
  headline: string;
}

const TRIGGER_LABELS: Record<TriggerType, string> = {
  on_hit: 'on hit',
  on_kill: 'on kill',
  on_crit: 'on crit',
  on_bounce: 'on bounce',
  on_expire: 'on expire',
  on_shatter: 'on shatter',
};

function describeNode(node: CastNode, depth = 0): string {
  const bp = MODULE_BLUEPRINTS[node.archetypeId];
  const name = node.upgraded ? `${bp.name}+` : bp.name;
  const countPrefix = node.count > 1 ? `${node.count}x ` : '';
  const tags: string[] = [];
  if (node.ringVolley) tags.push('360°');
  if (node.burstRepeats > 1) tags.push(`${node.burstRepeats}-burst`);
  if (node.pierce > 0) tags.push(`pierce ${node.pierce}`);
  if (node.bounces > 0) tags.push(`${node.bounces} bounce`);
  if (node.appliesIgnite) tags.push('Ignite');
  if (node.appliesRime > 0) tags.push('Frost');
  if (node.appliesAcid > 0) tags.push('Acid');
  if (node.appliesCharge) tags.push('Charge');

  const tagStr = tags.length > 0 ? ` (${tags.join(', ')})` : '';
  let phrase = `${countPrefix}${name}${tagStr}`;

  if (depth < 3 && node.triggers.length > 0) {
    const chainParts = node.triggers.map((t) => {
      const doubleStr = t.doubleFire ? '2x ' : '';
      return `${TRIGGER_LABELS[t.type]} → fires ${doubleStr}${describeNode(t.payload, depth + 1)}`;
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
    warnings.push(`${label} (Slot ${idx + 1}) needs a Projectile before and after it.`);
  }

  for (const idx of plan.unusedSlotIndices) {
    const mod = barrel?.slots[idx];
    const label = mod ? mod.name : `Slot ${idx + 1}`;
    warnings.push(`${label} (Slot ${idx + 1}) has no Projectile after it — move it left.`);
  }

  if (plan.blocks.length === 0) {
    return {
      steps: [],
      warnings: warnings.length > 0 ? warnings : ['Barrel has no Projectile module slotted.'],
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

  return { steps, warnings, headline };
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
