/**
 * Draft Safety, Tag-Gated Payoffs, Duplicate Fusion, Wing Reserve, and 4->6->8 Expansion
 * (docs/ORDNANCE_RULES.md).
 */

import { getStarterPlane } from '../airframes/starterPlanes';
import { compileBarrelPlan } from '../chainCompiler';
import type {
  BarrelState,
  ModuleArchetypeId,
  ModuleItem,
  RelicId,
  SkirmishIntelId,
  StarterPlaneId,
} from '../types';
import {
  ALL_MODULE_ARCHETYPE_IDS,
  createModuleItem,
  MODULE_BLUEPRINTS,
  upgradeModuleItem,
} from './moduleCatalog';

export function createStarterBarrel(planeId: StarterPlaneId): BarrelState {
  const plane = getStarterPlane(planeId);
  return {
    slotCount: 4,
    slots: [
      createModuleItem(plane.startingModules[0], false),
      createModuleItem(plane.startingModules[1], false),
      null,
      null,
    ],
    enchantments: {},
    reserveCapacity: 2,
    reserve: [],
    retrofits: [],
    retrofitSlots: {},
  };
}

export function getAllOwnedModules(barrel: BarrelState): ModuleItem[] {
  const owned: ModuleItem[] = [];
  for (let i = 0; i < barrel.slotCount; i += 1) {
    const m = barrel.slots[i];
    if (m) owned.push(m);
  }
  for (const m of barrel.reserve) {
    owned.push(m);
  }
  return owned;
}

export function hasFireEnabler(
  barrel: BarrelState,
  relicIds: readonly RelicId[]
): boolean {
  if (barrel.retrofits.includes('prismatic_chamber')) return true;
  if (relicIds.includes('afterburn_trail') || relicIds.includes('crucible_heart')) return true;
  if (Object.values(barrel.enchantments).some((e) => e.id === 'phosphor_sleeve')) {
    return true;
  }
  return getAllOwnedModules(barrel).some((m) => m.tags.includes('fire_enabler'));
}

export function hasFrostEnabler(barrel: BarrelState): boolean {
  if (barrel.retrofits.includes('prismatic_chamber')) return true;
  return getAllOwnedModules(barrel).some((m) => m.tags.includes('frost_enabler'));
}

export function hasAcidEnabler(barrel: BarrelState): boolean {
  if (barrel.retrofits.includes('prismatic_chamber')) return true;
  return getAllOwnedModules(barrel).some((m) => m.tags.includes('acid_enabler'));
}

type Element = 'fire' | 'frost' | 'acid';
const ELEMENTS: readonly Element[] = ['fire', 'frost', 'acid'];

/** The element a payoff module waits for: nothing in the barrel or relics applies it yet. */
export function getMissingElement(
  id: ModuleArchetypeId,
  barrel: BarrelState,
  relicIds: readonly RelicId[]
): Element | null {
  const { tags } = MODULE_BLUEPRINTS[id];
  const isReady: Record<Element, () => boolean> = {
    fire: () => hasFireEnabler(barrel, relicIds),
    frost: () => hasFrostEnabler(barrel),
    acid: () => hasAcidEnabler(barrel),
  };
  return (
    ELEMENTS.find(
      (el) => tags.includes(`${el}_payoff`) && !tags.includes(`${el}_enabler`) && !isReady[el]()
    ) ?? null
  );
}

/** Whether some module this run may still find carries the tag. */
export function poolHasTag(
  pool: readonly ModuleArchetypeId[],
  tag: ModuleItem['tags'][number]
): boolean {
  return pool.some((id) => MODULE_BLUEPRINTS[id]?.tags.includes(tag));
}

export function findFusionTarget(
  barrel: BarrelState,
  archetypeId: ModuleArchetypeId
): { location: 'slot' | 'reserve'; index: number; item: ModuleItem } | null {
  // Rare modules cannot fuse; upgrade them at the Hangar forge.
  if (MODULE_BLUEPRINTS[archetypeId]?.rare) return null;
  for (let i = 0; i < barrel.slotCount; i += 1) {
    const m = barrel.slots[i];
    if (m && m.archetypeId === archetypeId && !m.upgraded) {
      return { location: 'slot', index: i, item: m };
    }
  }
  for (let i = 0; i < barrel.reserve.length; i += 1) {
    const m = barrel.reserve[i];
    if (m.archetypeId === archetypeId && !m.upgraded) {
      return { location: 'reserve', index: i, item: m };
    }
  }
  return null;
}

export function getEligibleDraftArchetypeIds(
  barrel: BarrelState,
  relicIds: readonly RelicId[],
  pool: readonly ModuleArchetypeId[] = ALL_MODULE_ARCHETYPE_IDS
): ModuleArchetypeId[] {
  const ownedModules = getAllOwnedModules(barrel);
  const ownedGunCount = ownedModules.filter((m) => m.kind === 'projectile').length;
  const upgradedOwnedIds = new Set(
    ownedModules.filter((m) => m.upgraded).map((m) => m.archetypeId)
  );

  return pool.filter((id) => {
    const bp = MODULE_BLUEPRINTS[id];
    if (!bp) return false;
    // Rare modules never appear in normal crates, rerolls, or Bazaar.
    if (bp.rare) return false;
    // Link cards only appear once the run owns at least two guns.
    if (bp.link && ownedGunCount < 2) return false;
    // A payoff may come before its element, as long as this run can still find that element.
    const missing = getMissingElement(id, barrel, relicIds);
    if (missing && !poolHasTag(pool, `${missing}_enabler`)) return false;
    if (upgradedOwnedIds.has(id)) return false;
    return true;
  });
}

/** Rolls a rare module (20% chance at Ace Elites and Act 1–2 Bosses), never repeating in a run. */
export function rollRareModuleOffer(
  offeredRareIds: readonly ModuleArchetypeId[],
  pool: readonly ModuleArchetypeId[] = ALL_MODULE_ARCHETYPE_IDS,
  rng: () => number = Math.random,
  chance = 0.2
): ModuleItem | null {
  if (rng() >= chance) return null;
  const offered = new Set(offeredRareIds);
  const candidates = pool.filter((id) => MODULE_BLUEPRINTS[id]?.rare && !offered.has(id));
  if (candidates.length === 0) return null;
  const chosen = candidates[Math.floor(rng() * candidates.length)];
  return createModuleItem(chosen, false);
}

const ELEMENTAL_TAGS = new Set([
  'fire_enabler',
  'fire_payoff',
  'frost_enabler',
  'frost_payoff',
  'acid_enabler',
  'acid_payoff',
  'lightning_enabler',
]);

export const DRAFT_CHOICES = 3;

/** Two guns taking turns and no trigger to link them: the moment an On-Hit Relay teaches the game. */
function isReadyForTriggerLesson(barrel: BarrelState): boolean {
  const owned = getAllOwnedModules(barrel);
  return (
    owned.filter((m) => m.kind === 'projectile').length >= 2 &&
    !owned.some((m) => m.kind === 'trigger')
  );
}

/**
 * Whether `id` fits the current barrel & relics so a reroll can recommend it:
 * 1. Trigger when barrel has more guns than triggers + 1.
 * 2. Gun when a trigger is waiting for one, or barrel has 1 gun and a trigger.
 * 3. Payoff whose element is owned, or enabler for a payoff that waits.
 * 4. Upgrades an owned module to `+`.
 * 5. Shares `crit_synergy` or `bounce_synergy` with an owned trigger or gun.
 * 6. Link card when barrel owns at least two guns (Phase 5).
 */
export function isFittingDraftModule(
  id: ModuleArchetypeId,
  barrel: BarrelState,
  relicIds: readonly RelicId[]
): boolean {
  const bp = MODULE_BLUEPRINTS[id];
  if (!bp) return false;
  const owned = getAllOwnedModules(barrel);
  const gunCount = owned.filter((m) => m.kind === 'projectile').length;
  const triggerCount = owned.filter((m) => m.kind === 'trigger').length;

  // 1. Trigger when barrel has more guns than triggers + 1
  if (bp.kind === 'trigger' && gunCount > triggerCount + 1) return true;

  // 2. Gun when a trigger is waiting for one, or barrel has only one gun and a trigger
  if (bp.kind === 'projectile') {
    if (gunCount === 1 && triggerCount >= 1) return true;
    if (triggerCount >= gunCount && triggerCount > 0) return true;
    if (compileBarrelPlan(barrel, relicIds).unwiredTriggerIndices.length > 0) return true;
  }

  // 3. Payoff whose element is owned, or enabler for a payoff that waits
  const isReady: Record<Element, () => boolean> = {
    fire: () => hasFireEnabler(barrel, relicIds),
    frost: () => hasFrostEnabler(barrel),
    acid: () => hasAcidEnabler(barrel),
  };
  for (const el of ELEMENTS) {
    if (bp.tags.includes(`${el}_payoff`) && isReady[el]()) return true;
    if (
      bp.tags.includes(`${el}_enabler`) &&
      owned.some((m) => getMissingElement(m.archetypeId, barrel, relicIds) === el)
    ) {
      return true;
    }
  }

  // 4. Upgrades an owned module to '+'
  if (findFusionTarget(barrel, id) !== null) return true;

  // 5. Shares crit_synergy or bounce_synergy with an owned trigger or gun
  const ownedTriggersOrGuns = owned.filter(
    (m) => m.kind === 'trigger' || m.kind === 'projectile'
  );
  if (
    bp.tags.includes('crit_synergy') &&
    ownedTriggersOrGuns.some((m) => m.tags.includes('crit_synergy'))
  ) {
    return true;
  }
  if (
    bp.tags.includes('bounce_synergy') &&
    ownedTriggersOrGuns.some((m) => m.tags.includes('bounce_synergy'))
  ) {
    return true;
  }

  // 6. Link card when barrel has at least two guns (Phase 5)
  if ((bp as { link?: boolean }).link && gunCount >= 2) return true;

  return false;
}

/** Chance that a rerolled crate holds a recommended card. */
export const RECOMMENDED_CARD_CHANCE = 0.5;

export interface RollDraftOptions {
  barrel: BarrelState;
  relicIds: readonly RelicId[];
  /** What this run may draft. Defaults to every module. */
  pool?: readonly ModuleArchetypeId[];
  isFirstDraft?: boolean;
  /**
   * The player has never flown a linked trigger: deal an On-Hit Relay once two guns take turns.
   * Simulations leave this off, because balance is not measured on a first run.
   */
  teachTriggers?: boolean;
  skirmishIntel?: SkirmishIntelId;
  guaranteeUpgraded?: boolean;
  /** Rerolls only: `RECOMMENDED_CARD_CHANCE` to deal and mark one card that fits the barrel/relics. */
  recommendFit?: boolean;
  /** Module archetypes from the swapped-away crate to leave out of the reroll. */
  excludeIds?: readonly ModuleArchetypeId[];
  count?: number;
  rng?: () => number;
}

export function rollModuleDraftChoices(opts: RollDraftOptions): ModuleItem[] {
  const count = opts.count ?? DRAFT_CHOICES;
  const rng = opts.rng ?? Math.random;
  const allEligible = getEligibleDraftArchetypeIds(
    opts.barrel,
    opts.relicIds,
    opts.pool
  );
  const excludeSet = opts.excludeIds?.length ? new Set(opts.excludeIds) : null;
  const filtered = excludeSet
    ? allEligible.filter((id) => !excludeSet.has(id))
    : allEligible;
  const eligible = filtered.length >= count ? filtered : allEligible;

  const picked: ModuleArchetypeId[] = [];
  const pickFrom = (pool: ModuleArchetypeId[]): ModuleArchetypeId | null => {
    const hasLink = picked.some((id) => MODULE_BLUEPRINTS[id]?.link);
    const remaining = pool.filter(
      (id) => !picked.includes(id) && !(hasLink && MODULE_BLUEPRINTS[id]?.link)
    );
    if (remaining.length === 0) return null;
    const chosen = remaining[Math.floor(rng() * remaining.length)];
    picked.push(chosen);
    return chosen;
  };

  if (opts.teachTriggers && isReadyForTriggerLesson(opts.barrel)) {
    pickFrom(eligible.filter((id) => id === 'on_hit_trigger'));
  }

  let fitIdx = -1;
  if (opts.recommendFit && picked.length < count && rng() < RECOMMENDED_CARD_CHANCE) {
    const fitting = eligible.filter((id) =>
      isFittingDraftModule(id, opts.barrel, opts.relicIds)
    );
    const alreadyFit = picked.findIndex((id) => fitting.includes(id));
    if (alreadyFit >= 0) {
      fitIdx = alreadyFit;
    } else if (fitting.length > 0) {
      const chosenFit = pickFrom(fitting);
      if (chosenFit) fitIdx = picked.length - 1;
    }
  }

  // Room 1 Draft Safety: guarantee >= 1 Projectile and >= 1 Modifier/Multicast
  if (opts.isFirstDraft) {
    if (picked.length < count && !picked.some((id) => MODULE_BLUEPRINTS[id].kind === 'projectile')) {
      pickFrom(eligible.filter((id) => MODULE_BLUEPRINTS[id].kind === 'projectile'));
    }
    if (
      picked.length < count &&
      !picked.some(
        (id) =>
          MODULE_BLUEPRINTS[id].kind === 'modifier' ||
          MODULE_BLUEPRINTS[id].kind === 'multicast'
      )
    ) {
      pickFrom(
        eligible.filter(
          (id) =>
            MODULE_BLUEPRINTS[id].kind === 'modifier' ||
            MODULE_BLUEPRINTS[id].kind === 'multicast'
        )
      );
    }
  }

  // Skirmish Intel draft biases
  if (opts.skirmishIntel === 'ordnance_patrol' && picked.length < count) {
    pickFrom(
      eligible.filter(
        (id) =>
          MODULE_BLUEPRINTS[id].kind === 'modifier' ||
          MODULE_BLUEPRINTS[id].kind === 'multicast' ||
          MODULE_BLUEPRINTS[id].kind === 'trigger'
      )
    );
  } else if (opts.skirmishIntel === 'elemental_wing' && picked.length < count) {
    pickFrom(
      eligible.filter((id) =>
        MODULE_BLUEPRINTS[id].tags.some((t) => ELEMENTAL_TAGS.has(t))
      )
    );
  }

  while (picked.length < count) {
    const next = pickFrom(eligible);
    if (!next) break;
  }

  const upgradeOne = opts.guaranteeUpgraded || opts.skirmishIntel === 'armored_escort';
  // Prefer upgrading a non-fusion pick so the '+' bonus is never wasted on an existing fusion.
  let upgradedIdx = -1;
  if (upgradeOne && picked.length > 0) {
    upgradedIdx = picked.findIndex((id) => !findFusionTarget(opts.barrel, id));
    if (upgradedIdx < 0) upgradedIdx = 0;
  }

  return picked.map((id, idx) => {
    const item = createModuleItem(id, idx === upgradedIdx);
    if (idx === fitIdx) item.fitsBuild = true;
    return item;
  });
}

function countDeadChambers(barrel: BarrelState): number {
  const plan = compileBarrelPlan(barrel);
  return plan.unusedSlotIndices.length + plan.unwiredTriggerIndices.length;
}

/**
 * Seats a module in the first open chamber. A modifier, multicast or trigger that would
 * be dead there (no projectile after it) goes in front of the nearest earlier projectile
 * that makes it live instead, sliding the modules in between one chamber right.
 * Enchantments are bound to chambers, so enchanted chambers are never shifted.
 */
function seatModuleInOpenChamber(
  barrel: BarrelState,
  incoming: ModuleItem,
  openIdx: number
): { barrel: BarrelState; targetSlot: number } {
  const appendedSlots = [...barrel.slots];
  appendedSlots[openIdx] = incoming;
  const appended: BarrelState = { ...barrel, slots: appendedSlots };
  if (incoming.kind === 'projectile') return { barrel: appended, targetSlot: openIdx };

  const appendedDead = countDeadChambers(appended);
  if (appendedDead <= countDeadChambers(barrel)) {
    return { barrel: appended, targetSlot: openIdx };
  }

  for (let i = openIdx - 1; i >= 0; i -= 1) {
    if (barrel.enchantments[i] || barrel.enchantments[openIdx]) break;
    if (barrel.slots[i]?.kind !== 'projectile') continue;
    const slots = [...barrel.slots];
    slots.splice(openIdx, 1);
    slots.splice(i, 0, incoming);
    const candidate: BarrelState = { ...barrel, slots };
    if (countDeadChambers(candidate) < appendedDead) {
      return { barrel: candidate, targetSlot: i };
    }
  }
  return { barrel: appended, targetSlot: openIdx };
}

export function addOrFuseModuleInBarrel(
  barrel: BarrelState,
  incoming: ModuleItem
): {
  barrel: BarrelState;
  result: 'fused' | 'slotted' | 'reserved' | 'full';
  targetSlot?: number;
} {
  // 1. Duplicate Fusion: upgrade owned Base copy into +
  const fusion = findFusionTarget(barrel, incoming.archetypeId);
  if (fusion) {
    if (fusion.location === 'slot') {
      const nextSlots = [...barrel.slots];
      nextSlots[fusion.index] = upgradeModuleItem(fusion.item);
      return {
        barrel: { ...barrel, slots: nextSlots },
        result: 'fused',
        targetSlot: fusion.index,
      };
    }
    const nextReserve = [...barrel.reserve];
    nextReserve[fusion.index] = upgradeModuleItem(fusion.item);
    return {
      barrel: { ...barrel, reserve: nextReserve },
      result: 'fused',
    };
  }

  // 2. First open barrel slot (modifiers and triggers seat where they are live)
  for (let i = 0; i < barrel.slotCount; i += 1) {
    if (!barrel.slots[i]) {
      return { ...seatModuleInOpenChamber(barrel, incoming, i), result: 'slotted' };
    }
  }

  // 3. 2-Slot Wing Reserve overflow
  if (barrel.reserve.length < barrel.reserveCapacity) {
    return {
      barrel: { ...barrel, reserve: [...barrel.reserve, incoming] },
      result: 'reserved',
    };
  }

  return { barrel, result: 'full' };
}

export function expandBarrelSlots(barrel: BarrelState, delta = 2): BarrelState {
  const nextCount = Math.min(8, barrel.slotCount + delta);
  const nextSlots = [...barrel.slots];
  while (nextSlots.length < nextCount) {
    nextSlots.push(null);
  }
  return {
    ...barrel,
    slotCount: nextCount,
    slots: nextSlots,
  };
}
