/**
 * Draft Safety, Tag-Gated Payoffs, Duplicate Fusion, Wing Reserve, and 4->6->8 Expansion
 * (docs/ORDNANCE_RULES.md).
 */

import { getStarterPlane } from '../airframes/starterPlanes';
import type {
  BarrelState,
  ModuleArchetypeId,
  ModuleItem,
  RelicId,
  StarterPlaneId,
} from '../types';
import {
  createModuleItem,
  getActivePoolModuleIds,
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
  if (relicIds.includes('afterburn_trail')) return true;
  if (Object.values(barrel.enchantments).some((e) => e.id === 'phosphor_sleeve')) {
    return true;
  }
  return getAllOwnedModules(barrel).some((m) => m.tags.includes('fire_enabler'));
}

export function hasFrostEnabler(barrel: BarrelState): boolean {
  return getAllOwnedModules(barrel).some((m) => m.tags.includes('frost_enabler'));
}

export function hasAcidEnabler(barrel: BarrelState): boolean {
  return getAllOwnedModules(barrel).some((m) => m.tags.includes('acid_enabler'));
}

export function findFusionTarget(
  barrel: BarrelState,
  archetypeId: ModuleArchetypeId
): { location: 'slot' | 'reserve'; index: number; item: ModuleItem } | null {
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
  includePack1: boolean
): ModuleArchetypeId[] {
  const fireReady = hasFireEnabler(barrel, relicIds);
  const frostReady = hasFrostEnabler(barrel);
  const acidReady = hasAcidEnabler(barrel);

  const ownedModules = getAllOwnedModules(barrel);
  const projectileCount = ownedModules.filter((m) => m.kind === 'projectile').length;
  const upgradedOwnedIds = new Set(
    ownedModules.filter((m) => m.upgraded).map((m) => m.archetypeId)
  );

  return getActivePoolModuleIds(includePack1).filter((id) => {
    const bp = MODULE_BLUEPRINTS[id];
    if (!bp) return false;
    if (bp.tags.includes('fire_payoff') && !fireReady) return false;
    if (bp.tags.includes('frost_payoff') && !frostReady) return false;
    if (bp.tags.includes('acid_payoff') && !acidReady) return false;
    // Draft safety: gate non-fusion triggers until barrel owns >= 2 projectiles
    if (bp.kind === 'trigger' && projectileCount < 2 && !findFusionTarget(barrel, id)) {
      return false;
    }
    if (upgradedOwnedIds.has(id)) return false;
    return true;
  });
}

export interface RollDraftOptions {
  barrel: BarrelState;
  relicIds: readonly RelicId[];
  includePack1: boolean;
  isFirstDraft?: boolean;
  count?: number;
  rng?: () => number;
}

export function rollModuleDraftChoices(opts: RollDraftOptions): ModuleItem[] {
  const count = opts.count ?? 3;
  const rng = opts.rng ?? Math.random;
  const eligible = getEligibleDraftArchetypeIds(
    opts.barrel,
    opts.relicIds,
    opts.includePack1
  );

  const picked: ModuleArchetypeId[] = [];
  const pickFrom = (pool: ModuleArchetypeId[]): ModuleArchetypeId | null => {
    const remaining = pool.filter((id) => !picked.includes(id));
    if (remaining.length === 0) return null;
    const chosen = remaining[Math.floor(rng() * remaining.length)];
    picked.push(chosen);
    return chosen;
  };

  // Room 1 Draft Safety: guarantee >= 1 Projectile and >= 1 Modifier/Multicast
  if (opts.isFirstDraft) {
    pickFrom(eligible.filter((id) => MODULE_BLUEPRINTS[id].kind === 'projectile'));
    pickFrom(
      eligible.filter(
        (id) =>
          MODULE_BLUEPRINTS[id].kind === 'modifier' ||
          MODULE_BLUEPRINTS[id].kind === 'multicast'
      )
    );
  }

  while (picked.length < count) {
    const next = pickFrom(eligible);
    if (!next) break;
  }

  return picked.map((id) => createModuleItem(id, false));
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

  // 2. First open barrel slot
  for (let i = 0; i < barrel.slotCount; i += 1) {
    if (!barrel.slots[i]) {
      const nextSlots = [...barrel.slots];
      nextSlots[i] = incoming;
      return {
        barrel: { ...barrel, slots: nextSlots },
        result: 'slotted',
        targetSlot: i,
      };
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
