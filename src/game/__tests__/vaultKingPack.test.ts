import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  createHeadlessCanvas,
  installHeadlessBrowserGlobals,
} from '../../../scripts/lib/headlessEngine';
import { THE_TREASURY_BIOME } from '../biomes';
import { compileBarrelPlan } from '../chainCompiler';
import { getEnemyThreatTags } from '../enemies/enemyMeta';
import {
  getCanonicalEnemyArmor,
  getCanonicalEnemyHp,
  getScaledEnemyAttack,
} from '../enemies/scaling';
import { WinghoundEngine } from '../engine';
import { updateEnemyBullets } from '../engine/hazardsSystem';
import {
  canFitKinematicVolley,
  createDefaultPlayerBullet,
  createInitialWorldState,
  dropRecallCoinsForOwner,
  ENEMY_BULLET_RADII,
  ENEMY_BULLET_SPEED_MULT,
  PER_KINEMATIC_ACTIVE_CAPS,
  spawnEnemyBullet,
  type EnemyUnit,
} from '../engineState';
import { compileFlatDefenseProfile } from '../flight/defense';
import { clearEnemyBulletsWithChaff } from '../ordnance/chaff';
import { createStarterBarrel } from '../ordnance/draftPool';
import { generateRunMap, getActMap } from '../runMap/mapGenerator';
import {
  bringsOwnCats,
  buildCombatEncounter,
  buildWaveRosterForEncounter,
  getRegularKinds,
} from '../runMap/nodeEncounters';

installHeadlessBrowserGlobals();

const DT = 1 / 60;
const NOOP_DMG = () => {};

function baseAttack(isHeavy = false) {
  return { damage: 15, accuracy: 100, isHeavy, isBoss: false };
}

function stepBullets(world: ReturnType<typeof createInitialWorldState>, seconds: number): void {
  const steps = Math.round(seconds / DT);
  for (let i = 0; i < steps; i += 1) {
    updateEnemyBullets(world, DT, NOOP_DMG);
  }
}

function makeDummyOwner(id: number, x: number, y: number): EnemyUnit {
  return {
    id,
    kind: 'vault_munchkin',
    level: 2,
    x,
    y,
    vx: 0,
    vy: 0,
    angle: Math.PI / 2,
    radius: 20,
    hp: 160,
    maxHp: 160,
    armor: 0,
    maxArmor: 0,
    armorBrokenTimer: 0,
    fireCooldown: 3,
    stateTimer: 2,
    telegraphTimer: 0,
    telegraphAngle: Math.PI / 2,
    hitFlash: 0,
    igniteDps: 0,
    igniteTimer: 0,
    igniteTickAccum: 0,
    napalmTickAccum: 0,
    scorchedTimer: 0,
    scorchedBonus: 0,
    sunderTimer: 0,
    sunderBonus: 0,
    phase: 1,
    spiralAngle: 0,
    orbitDir: 1,
    targetX: x,
    targetY: y,
    scoreValue: 175,
    dropChance: 0.18,
    isElite: false,
  };
}

describe("The Vault King's Pack — movements, cats, and squad", () => {
  it('recall: flies outbound, brakes, hangs, homes back to its cat, and vanishes on arrival', () => {
    const world = createInitialWorldState();
    world.player.x = 120;
    world.player.y = 620;
    const owner = makeDummyOwner(42, 640, 180);
    world.enemies.push(owner);

    const b = spawnEnemyBullet(
      world,
      640,
      180,
      Math.PI / 2,
      265 / ENEMY_BULLET_SPEED_MULT,
      ENEMY_BULLET_RADII.gold_coin,
      'gold_coin',
      baseAttack(),
      6.5,
      undefined,
      undefined,
      false,
      'vault_munchkin',
      undefined,
      {
        kind: 'recall',
        triggerAt: 1.0,
        auxDuration: 0.7,
        speedMult: 320 / 265,
        brakeDuration: 0.25,
        ownerId: owner.id,
      }
    )!;

    expect(b.active).toBe(true);
    expect(b.kinematic).toBe('recall');
    expect(b.ownerId).toBe(owner.id);

    // After 1.05s: coin has braked and is hanging still
    stepBullets(world, 1.05);
    expect(b.active).toBe(true);
    expect(b.kinStage).toBe(1);
    expect(b.vx).toBe(0);
    expect(b.vy).toBe(0);

    // Move the cat sideways while the coin hangs so we confirm homing follows the cat
    owner.x = 800;
    owner.y = 220;

    // Step past 0.7s hang -> coin is now flying toward the moved cat at ~320 px/s
    stepBullets(world, 0.75);
    expect(b.active).toBe(true);
    expect(b.kinStage).toBe(2);
    expect(Math.hypot(b.vx, b.vy)).toBeCloseTo(320, 0);
    expect(b.vx).toBeGreaterThan(0);

    // Step until it reaches the cat -> vanishes cleanly
    stepBullets(world, 1.5);
    expect(b.active).toBe(false);
    expect(world.activeEnemyBulletCount).toBe(0);
  });

  it('recall: coins fall, turn grey, and stop hurting immediately when their cat dies', () => {
    const world = createInitialWorldState();
    world.player.x = 640;
    world.player.y = 440;
    const owner = makeDummyOwner(77, 640, 180);
    world.enemies.push(owner);

    const b = spawnEnemyBullet(
      world,
      640,
      440, // directly on top of player
      Math.PI / 2,
      265 / ENEMY_BULLET_SPEED_MULT,
      ENEMY_BULLET_RADII.gold_coin,
      'gold_coin',
      baseAttack(),
      6.5,
      undefined,
      undefined,
      false,
      'vault_munchkin',
      undefined,
      {
        kind: 'recall',
        triggerAt: 1.0,
        auxDuration: 0.7,
        speedMult: 320 / 265,
        ownerId: owner.id,
      }
    )!;

    // Kill the cat before the next bullet update: coin must drop and deal 0 damage
    owner.hp = 0;
    let damaged = 0;
    updateEnemyBullets(world, DT, () => {
      damaged += 1;
    });
    expect(b.active).toBe(false);
    expect(world.activeEnemyBulletCount).toBe(0);
    expect(damaged).toBe(0);

    // Also verify direct dropRecallCoinsForOwner helper spawns grey falling coin particles
    owner.hp = 160;
    spawnEnemyBullet(
      world,
      500,
      300,
      Math.PI / 2,
      265 / ENEMY_BULLET_SPEED_MULT,
      ENEMY_BULLET_RADII.gold_coin,
      'gold_coin',
      baseAttack(),
      6.5,
      undefined,
      undefined,
      false,
      'vault_munchkin',
      undefined,
      { kind: 'recall', triggerAt: 1.0, auxDuration: 0.7, speedMult: 320 / 265, ownerId: owner.id }
    );
    expect(dropRecallCoinsForOwner(world, owner.id)).toBe(1);
    expect(world.activeEnemyBulletCount).toBe(0);
    expect(world.particles.some((pt) => pt.active && pt.color === '#94A3B8' && pt.shape === 'coin')).toBe(
      true
    );
  });

  it('recall: fades within 0.25s when coming to rest within 92px of the player, and downgrades under bulletsReturn', () => {
    const world = createInitialWorldState();
    const owner = makeDummyOwner(5, 640, 180);
    world.enemies.push(owner);
    // Coin stops around y = 180 + 265 * (1.0 - 0.125) = 412; park player within 92px
    world.player.x = 640;
    world.player.y = 445;
    world.player.invulnTimer = 10;

    const b = spawnEnemyBullet(
      world,
      640,
      180,
      Math.PI / 2,
      265 / ENEMY_BULLET_SPEED_MULT,
      ENEMY_BULLET_RADII.gold_coin,
      'gold_coin',
      baseAttack(),
      6.5,
      undefined,
      undefined,
      false,
      'vault_munchkin',
      undefined,
      { kind: 'recall', triggerAt: 1.0, auxDuration: 0.7, speedMult: 320 / 265, ownerId: owner.id }
    )!;

    stepBullets(world, 1.02);
    expect(b.kinStage).toBe(1);
    expect(b.lifetime).toBeLessThanOrEqual(0.25 + DT);
    stepBullets(world, 0.3);
    expect(b.active).toBe(false);

    // bulletsReturn exclusion: recall flies straight
    const returnWorld = createInitialWorldState();
    returnWorld.activeEncounter = {
      act: 2,
      nodeType: 'skirmish',
      flight: { bulletsReturn: true },
    } as NonNullable<typeof returnWorld.activeEncounter>;
    expect(canFitKinematicVolley(returnWorld, 'recall', 3)).toBe(false);
    const rb = spawnEnemyBullet(
      returnWorld,
      640,
      200,
      Math.PI / 2,
      265 / ENEMY_BULLET_SPEED_MULT,
      ENEMY_BULLET_RADII.gold_coin,
      'gold_coin',
      baseAttack(),
      5,
      undefined,
      undefined,
      false,
      'vault_munchkin',
      undefined,
      { kind: 'recall', triggerAt: 1.0, auxDuration: 0.7, speedMult: 320 / 265, ownerId: 5 }
    )!;
    expect(rb.kinematic).toBe('linear');
    expect(rb.kinDowngraded).toBe(true);
  });

  it('whole-volley limit fallback: volleys that do not fit fly entirely straight (never mixed)', () => {
    const world = createInitialWorldState();
    const owner = makeDummyOwner(9, 640, 180);
    world.enemies.push(owner);

    // Fill 13 of 15 recall slots -> 2 slots left -> a 3-coin volley must NOT fit
    for (let i = 0; i < PER_KINEMATIC_ACTIVE_CAPS.recall - 2; i += 1) {
      spawnEnemyBullet(
        world,
        200 + i * 20,
        150,
        Math.PI / 2,
        265 / ENEMY_BULLET_SPEED_MULT,
        ENEMY_BULLET_RADII.gold_coin,
        'gold_coin',
        baseAttack(),
        5,
        undefined,
        undefined,
        false,
        'vault_munchkin',
        undefined,
        { kind: 'recall', triggerAt: 1.0, auxDuration: 0.7, speedMult: 320 / 265, ownerId: owner.id }
      );
    }
    expect(canFitKinematicVolley(world, 'recall', 2)).toBe(true);
    expect(canFitKinematicVolley(world, 'recall', 3)).toBe(false);

    // Same for swell (cap 9): 7 active -> 3-coin Korat volley doesn't fit
    for (let i = 0; i < PER_KINEMATIC_ACTIVE_CAPS.swell - 2; i += 1) {
      spawnEnemyBullet(
        world,
        200 + i * 25,
        150,
        Math.PI / 2,
        230 / ENEMY_BULLET_SPEED_MULT,
        8,
        'gold_coin',
        baseAttack(),
        5,
        undefined,
        undefined,
        false,
        'vault_korat',
        undefined,
        { kind: 'swell', triggerAt: 220, swellRate: 0.4, maxRadius: 75 }
      );
    }
    expect(canFitKinematicVolley(world, 'swell', 2)).toBe(true);
    expect(canFitKinematicVolley(world, 'swell', 3)).toBe(false);

    // Verify a live Korat actually fires all 3 coins straight when only 2 swell slots remain
    const engine = new WinghoundEngine(createHeadlessCanvas(), {
      onHudUpdate: () => {},
      onVictoryReady: () => {},
      onGameOver: () => {},
    });
    const map = generateRunMap(1);
    const actMap = { ...getActMap(map, 2), bossKind: 'boss_vault_king' as const };
    const def = compileFlatDefenseProfile('terrier', [], [], []);
    engine.startEncounter({
      encounter: buildCombatEncounter(actMap, actMap.nodes.find((n) => n.type === 'skirmish')!, 0),
      planeId: 'terrier',
      currentHull: def.maxHull,
      castPlan: compileBarrelPlan(createStarterBarrel('terrier'), [], 1),
      defenseProfile: def,
      relicIds: [],
    });
    const w = engine.world;
    w.castPlan = null;
    w.waveSpawnQueue.length = 0;
    w.enemies.length = 0;
    const korat = makeDummyOwner(100, 640, 200);
    korat.kind = 'vault_korat';
    korat.fireCooldown = 0;
    korat.telegraphTimer = DT * 0.5;
    korat.telegraphAngle = Math.PI / 2;
    w.enemies.push(korat);
    // Fill 7 swell slots so 2 remain
    for (let i = 0; i < 7; i += 1) {
      spawnEnemyBullet(
        w,
        120 + i * 20,
        100,
        Math.PI / 2,
        230 / ENEMY_BULLET_SPEED_MULT,
        8,
        'gold_coin',
        baseAttack(),
        5,
        undefined,
        undefined,
        false,
        'vault_korat',
        undefined,
        { kind: 'swell', triggerAt: 220, swellRate: 0.4, maxRadius: 75 }
      );
    }
    engine.step(DT);
    const newlyFired = w.enemyBullets.filter((eb) => eb.active && eb.age < 0.05 && eb.x > 600);
    expect(newlyFired).toHaveLength(3);
    // None of the 3 should be swell (all 3 fell back to linear)
    expect(newlyFired.every((eb) => eb.kinematic === 'linear')).toBe(true);
    engine.destroy();
  });

  it('ladder: drops coins every 110px (max 6 drops, <=10 active coins per bar) and skips drops within 60px of player', () => {
    const world = createInitialWorldState();
    world.player.x = 100;
    world.player.y = 100;

    const bar = spawnEnemyBullet(
      world,
      100,
      360,
      0, // flying right along x
      150 / ENEMY_BULLET_SPEED_MULT,
      ENEMY_BULLET_RADII.bullion_bar,
      'bullion_bar',
      baseAttack(true),
      9.0,
      undefined,
      undefined,
      false,
      'vault_persian',
      undefined,
      {
        kind: 'ladder',
        triggerAt: 110,
        ladderDrops: 6,
        ladderMode: 0,
        childSpeed: 90 / ENEMY_BULLET_SPEED_MULT,
        childLifetime: 3.5,
      }
    )!;

    // Fly 110px (~0.75s) -> 1st drop spawns 2 coins going up and down at ~90px/s
    stepBullets(world, 0.78);
    const firstDrop = world.enemyBullets.filter((eb) => eb.active && eb.parentSerial === bar.bulletSerial);
    expect(firstDrop).toHaveLength(2);
    expect(Math.hypot(firstDrop[0].vx, firstDrop[0].vy)).toBeCloseTo(90, 0);
    expect(firstDrop[0].vy * firstDrop[1].vy).toBeLessThan(0); // opposite sides

    // Step across all 6 drops -> never exceeds 10 active coins per bar, and stops dropping after 6
    let peakChildren = firstDrop.length;
    for (let s = 0; s < 300; s += 1) {
      updateEnemyBullets(world, DT, NOOP_DMG);
      const children = world.enemyBullets.filter((eb) => eb.active && eb.parentSerial === bar.bulletSerial);
      peakChildren = Math.max(peakChildren, children.length);
    }
    expect(peakChildren).toBeLessThanOrEqual(10);
    expect(bar.kinDropsLeft).toBe(0);

    // Fairness: skip drop when bar is within 60px of player
    const fairWorld = createInitialWorldState();
    fairWorld.player.x = 210; // exact spot of 1st drop (100 + 110)
    fairWorld.player.y = 360;
    fairWorld.player.invulnTimer = 10;
    const fairBar = spawnEnemyBullet(
      fairWorld,
      100,
      360,
      0,
      150 / ENEMY_BULLET_SPEED_MULT,
      ENEMY_BULLET_RADII.bullion_bar,
      'bullion_bar',
      baseAttack(true),
      9.0,
      undefined,
      undefined,
      false,
      'vault_persian',
      undefined,
      { kind: 'ladder', triggerAt: 110, ladderDrops: 6, ladderMode: 0 }
    )!;
    stepBullets(fairWorld, 0.8);
    const droppedNearPlayer = fairWorld.enemyBullets.filter(
      (eb) => eb.active && eb.parentSerial === fairBar.bulletSerial
    );
    expect(droppedNearPlayer).toHaveLength(0);
    expect(fairBar.kinDropsLeft).toBe(5); // drop was consumed and skipped
  });

  it('swell: stays radius 8 until 220px, then grows +0.4px per px flown up to 75 without changing damage', () => {
    const world = createInitialWorldState();
    world.player.x = 100;
    world.player.y = 100;

    const b = spawnEnemyBullet(
      world,
      100,
      360,
      0,
      230 / ENEMY_BULLET_SPEED_MULT,
      8,
      'gold_coin',
      baseAttack(),
      6.5,
      undefined,
      undefined,
      false,
      'vault_korat',
      undefined,
      { kind: 'swell', triggerAt: 220, swellRate: 0.4, maxRadius: 75 }
    )!;

    const initDamage = b.damage;
    // After 0.85s (~195.5px < 220px): still radius 8
    stepBullets(world, 0.85);
    expect(b.radius).toBeCloseTo(8, 3);

    // At ~300px flown (~1.304s): radius = 8 + (300 - 220) * 0.4 = 40
    stepBullets(world, 0.45);
    const expectedAt300 = Math.min(75, 8 + Math.max(0, b.kinDistTraveled - 220) * 0.4);
    expect(b.radius).toBeCloseTo(expectedAt300, 2);
    expect(b.radius).toBeGreaterThan(35);
    expect(b.radius).toBeLessThan(46);
    expect(b.damage).toBe(initDamage);

    // Past ~388px flown (~1.85s total): capped at radius 75
    stepBullets(world, 0.65);
    expect(b.radius).toBeCloseTo(75, 3);
    expect(b.damage).toBe(initDamage);
  });

  it('excludes recall, ladder, and swell from ricochet_walls bounty and keeps them chaff-clearable', () => {
    const world = createInitialWorldState();
    world.activeBounty = {
      mutators: ['ricochet_walls'],
      scaling: {},
      contract: { mutatorId: 'ricochet_walls' },
    };
    const owner = makeDummyOwner(3, 640, 120);
    world.enemies.push(owner);

    const b1 = spawnEnemyBullet(
      world,
      640,
      360,
      Math.PI / 2,
      265 / ENEMY_BULLET_SPEED_MULT,
      ENEMY_BULLET_RADII.gold_coin,
      'gold_coin',
      baseAttack(true),
      5,
      undefined,
      undefined,
      false,
      'vault_munchkin',
      undefined,
      { kind: 'recall', triggerAt: 1.0, auxDuration: 0.7, speedMult: 320 / 265, ownerId: owner.id }
    )!;
    const b2 = spawnEnemyBullet(
      world,
      640,
      360,
      Math.PI / 2,
      150 / ENEMY_BULLET_SPEED_MULT,
      ENEMY_BULLET_RADII.bullion_bar,
      'bullion_bar',
      baseAttack(true),
      5,
      undefined,
      undefined,
      false,
      'vault_persian',
      undefined,
      { kind: 'ladder', triggerAt: 110, ladderDrops: 6 }
    )!;
    const b3 = spawnEnemyBullet(
      world,
      640,
      360,
      Math.PI / 2,
      230 / ENEMY_BULLET_SPEED_MULT,
      8,
      'gold_coin',
      baseAttack(true),
      5,
      undefined,
      undefined,
      false,
      'vault_korat',
      undefined,
      { kind: 'swell', triggerAt: 220, swellRate: 0.4, maxRadius: 75 }
    )!;

    expect(b1.bouncesRemaining).toBe(0);
    expect(b2.bouncesRemaining).toBe(0);
    expect(b3.bouncesRemaining).toBe(0);

    const chaff = createDefaultPlayerBullet();
    chaff.active = true;
    chaff.x = 640;
    chaff.y = 360;
    chaff.radius = 40;
    chaff.isShrapnel = false;
    chaff.chaffClearCap = 6;
    chaff.chaffClearChance = 1;
    chaff.chaffClearedCount = 0;

    clearEnemyBulletsWithChaff(world, chaff);
    expect(world.activeEnemyBulletCount).toBe(0);
    expect(chaff.chaffClearedCount).toBe(3);
  });

  it('registers Vault King pack roster, Act 2 HP/armor/damage, threat tags, biome, and painted sprites', () => {
    expect(bringsOwnCats('boss_vault_king')).toBe(true);
    expect(getRegularKinds({ act: 2, actBossKind: 'boss_vault_king' })).toEqual([
      'vault_munchkin',
      'vault_persian',
      'vault_korat',
    ]);
    expect(THE_TREASURY_BIOME.regularEnemyKinds).toEqual([
      'vault_munchkin',
      'vault_persian',
      'vault_korat',
    ]);

    // Standard wave 1 light count (3 munchkins; extraLight: -1 was dropped after run-sim measurement)
    const map = generateRunMap(7);
    const actMap = { ...getActMap(map, 2), bossKind: 'boss_vault_king' as const };
    const enc = buildCombatEncounter(actMap, actMap.nodes.find((n) => n.type === 'skirmish')!, 0);
    const w1 = buildWaveRosterForEncounter(enc, 1);
    expect(w1.find((r) => r.kind === 'vault_munchkin')?.count).toBe(3);

    // Flat Act 2 HP, Armor, and Attack rules
    expect(getCanonicalEnemyHp('vault_munchkin', 2)).toBe(160);
    expect(getCanonicalEnemyHp('vault_persian', 2)).toBe(335);
    expect(getCanonicalEnemyHp('vault_korat', 2)).toBe(235);
    expect(getCanonicalEnemyHp('vault_munchkin', 2, true)).toBe(780);
    expect(getCanonicalEnemyHp('vault_persian', 2, false, true)).toBe(3600);
    expect(getCanonicalEnemyArmor('vault_persian', 2)).toBeGreaterThan(0);
    expect(getCanonicalEnemyArmor('vault_munchkin', 2)).toBe(0);
    expect(getCanonicalEnemyArmor('vault_korat', 2)).toBe(0);
    expect(getScaledEnemyAttack('regular_shot', 2).damage).toBe(13);
    expect(getScaledEnemyAttack('heavy_shot', 2).damage).toBe(15);
    expect(getScaledEnemyAttack('sniper_shot', 2).damage).toBe(15);
    expect(getScaledEnemyAttack('sniper_shot', 2, true).damage).toBe(17);

    // Threat tags
    expect(getEnemyThreatTags('vault_munchkin')).toEqual(['pack_front']);
    expect(getEnemyThreatTags('vault_persian')).toEqual(['armored', 'bullet_hell']);
    expect(getEnemyThreatTags('vault_korat')).toEqual(['snipers']);

    // Painted sprite files exist on disk
    for (const file of [
      'src/assets/images/vault_munchkin_1798572371392.jpg',
      'src/assets/images/vault_persian_1798572394766.jpg',
      'src/assets/images/vault_korat_1798572370955.jpg',
    ]) {
      expect(existsSync(resolve(process.cwd(), file)), file).toBe(true);
    }
  });

  it('Korat holds its spot when player closes in, Ace Korat fires a second +0.21 rad volley 0.9s later, and skirmishes stay <= 60 enemy bullets', () => {
    const map = generateRunMap(11);
    const actMap = { ...getActMap(map, 2), bossKind: 'boss_vault_king' as const };
    const def = compileFlatDefenseProfile('terrier', [], [], []);

    // 1. Ace Korat second volley 0.9s later turned by +0.21 rad
    const duelEngine = new WinghoundEngine(createHeadlessCanvas(), {
      onHudUpdate: () => {},
      onVictoryReady: () => {},
      onGameOver: () => {},
    });
    duelEngine.startEncounter({
      encounter: buildCombatEncounter(actMap, actMap.nodes.find((n) => n.type === 'skirmish')!, 0),
      planeId: 'terrier',
      currentHull: def.maxHull,
      castPlan: compileBarrelPlan(createStarterBarrel('terrier'), [], 1),
      defenseProfile: def,
      relicIds: [],
    });
    const dw = duelEngine.world;
    dw.castPlan = null;
    dw.waveSpawnQueue.length = 0;
    dw.enemies.length = 0;
    const koratAce = makeDummyOwner(201, 640, 220);
    koratAce.kind = 'vault_korat';
    koratAce.isMiniboss = true;
    koratAce.hp = 3600;
    koratAce.maxHp = 3600;
    koratAce.fireCooldown = 0;
    koratAce.telegraphTimer = DT * 0.5;
    koratAce.telegraphAngle = Math.PI / 2;
    koratAce.aceSpecialCooldown = 99;
    dw.enemies.push(koratAce);
    // Park player very close — Korat should NOT flee from its target spot
    dw.player.x = 640;
    dw.player.y = 310;
    dw.player.invulnTimer = 99;

    duelEngine.step(DT);
    const volley1 = dw.enemyBullets.filter((b) => b.active && b.kinematic === 'swell');
    expect(volley1).toHaveLength(3);
    expect(Math.hypot(koratAce.x - 640, koratAce.y - 220)).toBeLessThan(12);

    // Step 0.95s -> second volley fires turned by +0.21 rad
    for (let i = 0; i < 57; i += 1) duelEngine.step(DT);
    const allSwell = dw.enemyBullets.filter((b) => b.active && b.kinematic === 'swell');
    expect(allSwell.length).toBeGreaterThanOrEqual(6);
    const angles = allSwell.map((b) => b.angle);
    expect(angles.some((a) => Math.abs(a - (Math.PI / 2 + 0.21)) < 0.02)).toBe(true);
    duelEngine.destroy();

    // 2. Pack skirmish peak enemy bullet count <= 60
    const skEngine = new WinghoundEngine(createHeadlessCanvas(), {
      onHudUpdate: () => {},
      onVictoryReady: () => {},
      onGameOver: () => {},
    });
    skEngine.startEncounter({
      encounter: buildCombatEncounter(actMap, actMap.nodes.find((n) => n.type === 'skirmish')!, 0),
      planeId: 'terrier',
      currentHull: def.maxHull,
      castPlan: compileBarrelPlan(createStarterBarrel('terrier'), [], 1),
      defenseProfile: def,
      relicIds: [],
    });
    let peakEnemyBullets = 0;
    for (let i = 0; i < 60 * 18; i += 1) {
      skEngine.world.player.invulnTimer = 1;
      skEngine.step(DT);
      peakEnemyBullets = Math.max(peakEnemyBullets, skEngine.world.activeEnemyBulletCount);
    }
    expect(peakEnemyBullets).toBeLessThanOrEqual(60);
    skEngine.destroy();
  });
});
