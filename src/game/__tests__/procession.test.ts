import { describe, expect, it } from 'vitest';
import { createHeadlessCanvas, installHeadlessBrowserGlobals } from '../../../scripts/lib/headlessEngine';
import { compileBarrelPlan } from '../chainCompiler';
import { WinghoundEngine } from '../engine';
import { resetWorldHazards } from '../engine/hazardRegistry';
import { getStrikeColumns, getStrikeIn } from '../engine/processionHazard';
import { compileFlatDefenseProfile } from '../flight/defense';
import { createStarterBarrel } from '../ordnance/draftPool';
import { generateRunMap, getActMap } from '../runMap/mapGenerator';
import { buildCombatEncounter } from '../runMap/nodeEncounters';

installHeadlessBrowserGlobals();

const DT = 1 / 60;
const SLOWEST = 291;
const REACTION = 0.25;
const SOURCE = 'light_oracle_birman.procession';

function fly(playerX: number, birmans = 1, isMiniboss = false) {
  const actMap = getActMap(generateRunMap(7, { 3: ['boss_solarius_light'] }, 0), 3);
  const node = { ...actMap.nodes.find((n) => n.type === 'skirmish')!, airspaceFront: undefined, skirmishIntel: undefined };
  const engine = new WinghoundEngine(createHeadlessCanvas(), { onHudUpdate: () => {}, onVictoryReady: () => {}, onGameOver: () => {} });
  const defense = compileFlatDefenseProfile('terrier', [], [], []);
  engine.startEncounter({
    encounter: buildCombatEncounter(actMap, node, 0),
    planeId: 'terrier',
    currentHull: defense.maxHull,
    castPlan: compileBarrelPlan(createStarterBarrel('terrier'), [], 1),
    defenseProfile: defense,
    relicIds: [],
  });
  const w = engine.world;
  w.waveSpawnQueue.length = 0;
  w.spawnWarnings.length = 0;
  w.enemies.length = 0;
  w.castPlan = null;
  w.player.hp = w.player.maxHp = 900;
  w.player.shield = w.player.maxShield = 0;
  w.player.x = playerX;
  w.player.y = 620;
  for (let i = 0; i < birmans; i += 1) {
    w.enemies.push({
      id: w.nextEnemyId++, kind: 'light_oracle_birman', level: 3, x: 400 + i * 400, y: 150, vx: 0, vy: 0, angle: 0,
      radius: 23, hp: 420, maxHp: 420, armor: 0, maxArmor: 0, armorBrokenTimer: 0, fireCooldown: 0, stateTimer: 2,
      telegraphTimer: 0, telegraphAngle: 0, hitFlash: 0, igniteDps: 0, igniteTimer: 0, igniteTickAccum: 0,
      napalmTickAccum: 0, scorchedTimer: 0, scorchedBonus: 0, sunderTimer: 0, sunderBonus: 0, phase: 1, spiralAngle: 0,
      orbitDir: 1, targetX: 400 + i * 400, targetY: 150, scoreValue: 1, dropChance: 0, isElite: false, isMiniboss,
    } as never);
  }
  const step = () => {
    engine.step(DT);
    for (const b of w.enemyBullets) b.active = false;
  };
  return { engine, w, step, hurt: () => w.stageDamageTakenBySource[SOURCE] ?? 0 };
}

describe("Birman's Procession", () => {
  it('strikes six times in a beat of three, never two neighbours at once', () => {
    const { w, step } = fly(640);
    step();
    const h = w.processions[0];
    const beats = [0, 1, 2, 3].map((n) => getStrikeColumns(w, h, n).xs.map((x) => x / 128 + 1));
    expect(beats).toEqual([[1, 4, 7, 10], [2, 5, 8], [3, 6, 9], [1, 4, 7, 10]]);
    expect(h.strikeCount).toBe(6);
  });

  it('lets a slow plane step aside from anywhere, without a roll', () => {
    // One engine for all of them: building one per flight is what takes the time.
    const { engine, w, step, hurt } = fly(640);
    for (let x = 30; x <= 1250; x += 20) {
      resetWorldHazards(w);
      w.stageDamageTakenBySource = {};
      w.player.x = x;
      w.player.invulnTimer = 0;
      w.enemies[0].fireCooldown = 0;
      w.enemies[0].bossStepIndex = 0;
      let struck = false;
      let threatened = 0;
      for (let i = 0; i < 60 * 5; i += 1) {
        step();
        const h = w.processions[0];
        if (!h && struck) break;
        if (!h) continue;
        struck = true;
        const n = Array.from({ length: h.strikeCount }, (_, k) => k).find((k) => getStrikeIn(h, k) > 0);
        if (n === undefined) continue;
        const { xs, width } = getStrikeColumns(w, h, n);
        const mine = xs.find((c) => w.player.x >= c - 6 && w.player.x <= c + width + 6);
        threatened = mine === undefined ? 0 : threatened + DT;
        if (mine === undefined || threatened < REACTION) continue;
        // To the nearer side, unless that is the wall.
        const right = mine + width > 1270 ? false : mine < 10 || w.player.x > mine + width / 2;
        w.player.x += (right ? 1 : -1) * SLOWEST * DT;
      }
      expect(struck).toBe(true);
      expect(hurt(), `from x ${x}`).toBe(0);
    }
    engine.destroy();
  }, 30_000);

  it('hits whoever never moves, twice in six strikes', () => {
    const { step, hurt } = fly(640);
    for (let i = 0; i < 60 * 5; i += 1) step();
    expect(hurt()).toBe(30);
  });

  it('runs one at a time, and ends when its cat falls', () => {
    const { w, step } = fly(640, 2);
    for (let i = 0; i < 60 * 4; i += 1) {
      step();
      expect(w.processions.length).toBeLessThanOrEqual(1);
    }
    expect(w.processions).toHaveLength(1);
    const owner = w.enemies.find((e) => e.id === w.processions[0].ownerEnemyId)!;
    owner.hp = 0;
    owner.pendingRemoval = true;
    step();
    expect(w.processions).toHaveLength(0);
  });
});
