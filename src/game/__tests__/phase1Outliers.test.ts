import { beforeEach, describe, expect, it } from 'vitest';
import { compileBarrelPlan } from '../chainCompiler';
import { clearWorldPools, createInitialWorldState, type EngineWorldState } from '../engineState';
import { applyBulletHoming } from '../ordnance/bulletFlight';
import { detonateGlacialPincerClap } from '../ordnance/cryoOrdnance';
import { createStarterBarrel } from '../ordnance/draftPool';
import { fireTriggerPayload, updateDelayedMythicCasts } from '../ordnance/emitCast';
import { createModuleItem } from '../ordnance/moduleCatalog';
import { ON_BOUNCE_MIN_POWER } from '../ordnance/relayCharge';
import {
  getPincerClapPower,
  getVolleyPower,
  PINCER_REPEAT_CLAP_MULT,
  VOLLEY_CROWDED_MULT,
  VOLLEY_FULL_HITS,
} from '../ordnance/volleyFalloff';
import type { BarrelState, ModuleArchetypeId } from '../types';
import { createDefaultPlayerBullet } from '../world/playerBulletDefaults';

function makeBarrel(ids: ModuleArchetypeId[], upgraded: readonly ModuleArchetypeId[] = []): BarrelState {
  return {
    ...createStarterBarrel('terrier'),
    slotCount: Math.max(6, ids.length),
    slots: ids.map((id) => createModuleItem(id, upgraded.includes(id))),
    enchantments: {},
    retrofits: [],
  };
}

describe('Phase 1 outlier reins and Burst Clock fix', () => {
  let world: EngineWorldState;

  beforeEach(() => {
    world = createInitialWorldState();
  });

  it('bursts a linked payload with Burst Clock and spends only one relay charge', () => {
    const plan = compileBarrelPlan(
      makeBarrel(['rivet_bolt', 'on_hit_trigger', 'burst_clock', 'rail_slug'], ['burst_clock'])
    );
    const trig = plan.blocks[0].rootNodes[0].triggers[0];
    expect(trig.payload.burstRepeats).toBe(3);

    // First cast fires immediately at full charge; 2 repeats are queued 0.07s apart.
    fireTriggerPayload(world, trig, 300, 300, 0, -1, () => {}, 42);
    const firstBatch = world.playerBullets.filter((b) => b.active);
    expect(firstBatch).toHaveLength(1);
    expect(firstBatch[0].visualPower).toBe(1);
    expect(firstBatch[0].rootShotId).toBe(42);
    expect(world.delayedMythicCasts).toHaveLength(2);
    const firedAtAfterFirst = world.relayFiredAt.get(trig.payload.sourceSlotIndex);

    // Advance time to trigger both repeats; relay charge is not spent again and repeats keep full power & rootShotId.
    world.totalTime += 0.08;
    updateDelayedMythicCasts(world, 0.08, () => {});
    world.totalTime += 0.08;
    updateDelayedMythicCasts(world, 0.08, () => {});

    const allBullets = world.playerBullets.filter((b) => b.active);
    expect(allBullets).toHaveLength(3);
    for (const b of allBullets) {
      expect(b.visualPower).toBe(1);
      expect(b.rootShotId).toBe(42);
    }
    expect(world.relayFiredAt.get(trig.payload.sourceSlotIndex)).toBe(firedAtAfterFirst);
  });

  it('weakens the 13th hit of a volley on the same enemy and resets cleanly between fights', () => {
    for (let i = 1; i <= VOLLEY_FULL_HITS; i += 1) {
      expect(getVolleyPower(world, 1, 99)).toBe(1);
    }
    expect(getVolleyPower(world, 1, 99)).toBe(VOLLEY_CROWDED_MULT);
    expect(getVolleyPower(world, 1, 99)).toBe(VOLLEY_CROWDED_MULT);

    // Root id 0 means no falloff.
    for (let i = 0; i < 20; i += 1) {
      expect(getVolleyPower(world, 0, 99)).toBe(1);
    }

    // A new fight clears world pools so rootShotId 1 starts fresh.
    clearWorldPools(world);
    expect(getVolleyPower(world, 1, 99)).toBe(1);
  });

  it('deals 35% on the second Glacial Pincer clap from the same cast on the same enemy', () => {
    expect(getPincerClapPower(world, 7, 1, 55)).toBe(1);
    expect(getPincerClapPower(world, 7, 1, 55)).toBe(PINCER_REPEAT_CLAP_MULT);
    // A different cast on the same enemy starts fresh.
    expect(getPincerClapPower(world, 7, 2, 55)).toBe(1);

    // End-to-end check with detonateGlacialPincerClap
    clearWorldPools(world);
    const enemy = {
      id: 101,
      kind: 'tabby_scout',
      x: 300,
      y: 300,
      vx: 0,
      vy: 0,
      radius: 20,
      hp: 1000,
      maxHp: 1000,
      armor: 0,
      maxArmor: 0,
      hitFlash: 0,
      sunderTimer: 0,
      sunderBonus: 0,
      igniteTimer: 0,
      scorchedTimer: 0,
      rimeStacks: 0,
      corrodedStacks: 0,
      isElite: false,
      isMiniboss: false,
    } as unknown as (typeof world.enemies)[number];
    world.enemies.push(enemy);

    const makeBlade = () => {
      const b = createDefaultPlayerBullet();
      b.active = true;
      b.x = 300;
      b.y = 300;
      b.baseDamage = 42;
      b.pincerClapBonusMult = 0.8;
      b.explosionRadius = 70;
      b.rootShotId = 3;
      b.pincerCastId = 1;
      b.critChance = 0;
      return b;
    };

    const hpBefore1 = enemy.hp;
    detonateGlacialPincerClap(world, makeBlade(), () => {});
    const dmg1 = hpBefore1 - enemy.hp;

    enemy.rimeStacks = 0;
    const hpBefore2 = enemy.hp;
    detonateGlacialPincerClap(world, makeBlade(), () => {});
    const dmg2 = hpBefore2 - enemy.hp;

    expect(dmg1).toBe(80);
    expect(dmg2).toBe(Math.round(80 * PINCER_REPEAT_CLAP_MULT));
  });

  it('recharges On-Bounce Relay with a 40% minimum floor', () => {
    const plan = compileBarrelPlan(makeBarrel(['sawtooth_disc', 'on_bounce_trigger', 'rail_slug']));
    const trig = plan.blocks[0].rootNodes[0].triggers[0];

    fireTriggerPayload(world, trig, 300, 300, 0, -1, () => {}, 1);
    const first = world.playerBullets.find((b) => b.active)!;
    expect(first.visualPower).toBe(1);

    for (const b of world.playerBullets) b.active = false;
    world.spawnsThisFrame = 0;
    fireTriggerPayload(world, trig, 300, 300, 0, -1, () => {}, 1);
    const immediate = world.playerBullets.find((b) => b.active)!;
    expect(immediate.visualPower).toBe(ON_BOUNCE_MIN_POWER);
    expect(immediate.visualPower).toBe(0.4);
  });

  it('stops homing once a shot has bounced', () => {
    const enemy = {
      id: 202,
      x: 300,
      y: 200,
      hp: 100,
      maxHp: 100,
      radius: 18,
    } as unknown as (typeof world.enemies)[number];
    world.enemies.push(enemy);

    const b = createDefaultPlayerBullet();
    b.active = true;
    b.x = 200;
    b.y = 300;
    b.angle = 0;
    b.speed = 500;
    b.vx = 500;
    b.vy = 0;
    b.homing = 8;
    b.homingMaxTurnRad = 6;
    b.hasBounced = true;

    applyBulletHoming(world, b, 'standard', 0.1);
    expect(b.angle).toBe(0);
    expect(b.vx).toBe(500);
    expect(b.vy).toBe(0);

    // Without hasBounced, the exact same shot steers toward the enemy.
    b.hasBounced = false;
    applyBulletHoming(world, b, 'standard', 0.1);
    expect(b.angle).not.toBe(0);
  });
});
