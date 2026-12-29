import { describe, it, expect } from 'vitest';
import { createInitialWorldState } from '../world/createWorld';
import { compileBarrelPlan } from '../chainCompiler';
import {
  findFusionTarget,
  getEligibleDraftArchetypeIds,
  rollRareModuleOffer,
} from '../ordnance/draftPool';
import { emitCastNode } from '../ordnance/emitCast';
import { updateLivingWeapons } from '../ordnance/livingWeapons';
import { createModuleItem } from '../ordnance/moduleCatalog';
import type { BarrelState } from '../types';

function makeBarrel(slots: (ReturnType<typeof createModuleItem> | null)[]): BarrelState {
  return {
    slotCount: slots.length,
    slots,
    reserve: [],
    reserveCapacity: 4,
    enchantments: {},
    retrofits: [],
  };
}

describe('Phase 8 Rare Living Guns (Cryo-Spire, The Big One, Queen Wasp)', () => {
  it('excludes rare guns from normal drafts and fusion, and never re-offers them in a run', () => {
    const barrel = makeBarrel([
      createModuleItem('cryo_spire'),
      createModuleItem('rivet_bolt'),
      null,
      null,
    ]);
    const eligible = getEligibleDraftArchetypeIds(barrel, []);
    expect(eligible).not.toContain('cryo_spire');
    expect(eligible).not.toContain('big_mine');
    expect(eligible).not.toContain('queen_wasp');

    // Rare cannot fuse
    expect(findFusionTarget(barrel, 'cryo_spire')).toBeNull();

    // rollRareModuleOffer respects chance and offeredRareIds
    const rareGunPool = ['cryo_spire', 'big_mine', 'queen_wasp'] as const;
    const offer = rollRareModuleOffer(['cryo_spire', 'big_mine'], rareGunPool, () => 0.05, 0.2);
    expect(offer?.archetypeId).toBe('queen_wasp');
    expect(
      rollRareModuleOffer(['cryo_spire', 'big_mine', 'queen_wasp'], rareGunPool, () => 0.05, 0.2)
    ).toBeNull();
  });

  it('Cryo-Spire plants one instance and batches subsequent feeds within 0.12s', () => {
    const world = createInitialWorldState();
    const barrel = makeBarrel([createModuleItem('cryo_spire'), null, null, null]);
    const plan = compileBarrelPlan(barrel, []);
    const node = plan.blocks[0].rootNodes[0];

    emitCastNode(world, node, 400, 400, 0, 1, -1);
    expect(world.livingWeapons.cryoSpire).not.toBeNull();
    const initialBonus = world.livingWeapons.cryoSpire!.radiusBonus;

    // Feed 5 times quickly -> grows radius and batches damage
    for (let i = 0; i < 5; i += 1) {
      emitCastNode(world, node, 400, 400, 0, 1, -1);
    }
    expect(world.livingWeapons.cryoSpire!.radiusBonus).toBeGreaterThan(initialBonus);
    expect(world.livingWeapons.cryoSpire!.pendingDamage).toBeGreaterThan(node.damage * 4);

    // Tick past 0.12s batch window -> flushes pending damage
    updateLivingWeapons(world, 0.15);
    expect(world.livingWeapons.cryoSpire!.pendingDamage).toBe(0);
  });

  it('The Big One grows up to 12 feeds, caps radius at 240px, and glides smoothly instead of teleporting', () => {
    const world = createInitialWorldState();
    const barrel = makeBarrel([createModuleItem('big_mine'), null, null, null]);
    const node = compileBarrelPlan(barrel, []).blocks[0].rootNodes[0];

    for (let i = 0; i < 20; i += 1) {
      emitCastNode(world, node, 400, 400, 0, 1, -1);
    }
    const mine = world.livingWeapons.bigMine!;
    expect(mine).not.toBeNull();
    expect(mine.feedCount).toBe(12);
    expect(mine.radius).toBeLessThanOrEqual(240);

    // Aiming far across the arena should set a smooth glide target rather than teleporting on the same frame.
    const startX = mine.x;
    world.player.aimTargetX = 1050;
    world.player.aimTargetY = 400;
    emitCastNode(world, node, 800, 400, 0, 1, -1);
    expect(mine.x).toBe(startX);
    expect(mine.targetX).toBeGreaterThan(startX + 100);

    updateLivingWeapons(world, 0.25);
    expect(mine.x).toBeGreaterThan(startX);
    expect(mine.x).toBeLessThan(mine.targetX);
  });

  it('Queen Wasp spawns one persistent hunter and batches feeds into dives', () => {
    const world = createInitialWorldState();
    const barrel = makeBarrel([createModuleItem('queen_wasp', true), null, null, null]);
    const node = compileBarrelPlan(barrel, []).blocks[0].rootNodes[0];

    emitCastNode(world, node, 400, 400, 0, 1, -1);
    expect(world.livingWeapons.queenWasp).not.toBeNull();
    expect(world.livingWeapons.queenWasp!.maxDrones).toBe(8);
  });
});
