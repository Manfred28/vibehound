import { describe, expect, it } from 'vitest';
import { createHeadlessCanvas, installHeadlessBrowserGlobals } from '../../../scripts/lib/headlessEngine';
import { compileBarrelPlan } from '../chainCompiler';
import { WinghoundEngine } from '../engine';
import { resetWorldHazards } from '../engine/hazardRegistry';
import { getStrikeIn, getStrikeStrips } from '../engine/processionHazard';
import { compileFlatDefenseProfile } from '../flight/defense';
import { createStarterBarrel } from '../ordnance/draftPool';
import { generateRunMap, getActMap } from '../runMap/mapGenerator';
import { buildCombatEncounter } from '../runMap/nodeEncounters';

installHeadlessBrowserGlobals();

const DT = 1 / 60;
const SLOWEST = 291;
const REACTION = 0.25;
const SOURCE = 'light_oracle_birman.procession';

function fly(playerX: number, birmans = 1, rank: { isElite?: boolean; isMiniboss?: boolean } = {}) {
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
      orbitDir: 1, targetX: 400 + i * 400, targetY: 150, scoreValue: 1, dropChance: 0, isElite: false, isMiniboss: false,
      aceSpecialCooldown: 99, ...rank,
    } as never);
  }
  const step = () => {
    engine.step(DT);
    for (const b of w.enemyBullets) b.active = false;
  };
  return { engine, w, step, hurt: () => w.stageDamageTakenBySource[SOURCE] ?? 0 };
}

describe("Birman's Procession", () => {
  it('strikes six times, never two neighbours at once; an elite turns back, an ace adds rows', () => {
    const beats = (rank = {}) => {
      const { w, step } = fly(640, 1, rank);
      step();
      const h = w.processions[0];
      return h.strikes.map((_, n) => getStrikeStrips(w, h, n).map((r) => (r.h > r.w ? r.x / r.w + 1 : `row ${r.y / r.h + 1}`)));
    };
    const [a, b, c] = [[1, 4, 7, 10], [2, 5, 8], [3, 6, 9]];
    expect(beats()).toEqual([a, b, c, a, b, c]);
    expect(beats({ isElite: true })).toEqual([a, b, c, b, a, c]);
    expect(beats({ isMiniboss: true })).toEqual([a, ['row 1', 'row 4'], b, ['row 2', 'row 5'], c, ['row 3', 'row 6']]);
  });

  it.each([
    ['a regular', {}],
    ['an elite', { isElite: true }],
    ['an ace', { isMiniboss: true }],
  ])('%s: a slow plane can step aside from anywhere, without a roll', (_, rank) => {
    // One engine for all of them: building one per flight is what takes the time.
    const { engine, w, step, hurt } = fly(640, 1, rank);
    for (let x = 30; x <= 1250; x += 20) {
      resetWorldHazards(w);
      w.stageDamageTakenBySource = {};
      w.player.x = x;
      w.player.y = 60 + ((x * 7) % 600);
      w.player.invulnTimer = 0;
      w.enemies[0].fireCooldown = 0;
      w.enemies[0].bossStepIndex = 0;
      let struck = false;
      let threatened = 0;
      let last = -1;
      for (let i = 0; i < 60 * 5; i += 1) {
        step();
        const h = w.processions[0];
        if (!h && struck) break;
        if (!h) continue;
        struck = true;
        const n = h.strikes.findIndex((_, k) => getStrikeIn(h, k) > -h.strikeSec);
        if (n !== last) threatened = 0;
        last = n;
        threatened += DT;
        const p = w.player;
        const mine = getStrikeStrips(w, h, n).find((r) => p.x >= r.x - 6 && p.x <= r.x + r.w + 6 && p.y >= r.y - 6 && p.y <= r.y + r.h + 6);
        if (!mine || threatened < (n === 0 ? REACTION : 0.1)) continue;
        // To the nearer side, unless that is the wall.
        if (mine.h > mine.w) {
          const right = mine.x + mine.w > 1270 ? false : mine.x < 10 || p.x > mine.x + mine.w / 2;
          p.x += (right ? 1 : -1) * SLOWEST * DT;
        } else {
          const down = mine.y + mine.h > 710 ? false : mine.y < 10 || p.y > mine.y + mine.h / 2;
          p.y += (down ? 1 : -1) * SLOWEST * DT;
        }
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
