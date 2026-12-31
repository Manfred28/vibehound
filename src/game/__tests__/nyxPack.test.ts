import { describe, expect, it } from 'vitest';
import { createHeadlessCanvas, installHeadlessBrowserGlobals } from '../../../scripts/lib/headlessEngine';
import { compileBarrelPlan } from '../chainCompiler';
import { getCanonicalEnemyArmor, getCanonicalEnemyHp } from '../enemies/scaling';
import { WinghoundEngine } from '../engine';
import { getCutFuse, getNextFlare, isEclipseBurning, isInEclipseShade } from '../engine/nyxHazards';
import { resetWorldHazards } from '../engine/hazardRegistry';
import { getEnemyHandler } from '../enemyRegistry';
import { compileFlatDefenseProfile } from '../flight/defense';
import { createStarterBarrel } from '../ordnance/draftPool';
import { createSeededRng, generateRunMap, getActMap } from '../runMap/mapGenerator';
import { buildCombatEncounter, getRegularKinds } from '../runMap/nodeEncounters';
import { WORLD_H, WORLD_W } from '../world/constants';
import type { EnemyKind } from '../world/enemyTypes';

installHeadlessBrowserGlobals();

const DT = 1 / 60;
const SLOWEST = 291;
const REACTION = 0.25;

function openSky() {
  const actMap = getActMap(generateRunMap(7, { 3: ['boss_nyx_void'] }, 0), 3);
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
  w.player.hp = w.player.maxHp = 500;
  w.player.shield = w.player.maxShield = 0;
  return { engine, w };
}

type Sky = ReturnType<typeof openSky>;

type Rank = { isElite?: boolean; isMiniboss?: boolean; phase?: 1 | 2; aceSpecialCooldown?: number };
const ELITE: Rank = { isElite: true };
/** Its signature volley is only bullets, so it stays out of the way here. */
const ACE: Rank = { isMiniboss: true, aceSpecialCooldown: 99 };

function addCat({ w }: Sky, kind: EnemyKind, x: number, y: number, rank: Rank = {}) {
  const hp = getCanonicalEnemyHp(kind, 3);
  const e = {
    id: w.nextEnemyId++, kind, level: 3, x, y, vx: 0, vy: 0, angle: 0,
    radius: getEnemyHandler(kind).getRadius(false, false),
    hp, maxHp: hp, armor: 0, maxArmor: 0, armorBrokenTimer: 0, fireCooldown: 0, stateTimer: 2, telegraphTimer: 0,
    telegraphAngle: 0, hitFlash: 0, igniteDps: 0, igniteTimer: 0, igniteTickAccum: 0, napalmTickAccum: 0,
    scorchedTimer: 0, scorchedBonus: 0, sunderTimer: 0, sunderBonus: 0, phase: 1, spiralAngle: 0,
    orbitDir: 1, targetX: x, targetY: y, scoreValue: 1, dropChance: 0, isElite: false, isMiniboss: false,
    dashTimer: 0, burstShotsLeft: 0, ...rank,
  };
  w.enemies.push(e as never);
  return w.enemies.at(-1)!;
}

/** Steps with the bullets removed, so only the attack under test can hurt. */
function step(sky: Sky) {
  sky.engine.step(DT);
  for (const b of sky.w.enemyBullets) b.active = false;
}

const PLACES = [
  [640, 430], [60, 60], [1220, 60], [60, 660], [1220, 660], [640, 60], [640, 660], [60, 360], [1220, 360],
] as const;

/** Every place on the map, each with a cat at gun range on whichever side has room. */
function flights(run: (sky: Sky, px: number, py: number, cx: number, cy: number) => void) {
  const random = Math.random;
  const sky = openSky();
  try {
    PLACES.forEach(([px, py], i) => {
      for (const dist of [240, 330, 420]) {
        for (let seed = 1; seed <= 4; seed += 1) {
          Math.random = createSeededRng(seed * 97 + i * 13 + dist);
          const toMiddle = Math.atan2(WORLD_H / 2 - py, WORLD_W / 2 - px) + (seed - 2.5) * 0.25;
          const cx = Math.max(60, Math.min(WORLD_W - 60, px + Math.cos(toMiddle) * dist));
          const cy = Math.max(60, Math.min(WORLD_H - 60, py + Math.sin(toMiddle) * dist));
          // One engine for all of them: building one per flight is what takes the time.
          sky.w.enemies.length = 0;
          resetWorldHazards(sky.w);
          sky.w.player.invulnTimer = 0;
          sky.w.stageDamageTakenBySource = {};
          sky.w.player.x = px;
          sky.w.player.y = py;
          run(sky, px, py, cx, cy);
        }
      }
    });
  } finally {
    sky.engine.destroy();
    Math.random = random;
  }
}

const taken = ({ w }: Sky, source: string) => w.stageDamageTakenBySource[source] ?? 0;

describe("Nyx's pack", () => {
  it('flies in her act, shares no cat with Solarius, and leaves flight logs alone', () => {
    const own = getRegularKinds({ act: 3, actBossKind: 'boss_nyx_void' });
    expect(own).toEqual(['void_sphynx', 'void_eclipse', 'void_tuxedo']);
    const solarius = getRegularKinds({ act: 3, actBossKind: 'boss_solarius_light' });
    expect(own.filter((k) => solarius.includes(k))).toEqual([]);
    expect(getRegularKinds({ act: 3, actBossKind: 'boss_nyx_void', flight: {} as never })).toEqual([
      'void_sphynx', 'light_bastion_shorthair', 'light_oracle_birman',
    ]);
    expect(getCanonicalEnemyHp('void_eclipse', 3)).toBe(600);
    expect(getCanonicalEnemyArmor('void_eclipse', 3)).toBeGreaterThan(0);
  });

  describe('Eclipse', () => {
    let invertedFor = 0;
    /** Flies to the nearest shade, after a moment to react, and stays in it until it is the shade that burns. */
    function seekShade(sky: Sky, since: number) {
      const h = sky.w.moonEclipses[0];
      const p = sky.w.player;
      invertedFor = h && getNextFlare(h)?.inverted ? invertedFor + DT : 0;
      if (!h || since < REACTION) return;
      const across = (p.y - h.y) * Math.cos(h.angle) - (p.x - h.x) * Math.sin(h.angle);
      const leave = invertedFor > REACTION;
      if (leave ? Math.abs(across) > 110 : Math.abs(across) < 50) return;
      const away = leave && p.y > 40 && p.y < 680 && p.x > 40 && p.x < 1240 ? -1 : 1;
      const move = away * Math.sign(across) * SLOWEST * DT;
      p.x += Math.sin(h.angle) * move;
      p.y -= Math.cos(h.angle) * move;
    }

    it.each([
      ['a regular', {}],
      ['an elite', ELITE],
      ['the ace', ACE],
    ])('%s: the shade can always be reached in time, from anywhere, without a roll', (_, rank) => {
      let raised = 0;
      flights((sky, _px, _py, cx, cy) => {
        addCat(sky, 'void_eclipse', cx, cy, rank);
        let since = 0;
        for (let i = 0; i < 60 * 4; i += 1) {
          step(sky);
          if (sky.w.moonEclipses.length > 0) since += DT;
          else if (since > 0) break;
          seekShade(sky, since);
        }
        if (since > 0) raised += 1;
        expect(taken(sky, 'void_eclipse.flare')).toBe(0);
      });
      expect(raised).toBeGreaterThan(80);
    }, 30_000);

    it('an elite burns four times and turns back; an ace covers both sides, and in phase 2 burns the shade last', () => {
      const raise = (rank: Rank) => {
        const sky = openSky();
        sky.w.player.x = 640;
        sky.w.player.y = 430;
        addCat(sky, 'void_eclipse', 640, 130, rank);
        step(sky);
        return { sky, h: sky.w.moonEclipses[0] };
      };
      const elite = raise(ELITE);
      expect(elite.h.flares).toHaveLength(4);
      const start = elite.h.angle;
      let widest = 0;
      while (elite.sky.w.moonEclipses.length > 0) {
        step(elite.sky);
        widest = Math.max(widest, Math.abs(elite.h.angle - start));
      }
      expect(Math.abs(elite.h.angle - start)).toBeLessThan(widest * 0.8);

      expect(raise(ACE).h.twoSided).toBe(true);
      const { sky, h } = raise({ ...ACE, phase: 2 });
      expect(h.flares.map((f) => f.inverted)).toEqual([false, false, false, true]);
      // In the shade throughout: spared three times, then burned.
      const seen: number[] = [];
      while (sky.w.moonEclipses.length > 0) {
        sky.w.player.x = h.x + Math.cos(h.angle) * 300;
        sky.w.player.y = h.y + Math.sin(h.angle) * 300;
        step(sky);
        seen.push(taken(sky, 'void_eclipse.flare'));
      }
      const hitAt = seen.findIndex((d) => d > 0) * DT;
      expect(hitAt).toBeGreaterThan(h.riseSec + 2);
      expect(seen.at(-1)).toBeGreaterThan(0);
    });

    it('gives time to leave the shade before the ace burns it', () => {
      const sky = openSky();
      sky.w.player.x = 640;
      sky.w.player.y = 430;
      addCat(sky, 'void_eclipse', 640, 130, { ...ACE, phase: 2 });
      let since = 0;
      for (let i = 0; i < 60 * 5; i += 1) {
        step(sky);
        if (sky.w.moonEclipses.length > 0) since += DT;
        else if (since > 0) break;
        seekShade(sky, since);
      }
      expect(since).toBeGreaterThan(3);
      expect(taken(sky, 'void_eclipse.flare')).toBe(0);
    });

    it('burns once whoever stays put outside the shade', () => {
      const sky = openSky();
      sky.w.player.x = 640;
      sky.w.player.y = 430;
      addCat(sky, 'void_eclipse', 640, 130);
      for (let i = 0; i < 60 * 4; i += 1) step(sky);
      expect(taken(sky, 'void_eclipse.flare')).toBe(15);
    });

    it('hushes the other cats while it burns, one moon at a time, and sets when its cat falls', () => {
      const sky = openSky();
      sky.w.player.x = 640;
      sky.w.player.y = 430;
      addCat(sky, 'void_eclipse', 500, 130);
      addCat(sky, 'void_eclipse', 780, 130);
      const tuxedo = addCat(sky, 'void_tuxedo', 900, 430);
      tuxedo.fireCooldown = 0.9;
      let burned = false;
      for (let i = 0; i < 60 * 2.6; i += 1) {
        step(sky);
        expect(sky.w.moonEclipses.length).toBeLessThanOrEqual(1);
        if (isEclipseBurning(sky.w)) {
          burned = true;
          expect(tuxedo.dashState).toBe('approach');
        }
      }
      expect(burned).toBe(true);

      const alone = openSky();
      alone.w.player.x = 640;
      alone.w.player.y = 430;
      const last = addCat(alone, 'void_eclipse', 640, 130);
      step(alone);
      step(alone);
      expect(alone.w.moonEclipses).toHaveLength(1);
      last.hp = 0;
      last.pendingRemoval = true;
      step(alone);
      expect(alone.w.moonEclipses).toHaveLength(0);
    });

    it('starts at the cat and runs one way only', () => {
      const h = { x: 100, y: 100, halfWidth: 85, twoSided: false };
      expect(isInEclipseShade(h, 0, 400, 180)).toBe(true);
      expect(isInEclipseShade(h, 0, 400, 190)).toBe(false);
      expect(isInEclipseShade(h, 0, 40, 100)).toBe(false);
    });
  });

  describe('Delayed Cut', () => {
    it('never touches a player who holds still, from anywhere', () => {
      let cuts = 0;
      flights((sky, px, py, cx, cy) => {
        addCat(sky, 'void_tuxedo', cx, cy);
        let drawn = false;
        for (let i = 0; i < 60 * 3; i += 1) {
          step(sky);
          sky.w.player.x = px;
          sky.w.player.y = py;
          if (sky.w.fencingCuts.length > 0) drawn = true;
          else if (drawn) break;
        }
        if (drawn) cuts += 1;
        expect(taken(sky, 'void_tuxedo.cut')).toBe(0);
        expect(taken(sky, 'contact:void_tuxedo')).toBe(0);
      });
      expect(cuts).toBeGreaterThan(80);
    }, 30_000);

    it('opens on whoever sits on it, and lets go of whoever steps off', () => {
      for (const stepsOff of [false, true]) {
        const sky = openSky();
        const { w } = sky;
        w.player.x = 640;
        w.player.y = 430;
        addCat(sky, 'void_tuxedo', 640, 180);
        for (let i = 0; i < 60 * 3 && !(w.fencingCuts[0]?.dashLeft === 0); i += 1) step(sky);
        const cut = w.fencingCuts[0];
        w.player.x = (cut.x1 + cut.x2) / 2;
        w.player.y = (cut.y1 + cut.y2) / 2;
        w.enemies[0].x = 100;
        const across = Math.atan2(cut.y2 - cut.y1, cut.x2 - cut.x1) + Math.PI / 2;
        for (let t = 0; t < 1; t += DT) {
          if (stepsOff && t >= REACTION) {
            w.player.x += Math.cos(across) * SLOWEST * DT;
            w.player.y += Math.sin(across) * SLOWEST * DT;
          }
          step(sky);
        }
        expect(taken(sky, 'void_tuxedo.cut')).toBe(stepsOff ? 0 : 15);
        expect(w.fencingCuts).toHaveLength(0);
      }
    });

    it('an elite crosses his first cut with a second, and both open together', () => {
      const sky = openSky();
      const { w } = sky;
      w.player.x = 640;
      w.player.y = 400;
      addCat(sky, 'void_tuxedo', 640, 180, ELITE);
      for (let i = 0; i < 60 * 5 && !(w.fencingCuts.length === 2 && !w.fencingCuts[1].held); i += 1) step(sky);
      const [a, b] = w.fencingCuts;
      const turn = Math.atan2(b.y2 - b.y1, b.x2 - b.x1) - Math.atan2(a.y2 - a.y1, a.x2 - a.x1);
      expect(Math.abs(Math.cos(turn))).toBeLessThan(0.1);
      expect(getCutFuse(a)).toBeCloseTo(getCutFuse(b));
      expect(getCutFuse(a)).toBeGreaterThan(0.5);
    });

    it("the ace's cuts open in the order he drew them, around a safe middle", () => {
      for (const phase of [1, 2] as const) {
        const sky = openSky();
        const { w } = sky;
        w.player.x = 640;
        w.player.y = 360;
        addCat(sky, 'void_tuxedo', 640, 140, { ...ACE, phase });
        const cuts = phase === 1 ? 3 : 4;
        for (let i = 0; i < 60 * 6 && !(w.fencingCuts.length === cuts && !w.fencingCuts[0].held); i += 1) step(sky);
        const fuses = w.fencingCuts.map(getCutFuse);
        expect(fuses).toHaveLength(cuts);
        for (let i = 1; i < cuts; i += 1) expect(fuses[i] - fuses[i - 1]).toBeCloseTo(0.35);
        // Phase 2 splits the middle, so the player has to step off the last cut, but never out of the triangle.
        const last = w.fencingCuts[cuts - 1];
        const across = Math.atan2(last.y2 - last.y1, last.x2 - last.x1) + Math.PI / 2;
        for (let t = 0; t < 2.2; t += DT) {
          if (phase === 2 && t > REACTION && t < REACTION + 0.2) {
            w.player.x += Math.cos(across) * SLOWEST * DT;
            w.player.y += Math.sin(across) * SLOWEST * DT;
          }
          step(sky);
        }
        expect(w.fencingCuts).toHaveLength(0);
        expect(taken(sky, 'void_tuxedo.cut')).toBe(0);
      }
    });

    it('closes when he falls', () => {
      const sky = openSky();
      sky.w.player.x = 640;
      sky.w.player.y = 430;
      const cat = addCat(sky, 'void_tuxedo', 640, 180);
      for (let i = 0; i < 60 * 2 && sky.w.fencingCuts.length === 0; i += 1) step(sky);
      expect(sky.w.fencingCuts).toHaveLength(1);
      cat.hp = 0;
      cat.pendingRemoval = true;
      step(sky);
      expect(sky.w.fencingCuts).toHaveLength(0);
    });
  });
});
