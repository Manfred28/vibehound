/**
 * Ace Miniboss behavior, HUD HP visibility, Phase 2 overdrive, and signature maneuver tests.
 */
import { describe, expect, it } from 'vitest';
import { createHeadlessCanvas, installHeadlessBrowserGlobals } from '../../../scripts/lib/headlessEngine';
import { compileBarrelPlan } from '../chainCompiler';
import { getCanonicalEnemyArmor, getCanonicalEnemyHp, getFlatEnemyHp } from '../enemies/scaling';
import { WinghoundEngine } from '../engine';
import {
  ACE_PHASE2_HP_THRESHOLD,
  ACE_SPECIAL_TELEGRAPH_SEC,
  getAceMinibossProfile,
  updateAceMiniboss,
} from '../engine/aceMiniboss';
import type { EngineRuntime } from '../engine/runtime';
import { compileFlatDefenseProfile } from '../flight/defense';
import { createStarterBarrel } from '../ordnance/draftPool';
import { generateRunMap, getActMap } from '../runMap/mapGenerator';
import { buildCombatEncounter, buildWaveRosterForEncounter } from '../runMap/nodeEncounters';
import type { EnemyKind } from '../engineState';
import type { HudSnapshot } from '../types';

installHeadlessBrowserGlobals();

function startEliteFight(act: 1 | 2 | 3 = 1, seed = 42) {
  const map = generateRunMap(seed);
  const actMap = getActMap(map, act);
  const eliteNode = actMap.nodes.find((n) => n.type === 'elite')!;
  const encounter = buildCombatEncounter(actMap, eliteNode, 0);
  let lastHud: HudSnapshot | null = null;
  const engine = new WinghoundEngine(createHeadlessCanvas(), {
    onHudUpdate: (snap) => {
      lastHud = snap;
    },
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
  return { engine, encounter, getHud: () => lastHud };
}

describe('Ace Minibosses', () => {
  it('gives every act/pack heavy ace a unique named profile and miniboss HP/armor tier', () => {
    const aceKinds: EnemyKind[] = [
      'calico_bomber',
      'spider_weaver',
      'magma_tortie',
      'hell_gargoyle',
      'void_maine_coon',
      'light_bastion_shorthair',
      'vault_persian',
      'card_bouncer',
      'card_dealer',
      'void_eclipse',
      'void_tuxedo',
    ];
    const names = new Set(aceKinds.map((k) => getAceMinibossProfile(k).name));
    expect(names.size).toBe(aceKinds.length);
    expect(getAceMinibossProfile('vault_persian')).toMatchObject({
      name: 'Madam Tumbler',
      subtitle: 'Keeper of the Combination',
      accentHex: '#D4AF5F',
      signatureLabel: 'Double Ladder',
    });
    expect(getAceMinibossProfile('card_bouncer')).toMatchObject({
      name: '"Tiny" McGraw',
      signatureLabel: 'Cut the Deck',
    });
    expect(getAceMinibossProfile('card_dealer')).toMatchObject({
      name: 'Queenie Vance',
      signatureLabel: 'Find the Lady',
    });

    for (const act of [1, 2, 3] as const) {
      expect(getFlatEnemyHp('miniboss', act)).toBeGreaterThan(getFlatEnemyHp('elite', act) * 3);
      expect(getCanonicalEnemyArmor('calico_bomber', act, false, true)).toBeGreaterThan(
        getCanonicalEnemyArmor('calico_bomber', act, true, false)
      );
      expect(getCanonicalEnemyHp('calico_bomber', act, false, true)).toBe(getFlatEnemyHp('miniboss', act));
    }
  });

  it('spawns the Ace Miniboss on the final wave of an elite node', () => {
    const map = generateRunMap(101);
    const act1 = getActMap(map, 1);
    const eliteNode = act1.nodes.find((n) => n.type === 'elite')!;
    const enc = buildCombatEncounter(act1, eliteNode, 0);
    const finalWave = buildWaveRosterForEncounter(enc, enc.totalWaves);
    expect(finalWave.some((e) => e.isMiniboss)).toBe(true);
  });

  it('surfaces Ace Miniboss HP, armor, name, and phase in HudSnapshot', () => {
    const { engine, encounter, getHud } = startEliteFight(1, 42);
    const w = engine.world;
    w.player.invulnTimer = 99;

    // Fast-forward through earlier waves until the Ace Miniboss spawns
    let ace = w.enemies.find((e) => e.isMiniboss);
    for (let i = 0; i < 60 * 25 && !ace; i += 1) {
      if (w.wave < encounter.totalWaves && i % 10 === 0) {
        for (const e of w.enemies) e.hp = 0;
      }
      engine.step(1 / 60);
      ace = w.enemies.find((e) => e.isMiniboss);
    }

    expect(ace).toBeDefined();
    for (let i = 0; i < 10; i += 1) engine.step(1 / 60);

    const hud = getHud();
    expect(hud?.boss).not.toBeNull();
    expect(hud?.boss?.isMiniboss).toBe(true);
    expect(hud?.boss?.name).toBe(getAceMinibossProfile(ace!.kind).name);
    expect(hud?.boss?.maxHp).toBe(Math.ceil(ace!.maxHp));
    expect(hud?.boss?.hp).toBeGreaterThan(0);
    expect(hud?.boss?.phase).toBe(1);
    expect(hud?.boss?.maxArmor).toBeGreaterThan(0);

    engine.destroy();
  });

  it('escalates to Phase 2 at 55% HP, reforges partial armor, calls wingmen, and fires signature maneuvers', () => {
    const { engine, encounter, getHud } = startEliteFight(1, 77);
    const w = engine.world;
    w.player.invulnTimer = 99;

    let ace = w.enemies.find((e) => e.isMiniboss);
    for (let i = 0; i < 60 * 25 && !ace; i += 1) {
      if (w.wave < encounter.totalWaves && i % 10 === 0) {
        for (const e of w.enemies) e.hp = 0;
      }
      engine.step(1 / 60);
      ace = w.enemies.find((e) => e.isMiniboss);
    }
    expect(ace).toBeDefined();

    // Break armor and drop Ace below 55% HP threshold
    ace!.armor = 0;
    ace!.hp = Math.floor(ace!.maxHp * (ACE_PHASE2_HP_THRESHOLD - 0.05));
    const warningsBefore = w.spawnWarnings.length;

    engine.step(1 / 60);
    expect(ace!.phase).toBe(2);
    expect(ace!.aceReinforcementsCalled).toBe(true);
    expect(ace!.armor).toBeGreaterThan(0);
    expect(w.spawnWarnings.length).toBeGreaterThan(warningsBefore);

    // Clear phase-shift invuln and verify signature telegraph triggers
    ace!.invulnTimer = 0;
    ace!.aceSpecialCooldown = 0.05;
    ace!.x = 640;
    ace!.y = 240;
    for (let i = 0; i < 15; i += 1) engine.step(1 / 60);
    expect(ace!.aceSpecialTelegraph).toBeGreaterThan(0);
    expect(ace!.aceSpecialTelegraph).toBeLessThanOrEqual(ACE_SPECIAL_TELEGRAPH_SEC);

    const hud = getHud();
    expect(hud?.boss?.phase).toBe(2);

    engine.destroy();
  });

  it('closes the Act 3 ace halo in on the player', () => {
    const { engine } = startEliteFight(3);
    const w = engine.world;
    while (w.enemies.length === 0) engine.step(1 / 60);
    const ace = Object.assign(w.enemies[0], {
      kind: 'light_bastion_shorthair', isMiniboss: true, phase: 1, hp: 1000, maxHp: 1000, aceSpecialTelegraph: 0.01,
    });
    w.haloMines = [];
    updateAceMiniboss({ world: w } as EngineRuntime, ace, 1 / 60, 0, true);
    expect(w.haloMines).toMatchObject([
      { ownerKind: 'light_bastion_shorthair', direction: 'implode', currentRadius: 230, isBoss: true },
    ]);
    expect(Math.hypot(w.haloMines[0].x - w.player.x, w.haloMines[0].y - w.player.y)).toBeLessThan(230);
    engine.destroy();
  });

  it('fires Madam Tumbler Double Ladder at ±0.45 rad in Phase 1 and ±0.3 rad in Phase 2, half a step apart', () => {
    const { engine } = startEliteFight(2);
    const w = engine.world;
    while (w.enemies.length === 0) engine.step(1 / 60);
    const ace = Object.assign(w.enemies[0], {
      kind: 'vault_persian' as EnemyKind,
      isMiniboss: true,
      phase: 1 as 1 | 2,
      hp: 3600,
      maxHp: 3600,
      aceSpecialAngle: Math.PI / 2,
      aceSpecialTelegraph: 0.01,
    });
    for (const eb of w.enemyBullets) eb.active = false;
    w.activeEnemyBulletCount = 0;

    updateAceMiniboss({ world: w } as EngineRuntime, ace, 1 / 60, Math.PI / 2, true);
    const p1Bars = w.enemyBullets.filter((b) => b.active && b.kinematic === 'ladder');
    expect(p1Bars).toHaveLength(2);
    expect(p1Bars[0].angle).toBeCloseTo(Math.PI / 2 - 0.45, 4);
    expect(p1Bars[1].angle).toBeCloseTo(Math.PI / 2 + 0.45, 4);
    expect(Math.abs(p1Bars[0].kinNextDropAt - p1Bars[1].kinNextDropAt)).toBeCloseTo(55, 2);

    // Phase 2 narrows angles to ±0.3 rad
    for (const eb of w.enemyBullets) eb.active = false;
    w.activeEnemyBulletCount = 0;
    ace.phase = 2;
    ace.aceSpecialAngle = Math.PI / 2;
    ace.aceSpecialTelegraph = 0.01;
    updateAceMiniboss({ world: w } as EngineRuntime, ace, 1 / 60, Math.PI / 2, true);
    const p2Bars = w.enemyBullets.filter((b) => b.active && b.kinematic === 'ladder');
    expect(p2Bars).toHaveLength(2);
    expect(p2Bars[0].angle).toBeCloseTo(Math.PI / 2 - 0.3, 4);
    expect(p2Bars[1].angle).toBeCloseTo(Math.PI / 2 + 0.3, 4);
    engine.destroy();
  });
});
