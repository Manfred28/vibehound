import { describe, expect, it } from 'vitest';
import { compileBarrelPlan } from '../chainCompiler';
import { calicoBomberHandler } from '../enemies/act1SkyArmada';
import { getCanonicalEnemyHp } from '../enemies/scaling';
import type { EnemyBehaviorContext } from '../enemies/types';
import { spawnDropForEnemyDeath } from '../engine/lootSystem';
import type { EngineRuntime } from '../engine/runtime';
import {
  createInitialWorldState,
  MAX_SPAWNS_PER_FRAME,
  rebuildEnemySpatialGrid,
  WORLD_W,
  type EnemyUnit,
} from '../engineState';
import { REPAIR_RIVET_BASE_HEAL } from '../flight/inCombatDrops';
import { emitCastNode } from '../ordnance/emitCast';
import { createModuleItem } from '../ordnance/moduleCatalog';
import { updatePlayerBullets } from '../ordnance/updateBullets';
import { formatTelemetrySummaryText, summarizeTelemetryLog } from '../persistence/telemetryLog';
import type { BarrelState } from '../types';

function makeDummyEnemy(id: number, x: number, y: number, hp = 500): EnemyUnit {
  return {
    id,
    kind: 'tabby_scout',
    x,
    y,
    vx: 0,
    vy: 0,
    targetX: x,
    targetY: y,
    radius: 24,
    hp,
    maxHp: hp,
    armor: 0,
    maxArmor: 0,
    armorBrokenTimer: 0,
    level: 1,
    scoreValue: 100,
    fireCooldown: 2,
    stateTimer: 0,
    phase: 1,
    angle: Math.PI / 2,
    spiralAngle: 0,
    orbitDir: 1,
    hitFlash: 0,
    igniteDps: 0,
    igniteTimer: 0,
    igniteTickAccum: 0,
    napalmTickAccum: 0,
    scorchedTimer: 0,
    scorchedBonus: 0,
    sunderTimer: 0,
    sunderBonus: 0,
    isElite: false,
    dropChance: 1,
    telegraphTimer: 0,
    telegraphAngle: Math.PI / 2,
  };
}

describe('Playtest regression fixes', () => {
  it('keeps Rivet Bolt -> On-Hit -> Siren firing past MAX_SPAWNS_PER_FRAME and drops Siren on the struck target', () => {
    const world = createInitialWorldState();
    const barrel: BarrelState = {
      slotCount: 4,
      slots: [
        createModuleItem('rivet_bolt', false),
        createModuleItem('on_hit_trigger', false),
        createModuleItem('siren_torpedo', false),
        null,
      ],
      reserveCapacity: 2,
      reserve: [],
      enchantments: {},
      retrofits: [],
    };
    const plan = compileBarrelPlan(barrel);
    const rootNode = plan.blocks[0].rootNodes[0];

    const foe = makeDummyEnemy(101, 320, 260, 5000);
    world.enemies.push(foe);
    rebuildEnemySpatialGrid(world);
    world.player.x = 320;
    world.player.y = 420;
    world.player.aimAngle = -Math.PI / 2;

    // Simulate > 180 volleys resetting spawnsThisFrame each frame like WinghoundEngine.update()
    for (let volley = 0; volley < MAX_SPAWNS_PER_FRAME + 45; volley += 1) {
      world.spawnsThisFrame = 0;
      emitCastNode(
        world,
        rootNode,
        world.player.x,
        world.player.y - 20,
        -Math.PI / 2,
        1,
        -1,
        () => {}
      );
      for (let step = 0; step < 6; step += 1) {
        rebuildEnemySpatialGrid(world);
        updatePlayerBullets(world, 1 / 60, () => {});
      }
    }

    expect(world.stageShotsByProjectile.rivet ?? 0).toBeGreaterThanOrEqual(
      MAX_SPAWNS_PER_FRAME + 45
    );
    expect(world.stageShotsByProjectile.siren ?? 0).toBeGreaterThan(20);

    // Verify active/recent Siren drops target the struck foe (320, 260), never the stale default (640, 216)
    const activeDrop = world.sirenDrops.find((sd) => sd.active);
    if (activeDrop) {
      expect(Math.hypot(activeDrop.targetX - foe.x, activeDrop.targetY - foe.y)).toBeLessThan(65);
    }
  });

  it('targets a moving player directly with Calico Bomber center yarn and nearby Yarn-Snare', () => {
    const world = createInitialWorldState();
    const maxHp = getCanonicalEnemyHp('calico_bomber', 1, false, false);
    const mob = makeDummyEnemy(201, WORLD_W * 0.5, 160, maxHp);
    mob.kind = 'calico_bomber';
    mob.fireCooldown = 0;
    world.enemies.push(mob);

    // Player strafing right at full cruise speed
    world.player.x = WORLD_W * 0.5;
    world.player.y = 480;
    world.player.vx = 310;
    world.player.vy = 0;

    const angleToPlayer = Math.atan2(world.player.y - mob.y, world.player.x - mob.x);
    const ctx: EnemyBehaviorContext = {
      world,
      spawnEnemy: () => undefined,
      spawnPhysicalLoot: () => {},
    };

    calicoBomberHandler.update(mob, ctx, 1 / 60, angleToPlayer, true);

    const activeYarn = world.enemyBullets.filter((b) => b.active);
    expect(activeYarn.length).toBe(3);

    // At least one shot (center) must fire directly at the player's actual angle
    const minAngleError = Math.min(
      ...activeYarn.map((b) => Math.abs(Math.atan2(b.vy, b.vx) - angleToPlayer))
    );
    expect(minAngleError).toBeLessThan(0.02);

    // Yarn-Snare should drop near the player's flight path (< 200px), not 450px away
    expect(world.haloMines).toHaveLength(1);
    const snareDist = Math.hypot(
      world.haloMines[0].x - world.player.x,
      world.haloMines[0].y - world.player.y
    );
    expect(snareDist).toBeLessThan(200);
  });

  it('keeps the Calico ace volley at 11 yarns, one of them on its aim line', () => {
    const world = createInitialWorldState();
    const mob = makeDummyEnemy(202, WORLD_W * 0.5, 160, 1250);
    mob.kind = 'calico_bomber';
    mob.isMiniboss = true;
    mob.fireCooldown = 0;
    world.enemies.push(mob);
    world.player.x = WORLD_W * 0.5;
    world.player.y = 480;
    world.player.vx = 0;
    world.player.vy = 0;
    const ctx: EnemyBehaviorContext = {
      world,
      spawnEnemy: () => undefined,
      spawnPhysicalLoot: () => {},
    };

    calicoBomberHandler.update(mob, ctx, 1 / 60, Math.PI / 2, true);

    const yarns = world.enemyBullets.filter((b) => b.active);
    expect(yarns).toHaveLength(11);
    expect(
      Math.min(...yarns.map((b) => Math.abs(Math.atan2(b.vy, b.vx) - Math.PI / 2)))
    ).toBeLessThan(0.05);
  });

  it('caps in-combat Repair Rivet drops per encounter and uses reduced base heal', () => {
    expect(REPAIR_RIVET_BASE_HEAL).toBe(6);

    const world = createInitialWorldState();
    world.activeEncounter = {
      id: 'act1_skirmish_test',
      nodeId: 'n_1_0',
      act: 1,
      biomeAct: 1,
      nodeType: 'skirmish',
      title: 'Test Skirmish',
      subtitle: 'Act 1 Patrol',
      totalWaves: 2,
      isBossNode: false,
      isEliteNode: false,
      ascension: 0,
      actNumber: 1,
    };
    world.player.hp = 30;
    world.player.maxHp = 100;

    const rt = { world } as EngineRuntime;
    const foe = makeDummyEnemy(301, 500, 300, 10);
    foe.dropChance = 1;

    for (let i = 0; i < 60; i += 1) {
      spawnDropForEnemyDeath(rt, foe);
    }

    const rivets = world.lootDrops.filter((d) => d.kind === 'repair_rivet');
    expect(rivets.length).toBeLessThanOrEqual(1);
    for (const r of rivets) {
      expect(r.amount).toBe(6);
    }
  });

  it('summarizes and formats recorded telemetry logs cleanly', () => {
    const agg = summarizeTelemetryLog([
      {
        id: 'r1',
        recordedAt: '2026-12-24T10:00:00.000Z',
        version: 'v0.1',
        runId: 'run1',
        planeId: 'terrier',
        ascension: 0,
        act: 1,
        nodeType: 'skirmish',
        encounterId: 'enc1',
        outcome: 'clear',
        durationSec: 40,
        kills: 12,
        damageDealt: 1800,
        damageTakenHull: 18,
        hitsTaken: 2,
        dashesUsed: 7,
        remainingHull: 82,
        maxHull: 100,
        scripCollected: 25,
        repairRivetsDropped: 1,
        overchargeEvents: 0,
        peakBullets: 24,
        barrelSlots: ['rivet_bolt', 'on_hit_trigger', 'siren_torpedo', 'empty'],
        relicIds: ['lucky_aviator_scarf'],
        damageByProjectile: { rivet: 900, siren: 900 },
        damageTakenBySource: { calico_bomber: 18 },
      },
    ]);
    expect(agg.totalEncounters).toBe(1);
    expect(agg.avgDurationSec).toBe(40);
    expect(agg.avgHullTaken).toBe(18);
    expect(agg.avgRivetsDropped).toBe(1);

    const text = formatTelemetrySummaryText([
      {
        id: 'r1',
        recordedAt: '2026-12-24T10:00:00.000Z',
        version: 'v0.1',
        runId: 'run1',
        planeId: 'terrier',
        ascension: 0,
        act: 1,
        nodeType: 'skirmish',
        encounterId: 'enc1',
        outcome: 'clear',
        durationSec: 40,
        kills: 12,
        damageDealt: 1800,
        damageTakenHull: 18,
        hitsTaken: 2,
        dashesUsed: 7,
        remainingHull: 82,
        maxHull: 100,
        scripCollected: 25,
        repairRivetsDropped: 1,
        overchargeEvents: 0,
        peakBullets: 24,
        barrelSlots: ['rivet_bolt', 'on_hit_trigger', 'siren_torpedo', 'empty'],
        relicIds: ['lucky_aviator_scarf'],
        damageByProjectile: { rivet: 900, siren: 900 },
        damageTakenBySource: { calico_bomber: 18 },
      },
    ]);
    expect(text).toContain('Winghound Flight Recorder');
    expect(text).toContain('rivet_bolt | on_hit_trigger | siren_torpedo');
  });
});
