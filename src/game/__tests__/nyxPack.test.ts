import { describe, expect, it } from 'vitest';
import { createHeadlessCanvas, installHeadlessBrowserGlobals } from '../../../scripts/lib/headlessEngine';
import { compileBarrelPlan } from '../chainCompiler';
import { getCanonicalEnemyArmor, getCanonicalEnemyHp } from '../enemies/scaling';
import { WinghoundEngine } from '../engine';
import { isEclipseBurning, isInEclipseShade } from '../engine/nyxHazards';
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

function addCat({ w }: Sky, kind: EnemyKind, x: number, y: number) {
  const hp = getCanonicalEnemyHp(kind, 3);
  const e = {
    id: w.nextEnemyId++, kind, level: 3, x, y, vx: 0, vy: 0, angle: 0,
    radius: getEnemyHandler(kind).getRadius(false, false),
    hp, maxHp: hp, armor: 0, maxArmor: 0, armorBrokenTimer: 0, fireCooldown: 0, stateTimer: 2, telegraphTimer: 0,
    telegraphAngle: 0, hitFlash: 0, igniteDps: 0, igniteTimer: 0, igniteTickAccum: 0, napalmTickAccum: 0,
    scorchedTimer: 0, scorchedBonus: 0, sunderTimer: 0, sunderBonus: 0, phase: 1 as const, spiralAngle: 0,
    orbitDir: 1, targetX: x, targetY: y, scoreValue: 1, dropChance: 0, isElite: false, isMiniboss: false,
    dashTimer: 0, burstShotsLeft: 0,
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
    /** Flies to the nearest shade, after a moment to react, and stays in it. */
    function seekShade(sky: Sky, since: number) {
      const h = sky.w.moonEclipses[0];
      const p = sky.w.player;
      if (!h || since < REACTION) return;
      const across = (p.y - h.y) * Math.cos(h.angle) - (p.x - h.x) * Math.sin(h.angle);
      if (Math.abs(across) < 50) return;
      const move = Math.sign(across) * SLOWEST * DT;
      p.x += Math.sin(h.angle) * move;
      p.y -= Math.cos(h.angle) * move;
    }

    it('can always be reached in time, from anywhere, without a roll', () => {
      let raised = 0;
      flights((sky, _px, _py, cx, cy) => {
        addCat(sky, 'void_eclipse', cx, cy);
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
      const h = { x: 100, y: 100, halfWidth: 85 };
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
