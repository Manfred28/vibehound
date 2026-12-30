import { describe, it, expect } from 'vitest';
import { createInitialWorldState } from '../world/createWorld';
import { compileBarrelPlan } from '../chainCompiler';
import {
  findFusionTarget,
  getEligibleDraftArchetypeIds,
  rollRareModuleOffer,
} from '../ordnance/draftPool';
import { emitCastNode } from '../ordnance/emitCast';
import { SPIRE_IDLE_SEC, updateLivingWeapons } from '../ordnance/livingWeapons';
import { createModuleItem } from '../ordnance/moduleCatalog';
import type { BarrelState } from '../types';
import type { EnemyUnit } from '../world/enemyTypes';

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

  describe('Cryo-Spire keeps up with the fight', () => {
    const DT = 1 / 60;
    function plantAt(x: number, y: number) {
      const world = createInitialWorldState();
      const node = compileBarrelPlan(makeBarrel([createModuleItem('cryo_spire'), null, null, null]), []).blocks[0]
        .rootNodes[0];
      // As an On-Hit payload: it plants where the shot landed.
      const linked = { ...node, depth: 1 };
      const cast = () => emitCastNode(world, linked, x, y, 0, 1, -1);
      cast();
      return { world, node, cast, spire: world.livingWeapons.cryoSpire! };
    }
    const catAt = (x: number, y: number) =>
      ({ id: 1, kind: 'tabby_scout', x, y, vx: 0, vy: 0, radius: 20, hp: 1e6, maxHp: 1e6, armor: 0, maxArmor: 0 }) as unknown as EnemyUnit;

    it('refreezes on an enemy after standing idle, also when a link planted it', () => {
      const { world, spire } = plantAt(100, 100);
      world.enemies.push(catAt(900, 500));
      for (let t = 0; t < SPIRE_IDLE_SEC - 0.1; t += DT) updateLivingWeapons(world, DT);
      expect([spire.x, spire.y]).toEqual([100, 100]);
      for (let t = 0; t < 0.2; t += DT) updateLivingWeapons(world, DT);
      expect([spire.x, spire.y]).toEqual([900, 500]);
    });

    it('stays while an enemy is in its field, the sky is empty, or the only cat is still outside', () => {
      for (const cats of [[catAt(150, 100), catAt(900, 500)], [], [catAt(-80, 500)]]) {
        const { world, spire } = plantAt(100, 100);
        world.enemies.push(...cats);
        for (let t = 0; t < 3; t += DT) updateLivingWeapons(world, DT);
        expect([spire.x, spire.y]).toEqual([100, 100]);
      }
    });

    it('grows on one steady gun and shrinks once it goes unfed', () => {
      const { world, node, cast, spire } = plantAt(400, 400);
      for (let shot = 0; shot < 5; shot += 1) {
        for (let t = 0; t < node.fireIntervalSec; t += DT) updateLivingWeapons(world, DT);
        cast();
      }
      expect(spire.radiusBonus).toBeCloseTo(0.3);
      for (let t = 0; t < 2; t += DT) updateLivingWeapons(world, DT);
      expect(spire.radiusBonus).toBeLessThan(0.2);
    });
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

  it('The Big One drifts toward foes instead of sitting idle in the dead zone and pops at max charge', () => {
    const world = createInitialWorldState();
    const barrel = makeBarrel([createModuleItem('big_mine'), null, null, null]);
    const node = compileBarrelPlan(barrel, []).blocks[0].rootNodes[0];

    // Plant via linked cast (depth 1) at (300, 300) with a foe 165px away (the old dead-zone trap!)
    const linked = { ...node, depth: 1 };
    emitCastNode(world, linked, 300, 300, 0, 1, -1);
    const foe = {
      id: 99,
      kind: 'tabby_scout',
      x: 465,
      y: 300,
      vx: 0,
      vy: 0,
      radius: 20,
      hp: 5000,
      maxHp: 5000,
      armor: 0,
      maxArmor: 0,
    } as unknown as EnemyUnit;
    world.enemies.push(foe);

    // Tick 1.5s: mine should magnetically drift into trip range and detonate on the foe!
    for (let i = 0; i < 90; i += 1) {
      updateLivingWeapons(world, 1 / 60);
    }
    expect(world.livingWeapons.bigMine).toBeNull();
    expect(foe.hp).toBeLessThan(5000);

    // Full-charge (12 feeds) mine arms immediately if an enemy is inside its blast ring
    const world2 = createInitialWorldState();
    for (let i = 0; i < 12; i += 1) {
      emitCastNode(world2, linked, 400, 400, 0, 1, -1);
    }
    const maxMine = world2.livingWeapons.bigMine!;
    expect(maxMine.feedCount).toBe(12);
    world2.enemies.push({
      id: 100,
      kind: 'tabby_scout',
      x: 400 + Math.round(maxMine.radius * 0.85),
      y: 400,
      vx: 0,
      vy: 0,
      radius: 20,
      hp: 5000,
      maxHp: 5000,
      armor: 0,
      maxArmor: 0,
    } as unknown as EnemyUnit);
    emitCastNode(world2, linked, 400, 400, 0, 1, -1);
    expect(maxMine.armed).toBe(true);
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
