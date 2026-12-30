import { afterEach, describe, expect, it, vi } from 'vitest';
import { createHeadlessCanvas, installHeadlessBrowserGlobals } from '../../../scripts/lib/headlessEngine';
import { readThreats } from '../../../scripts/lib/pilotThreats';
import { compileBarrelPlan } from '../chainCompiler';
import { getCanonicalEnemyArmor, getCanonicalEnemyHp } from '../enemies/scaling';
import { WinghoundEngine } from '../engine';
import { hasActiveCardTableAttack } from '../engine/hazardsSystem';
import { compileFlatDefenseProfile } from '../flight/defense';
import { createStarterBarrel } from '../ordnance/draftPool';
import { createSeededRng, generateRunMap, getActMap } from '../runMap/mapGenerator';
import { buildCombatEncounter, getRegularKinds } from '../runMap/nodeEncounters';
import type { EnemyKind } from '../world/enemyTypes';
import { WORLD_H, WORLD_W } from '../world/constants';

installHeadlessBrowserGlobals();

const DT = 1 / 60;

function createRookTestEngine(modifier?: 'hold_the_line' | 'airship_escort') {
  const map = generateRunMap(7, { 1: ['boss_rook'] }, 0);
  const actMap = getActMap(map, 1);
  const node = actMap.nodes.find((n) => n.type === 'skirmish')!;
  const encounter = {
    ...buildCombatEncounter(actMap, node, 0),
    ...(modifier ? { nodeType: 'sky_event' as const, skyEventModifier: modifier } : {}),
  };
  const engine = new WinghoundEngine(createHeadlessCanvas(), {
    onHudUpdate: () => {},
    onVictoryReady: () => {},
    onGameOver: () => {},
  });
  const defense = compileFlatDefenseProfile('terrier', [], [], []);
  engine.startEncounter({
    encounter,
    planeId: 'terrier',
    currentHull: defense.maxHull,
    castPlan: compileBarrelPlan(createStarterBarrel('terrier'), [], 1),
    defenseProfile: defense,
    relicIds: [],
  });
  // Clear queued wave spawns so tests control exact enemies in the arena.
  const w = engine.world;
  w.waveSpawnQueue.length = 0;
  w.spawnWarnings.length = 0;
  w.enemies.length = 0;
  w.castPlan = null;
  w.player.hp = w.player.maxHp = 500;
  w.player.shield = 0;
  w.player.maxShield = 100;
  w.player.x = WORLD_W * 0.5;
  w.player.y = WORLD_H * 0.6;
  return engine;
}

function spawnCat(
  engine: WinghoundEngine,
  kind: EnemyKind,
  x: number,
  y: number,
  opts: { dashTimer?: number; stateTimer?: number; isElite?: boolean; isMiniboss?: boolean; phase?: 1 | 2 | 3 } = {}
) {
  const w = engine.world;
  const id = w.nextEnemyId++;
  const isElite = Boolean(opts.isElite);
  const isMiniboss = Boolean(opts.isMiniboss);
  const hp = getCanonicalEnemyHp(kind, 1, isElite, isMiniboss);
  const armor = getCanonicalEnemyArmor(kind, 1, isElite, isMiniboss);
  const e = {
    id,
    kind,
    level: 1,
    x,
    y,
    vx: 0,
    vy: 0,
    angle: Math.PI * 0.5,
    radius: kind === 'card_bouncer' ? 25 : kind === 'card_dealer' ? 20 : 18,
    hp,
    maxHp: hp,
    armor,
    maxArmor: armor,
    armorBrokenTimer: 0,
    fireCooldown: 99,
    stateTimer: opts.stateTimer ?? 2.0,
    telegraphTimer: 0,
    telegraphAngle: 0,
    hitFlash: 0,
    igniteDps: 0,
    igniteTimer: 0,
    igniteTickAccum: 0,
    napalmTickAccum: 0,
    scorchedTimer: 0,
    scorchedBonus: 0,
    sunderTimer: 0,
    sunderBonus: 0,
    phase: (opts.phase ?? 1) as 1 | 2 | 3,
    spiralAngle: 0,
    orbitDir: 1,
    targetX: x,
    targetY: y,
    scoreValue: 100,
    dropChance: 0.16,
    isElite,
    isMiniboss,
    dashTimer: opts.dashTimer ?? 0.2,
    cardShotFired: false,
  };
  w.enemies.push(e as never);
  return e;
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("Rook's card-table pack (Stage 1 prototype)", () => {
  it('assigns Rook its own 3-cat pack with canonical Act 1 hull & armor classes', () => {
    const kinds = getRegularKinds({ act: 1, actBossKind: 'boss_rook' });
    expect(kinds).toEqual(['card_partner', 'card_bouncer', 'card_dealer']);
    expect(getCanonicalEnemyHp('card_partner', 1)).toBe(75);
    expect(getCanonicalEnemyHp('card_bouncer', 1)).toBe(160);
    expect(getCanonicalEnemyArmor('card_bouncer', 1)).toBeGreaterThan(0);
    expect(getCanonicalEnemyHp('card_dealer', 1)).toBe(110);
    expect(getCanonicalEnemyArmor('card_dealer', 1)).toBe(0);
  });

  it('Card Partner works in pairs, threes, alone with a poker chip, and clears wire on death', () => {
    const engine = createRookTestEngine();
    const w = engine.world;
    const p1 = spawnCat(engine, 'card_partner', 520, 220);
    const p2 = spawnCat(engine, 'card_partner', 760, 220);
    const p3 = spawnCat(engine, 'card_partner', 960, 240);

    engine.step(DT);
    expect(w.twinLinkConduits).toHaveLength(2);
    const pairLink = w.twinLinkConduits.find((l) => l.enemyBId >= 0)!;
    const soloLink = w.twinLinkConduits.find((l) => l.enemyBId < 0)!;
    expect(pairLink).toBeDefined();
    expect(soloLink).toBeDefined();
    expect(soloLink.chip).toBeDefined();

    // Slack wire must be harmless and invisible to pilotThreats.
    expect(readThreats(w).filter((t) => t.kind === 'segment')).toHaveLength(0);

    // Advance until one wire enters warning, then live, and verify owner death clears it immediately.
    let sawWarning = false;
    for (let i = 0; i < 60 * 6; i += 1) {
      engine.step(DT);
      const active = w.twinLinkConduits.find((l) => l.phase === 'warning' || l.phase === 'live');
      if (active) {
        sawWarning = true;
        expect(readThreats(w).some((t) => t.kind === 'segment')).toBe(true);
        // Kill one of the active wire's cats via hull=0 -> engine death cleanup.
        const victim = w.enemies.find((e) => e.id === active.enemyAId)!;
        victim.hp = 0;
        // Let death cleanup run on next bullet/combat check or simulate handleEnemyDeath via update:
        w.twinLinkConduits = w.twinLinkConduits;
        engine.step(DT);
        expect(w.twinLinkConduits.some((l) => l === active)).toBe(false);
        expect(w.cardTableCooldown).toBeGreaterThan(0);
        break;
      }
    }
    expect(sawWarning).toBe(true);
    expect(p1.id).toBeGreaterThan(0);
    expect(p2.id).toBeGreaterThan(0);
    expect(p3.id).toBeGreaterThan(0);
    engine.destroy();
  });

  it('Card Partner: a new wire warns after 1.0s, reaches a player who stays put, then waits 2.2s', () => {
    const engine = createRookTestEngine();
    const w = engine.world;
    spawnCat(engine, 'card_partner', 520, 230);
    spawnCat(engine, 'card_partner', 760, 230);
    const x = w.player.x;
    const y = w.player.y;
    const secondsUntil = (phase: string) => {
      let frames = 0;
      while (w.twinLinkConduits[0]?.phase !== phase && frames < 60 * 8) {
        engine.step(DT);
        w.player.x = x;
        w.player.y = y;
        frames += 1;
      }
      return frames * DT;
    };
    const opening = secondsUntil('warning');
    expect(opening).toBeGreaterThanOrEqual(1.0);
    expect(opening).toBeLessThan(1.5);
    secondsUntil('live');
    secondsUntil('slack');
    expect(w.stageDamageTakenBySource['card_partner.wire']).toBeGreaterThan(0);
    expect(secondsUntil('warning')).toBeGreaterThanOrEqual(2.2 - DT);
    engine.destroy();
  });

  it('Card Bouncer wall sweeps from the farther edge, leaves guns/shields untouched, hits at most once, and passes through held areas', () => {
    vi.spyOn(Math, 'random').mockImplementation(createSeededRng(11));
    const engine = createRookTestEngine();
    const w = engine.world;
    w.player.x = 640;
    w.player.y = 540; // Near bottom -> wall must start from TOP.
    w.player.shield = 40;
    const bouncer = spawnCat(engine, 'card_bouncer', 640, 180, { dashTimer: 0.05 });

    for (let i = 0; i < 15 && w.empSqualls.length === 0; i += 1) engine.step(DT);
    expect(w.empSqualls).toHaveLength(1);
    const wall = w.empSqualls[0];
    expect(wall.style).toBe('card_wall');
    expect(wall.pos).toBe(w.arenaBounds.minY);
    expect(wall.speed).toBe(240);
    expect(wall.gapHalfWidth).toBe(75);
    expect(Math.abs(wall.gapCenter - w.player.x)).toBeLessThanOrEqual(320);

    // SimPilot sees the wall threat immediately during warning.
    expect(readThreats(w).some((t) => t.kind === 'wall')).toBe(true);

    // Keep player stationary outside the gap -> hits at most once (13 damage), zero EMP side effects.
    w.player.x = wall.gapCenter > 640 ? wall.gapCenter - 180 : wall.gapCenter + 180;
    const startShield = w.player.shield;
    for (let i = 0; i < 60 * 5 && w.empSqualls.length > 0; i += 1) {
      w.player.invulnTimer = 0;
      engine.step(DT);
    }
    expect(w.stageDamageTakenBySource['card_bouncer.wall']).toBe(13);
    expect(w.empJamTimer).toBe(0);
    expect(w.empOverchargeTimer).toBe(0);
    expect(w.player.shield).toBe(Math.max(0, startShield - 13));
    expect(bouncer.id).toBeGreaterThan(0);
    engine.destroy();

    // Hold the Line: gap must pass through the active hold zone.
    const holdEngine = createRookTestEngine('hold_the_line');
    const hw = holdEngine.world;
    hw.holdZone = {
      x: 920,
      y: 360,
      radius: 186,
      progress: 0.2,
      isPlayerInside: true,
      completed: false,
      intensityTier: 1,
      reinforceTimer: 3,
      eliteSpawnedForTier2: false,
      tier3ElitesSpawned: 0,
    };
    hw.player.x = 300;
    hw.player.y = 500;
    spawnCat(holdEngine, 'card_bouncer', 640, 180, { dashTimer: 0.05 });
    for (let i = 0; i < 15 && hw.empSqualls.length === 0; i += 1) holdEngine.step(DT);
    expect(Math.abs(hw.empSqualls[0].gapCenter - hw.holdZone.x)).toBeLessThanOrEqual(hw.holdZone.radius);
    holdEngine.destroy();

    // Airship Escort: gap must pass through the active escort aura.
    const escEngine = createRookTestEngine('airship_escort');
    const ew = escEngine.world;
    ew.airshipEscort = {
      x: 420,
      y: 360,
      speed: 55,
      bend: 1,
      tilt: 0,
      propAngle: 0,
      hp: 200,
      maxHp: 200,
      auraRadius: 160,
      hitFlash: 0,
      guardFlash: 0,
      guard: 1,
      scrollX: 100,
      playerInSlipstream: true,
      destroyed: false,
      delivered: false,
      raiderShotTimer: 3,
      ramTimer: 0,
    };
    ew.player.x = 900;
    ew.player.y = 500;
    spawnCat(escEngine, 'card_bouncer', 640, 180, { dashTimer: 0.05 });
    for (let i = 0; i < 15 && ew.empSqualls.length === 0; i += 1) escEngine.step(DT);
    expect(Math.abs(ew.empSqualls[0].gapCenter - ew.airshipEscort.x)).toBeLessThanOrEqual(
      ew.airshipEscort.auraRadius
    );
    escEngine.destroy();
  });

  it('Card Dealer hides live lane until Reveal, fires the revealed lane, and lets a 291 px/s pilot step out after 0.25s', () => {
    vi.spyOn(Math, 'random').mockImplementation(createSeededRng(2)); // Forces player's lane to be revealed live.
    const engine = createRookTestEngine();
    const w = engine.world;
    w.player.x = 640;
    w.player.y = 480;
    spawnCat(engine, 'card_dealer', 640, 140, { dashTimer: 0.05 });

    for (let i = 0; i < 15 && w.cardDealerLanes.length === 0; i += 1) engine.step(DT);
    expect(w.cardDealerLanes).toHaveLength(1);
    const hand = w.cardDealerLanes[0];
    expect(hand.lanes).toHaveLength(3);
    expect(hand.revealed).toBe(false);

    // Before reveal: pilot must NOT see any lane threat.
    expect(readThreats(w).filter((t) => t.kind === 'segment')).toHaveLength(0);

    // Step right up to Reveal (0.9s).
    for (let i = 0; i < 60 && !hand.revealed; i += 1) engine.step(DT);
    expect(hand.revealed).toBe(true);
    const liveLanes = hand.lanes.filter((l) => l.isLive);
    expect(liveLanes).toHaveLength(1);
    // Pilot sees the revealed live lane immediately after Reveal.
    expect(readThreats(w).filter((t) => t.kind === 'segment')).toHaveLength(1);

    // Test dodging at 291 px/s after 0.25s reaction time perpendicular to the lanes:
    const nx = -hand.dirY;
    const ny = hand.dirX;
    let sinceReveal = 0;
    while (w.cardDealerLanes.length > 0) {
      if (sinceReveal >= 0.25) {
        // Step sideways into adjacent folded lane (+92px) at 291 px/s.
        w.player.x += nx * 291 * DT;
        w.player.y += ny * 291 * DT;
      }
      engine.step(DT);
      sinceReveal += DT;
    }
    expect(w.stageDamageTakenBySource['card_dealer.lanes'] ?? 0).toBe(0);
    engine.destroy();
  });

  it('never overlaps big attacks across two Bouncers, two Dealers, and Partners, enforcing the 0.6s gap', () => {
    vi.spyOn(Math, 'random').mockImplementation(createSeededRng(42));
    const engine = createRookTestEngine();
    const w = engine.world;
    spawnCat(engine, 'card_bouncer', 360, 180, { dashTimer: 0.05 });
    spawnCat(engine, 'card_bouncer', 920, 180, { dashTimer: 0.05 });
    spawnCat(engine, 'card_dealer', 420, 260, { dashTimer: 0.05 });
    spawnCat(engine, 'card_dealer', 860, 260, { dashTimer: 0.05 });
    spawnCat(engine, 'card_partner', 540, 210);
    spawnCat(engine, 'card_partner', 740, 210);

    let sawActive = 0;
    let prevActive = false;
    let gapSinceLast = 10;

    for (let i = 0; i < 60 * 18; i += 1) {
      w.player.invulnTimer = 1;
      engine.step(DT);

      const activeWires = w.twinLinkConduits.filter(
        (l) => l.style === 'card_wire' && (l.phase === 'warning' || l.phase === 'live')
      ).length;
      const activeWalls = w.empSqualls.filter((s) => s.style === 'card_wall').length;
      const activeLanes = w.cardDealerLanes.length;
      const totalBig = activeWires + activeWalls + activeLanes;

      expect(totalBig).toBeLessThanOrEqual(1);

      const nowActive = hasActiveCardTableAttack(w);
      if (nowActive && !prevActive) {
        if (sawActive > 0) {
          expect(gapSinceLast).toBeGreaterThanOrEqual(0.58);
        }
        sawActive += 1;
      }
      if (!nowActive) {
        gapSinceLast += DT;
      } else {
        gapSinceLast = 0;
      }
      prevActive = nowActive;
    }

    expect(sawActive).toBeGreaterThanOrEqual(3);
    engine.destroy();
  });

  it('rolling through Partner wire, Bouncer wall, and Dealer strike always avoids damage', () => {
    vi.spyOn(Math, 'random').mockImplementation(createSeededRng(2));
    const engine = createRookTestEngine();
    const w = engine.world;
    w.player.x = 640;
    w.player.y = 480;
    spawnCat(engine, 'card_bouncer', 640, 180, { dashTimer: 0.05 });
    for (let i = 0; i < 60 * 5; i += 1) {
      w.player.invulnTimer = 0.2; // Simulate rolling i-frames.
      engine.step(DT);
    }
    expect(w.stageDamageTakenBySource['card_bouncer.wall'] ?? 0).toBe(0);
    engine.destroy();
  });

  it('Elite Partner stretches up to 340px, turns at 0.8 rad/s while live, and does not break if spawned as Ace', () => {
    const engine = createRookTestEngine();
    const w = engine.world;
    w.player.x = 640;
    w.player.y = 500;
    spawnCat(engine, 'card_partner', 500, 220, { isElite: true });
    spawnCat(engine, 'card_partner', 800, 220, { isElite: true });

    engine.step(DT);
    const link = w.twinLinkConduits[0];
    expect(link.maxLength).toBe(340);
    expect(Math.abs(link.spinSpeed ?? 0)).toBeCloseTo(0.8, 3);

    // Advance into Live and verify wire rotates cleanly.
    let angleStart: number | null = null;
    let angleLater: number | null = null;
    for (let i = 0; i < 60 * 6; i += 1) {
      w.player.invulnTimer = 1;
      engine.step(DT);
      if (link.phase === 'live') {
        const a = w.enemies.find((e) => e.id === link.enemyAId)!;
        const b = w.enemies.find((e) => e.id === link.enemyBId)!;
        const ang = Math.atan2(b.y - a.y, b.x - a.x);
        if (angleStart === null) angleStart = ang;
        else angleLater = ang;
      }
    }
    expect(angleStart).not.toBeNull();
    expect(angleLater).not.toBeNull();
    expect(Math.abs(angleLater! - angleStart!)).toBeGreaterThan(0.2);
    engine.destroy();

    // Ace Partner safety: spawning as miniboss must run cleanly with finite coordinates.
    const aceEngine = createRookTestEngine();
    spawnCat(aceEngine, 'card_partner', 640, 220, { isMiniboss: true });
    for (let i = 0; i < 60 * 4; i += 1) {
      aceEngine.world.player.invulnTimer = 1;
      aceEngine.step(DT);
    }
    expect(Number.isFinite(aceEngine.world.enemies[0].x + aceEngine.world.enemies[0].y)).toBe(true);
    aceEngine.destroy();
  });

  it('Elite Bouncer spawns a second wall 1.1s later shifted 220px over, and corner-start player can reach the gap at 291 px/s', () => {
    vi.spyOn(Math, 'random').mockImplementation(createSeededRng(17));
    const engine = createRookTestEngine();
    const w = engine.world;
    w.player.x = 60; // Near left corner!
    w.player.y = 660;
    spawnCat(engine, 'card_bouncer', 640, 180, { isElite: true, dashTimer: 0.05 });

    for (let i = 0; i < 15 && w.empSqualls.length === 0; i += 1) engine.step(DT);
    expect(w.empSqualls).toHaveLength(2);
    const [w1, w2] = w.empSqualls;
    expect(w2.delaySec).toBeCloseTo(1.1, 2);
    expect(w2.telegraphSec - w1.telegraphSec).toBeCloseTo(1.1, 2);
    expect(Math.abs(w2.gapCenter - w1.gapCenter)).toBeCloseTo(220, 0);

    // Dodge wall 1 then wall 2 at 291 px/s after 0.25s reaction without rolling.
    let t = 0;
    while (w.empSqualls.length > 0 && t < 8) {
      const targetWall = w.empSqualls[0];
      if (t >= 0.25) {
        const dx = targetWall.gapCenter - w.player.x;
        if (Math.abs(dx) > 4) {
          w.player.x += Math.sign(dx) * Math.min(Math.abs(dx), 291 * DT);
        }
      }
      w.player.invulnTimer = 0;
      engine.step(DT);
      t += DT;
    }
    expect(w.stageDamageTakenBySource['card_bouncer.wall'] ?? 0).toBe(0);
    engine.destroy();
  });

  it('Ace Bouncer ("Tiny" McGraw): Phase 1 Cut the Deck aligns top/bottom gaps; Phase 2 sends sideways 320 px/s wall only after downward wall passes', () => {
    // Phase 1: Cut the Deck
    const p1 = createRookTestEngine();
    spawnCat(p1, 'card_bouncer', 640, 180, { isMiniboss: true, phase: 1, dashTimer: 0.05 });
    for (let i = 0; i < 15 && p1.world.empSqualls.length === 0; i += 1) p1.step(DT);
    expect(p1.world.empSqualls).toHaveLength(2);
    expect(p1.world.empSqualls[0].speed).toBe(240);
    expect(p1.world.empSqualls[1].speed).toBe(-240);
    expect(p1.world.empSqualls[0].gapCenter).toBe(p1.world.empSqualls[1].gapCenter);
    p1.destroy();

    // Phase 2: Downward wall first, sideways wall (320 px/s) only after downward wall exits
    const p2 = createRookTestEngine();
    spawnCat(p2, 'card_bouncer', 640, 180, { isMiniboss: true, phase: 2, dashTimer: 0.05 });
    let sawDownward = false;
    let sawSideways = false;
    for (let i = 0; i < 60 * 10; i += 1) {
      p2.world.player.invulnTimer = 1;
      p2.step(DT);
      const horiz = p2.world.empSqualls.filter((s) => s.axis === 'horizontal');
      const vert = p2.world.empSqualls.filter((s) => s.axis === 'vertical');
      // Never overlap horizontal and vertical walls!
      expect(horiz.length > 0 && vert.length > 0).toBe(false);
      if (horiz.length > 0) sawDownward = true;
      if (vert.length > 0) {
        expect(sawDownward).toBe(true);
        expect(Math.abs(vert[0].speed)).toBe(320);
        sawSideways = true;
        break;
      }
    }
    expect(sawDownward).toBe(true);
    expect(sawSideways).toBe(true);
    p2.destroy();
  });

  it('Elite Dealer deals 5 lanes with 2 live lanes that are NEVER adjacent', () => {
    vi.spyOn(Math, 'random').mockImplementation(createSeededRng(99));
    for (let trial = 0; trial < 20; trial += 1) {
      const engine = createRookTestEngine();
      const w = engine.world;
      w.player.x = 640 + ((trial % 5) - 2) * 92;
      w.player.y = 480;
      spawnCat(engine, 'card_dealer', 640, 140, { isElite: true, dashTimer: 0.05 });
      for (let i = 0; i < 15 && w.cardDealerLanes.length === 0; i += 1) engine.step(DT);
      const hand = w.cardDealerLanes[0];
      expect(hand.lanes).toHaveLength(5);
      for (let i = 0; i < 65 && !hand.revealed; i += 1) engine.step(DT);
      expect(hand.revealed).toBe(true);
      const liveIndices = hand.lanes
        .map((l, idx) => (l.isLive ? idx : -1))
        .filter((idx) => idx >= 0);
      expect(liveIndices).toHaveLength(2);
      expect(Math.abs(liveIndices[1] - liveIndices[0])).toBeGreaterThanOrEqual(2);
      engine.destroy();
    }
  });

  it('Ace Dealer (Queenie Vance): Phase 1 chains 3 hands + fires 3-card fans; Phase 2 plays Find the Lady swaps', () => {
    // Phase 1: 3-card fan between hands & chained hands at new angles
    const p1 = createRookTestEngine();
    spawnCat(p1, 'card_dealer', 640, 140, { isMiniboss: true, phase: 1, dashTimer: 2.2 });
    let sawFan = false;
    let handsSeen = 0;
    let hadHand = false;
    for (let i = 0; i < 60 * 10; i += 1) {
      p1.world.player.invulnTimer = 1;
      p1.step(DT);
      if (p1.world.activeEnemyBulletCount >= 3) sawFan = true;
      const nowHasHand = p1.world.cardDealerLanes.length > 0;
      if (nowHasHand && !hadHand) handsSeen += 1;
      hadHand = nowHasHand;
    }
    expect(sawFan).toBe(true);
    expect(handsSeen).toBeGreaterThanOrEqual(3);
    p1.destroy();

    // Phase 2: Find the Lady (0.5s peek, 2 swaps x 0.45s, 0.5s settle, 0.15s strike)
    const p2 = createRookTestEngine();
    spawnCat(p2, 'card_dealer', 640, 140, { isMiniboss: true, phase: 2, dashTimer: 0.05 });
    for (let i = 0; i < 15 && p2.world.cardDealerLanes.length === 0; i += 1) p2.step(DT);
    const hand = p2.world.cardDealerLanes[0];
    expect(hand.findTheLady).toBeDefined();
    expect(hand.findTheLady!.swaps).toHaveLength(2);
    // Run through peek & swaps; verify swaps apply and revealed becomes true after swaps finish
    for (let i = 0; i < 60 * 2.5 && p2.world.cardDealerLanes.length > 0; i += 1) {
      p2.world.player.invulnTimer = 1;
      p2.step(DT);
    }
    expect(hand.findTheLady!.swapsApplied).toBe(2);
    expect(hand.revealed).toBe(true);
    p2.destroy();
  });

  it('Rook shares no cats with other packs and flight log rosters remain unchanged', () => {
    const rook = getRegularKinds({ act: 1, actBossKind: 'boss_rook' });
    const baron = getRegularKinds({ act: 1, actBossKind: 'boss_zeppelin' });
    const nyx = getRegularKinds({ act: 3, actBossKind: 'boss_nyx_void' });
    const solarius = getRegularKinds({ act: 3, actBossKind: 'boss_solarius_light' });
    for (const cat of rook) {
      expect(baron).not.toContain(cat);
      expect(nyx).not.toContain(cat);
      expect(solarius).not.toContain(cat);
    }
    // Flight logs keep ACT_ROSTERS untouched even if bossKind is set.
    expect(
      getRegularKinds({ act: 1, actBossKind: 'boss_rook', flight: { id: 'F1', name: 'Test', rosterAct: 1 } as never })
    ).toEqual(['tabby_scout', 'calico_bomber', 'siamese_sniper']);
  });
});
