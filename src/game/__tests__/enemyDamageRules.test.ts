import { afterEach, describe, expect, it } from 'vitest';
import {
  createHeadlessCanvas,
  installHeadlessBrowserGlobals,
} from '../../../scripts/lib/headlessEngine';
import { compileBarrelPlan } from '../chainCompiler';
import { WinghoundEngine } from '../engine';
import { compileFlatDefenseProfile } from '../flight/defense';
import { createStarterBarrel } from '../ordnance/draftPool';
import { createSeededRng, generateRunMap, getActMap } from '../runMap/mapGenerator';
import { buildCombatEncounter } from '../runMap/nodeEncounters';
import type { AscensionLevel } from '../types';

const DT = 1 / 60;
const originalRandom = Math.random;

function startRookFight(ascension: AscensionLevel) {
  installHeadlessBrowserGlobals();
  Math.random = createSeededRng(77);
  const seed = Array.from({ length: 200 }, (_, i) => i + 1).find(
    (s) => getActMap(generateRunMap(s), 1).bossKind === 'boss_rook'
  );
  if (seed === undefined) throw new Error('No seed rolls Rook');
  const actMap = getActMap(generateRunMap(seed), 1);
  const engine = new WinghoundEngine(createHeadlessCanvas(), {
    onHudUpdate: () => {},
    onVictoryReady: () => {},
    onGameOver: () => {},
  });
  const defense = compileFlatDefenseProfile('terrier', [], [], [], 0);
  engine.setAutoFireEnabled(false);
  engine.startEncounter({
    encounter: buildCombatEncounter(actMap, actMap.nodes.find((n) => n.type === 'boss')!, ascension),
    planeId: 'terrier',
    currentHull: defense.maxHull,
    castPlan: compileBarrelPlan(createStarterBarrel('terrier'), [], defense.spreadReductionMult),
    defenseProfile: defense,
    relicIds: [],
  });
  return engine;
}

/** Hull lost to one 10-damage bullet sitting on the player. */
function hullLostToBullet(ascension: AscensionLevel): number {
  const engine = startRookFight(ascension);
  const w = engine.world;
  w.player.invulnTimer = 0;
  w.enemies.length = 0;
  Object.assign(w.enemyBullets[0], {
    active: true,
    x: w.player.x,
    y: w.player.y,
    vx: 0,
    vy: 0,
    baseVx: 0,
    baseVy: 0,
    radius: 8,
    lifetime: 5,
    damage: 10,
    accuracy: 100,
    waveAmp: 0,
  });
  w.activeEnemyBulletCount += 1;
  for (let i = 0; i < 10; i += 1) engine.step(DT);
  const lost = w.stageDamageTakenHull;
  engine.destroy();
  return lost;
}

describe('Enemy damage rules', () => {
  afterEach(() => {
    Math.random = originalRandom;
  });

  it('adds the advertised +2 / +4 flat damage at Ascension 3 and 5', () => {
    expect(([0, 1, 2, 3, 4, 5] as const).map(hullLostToBullet)).toEqual([10, 10, 10, 12, 12, 14]);
  });

  it('lets Rook hurt on contact only when he is tangible', () => {
    const engine = startRookFight(0);
    const w = engine.world;
    const contacts = { intangible: 0, tangible: 0 };
    for (let i = 0; i < 60 * 40; i += 1) {
      const rook = w.enemies.find((e) => e.kind === 'boss_rook');
      w.player.hp = w.player.maxHp;
      if (rook) {
        w.player.invulnTimer = 0;
        w.player.x = rook.x;
        w.player.y = rook.y;
      }
      const before = w.metrics.contactHits;
      engine.step(DT);
      if (w.metrics.contactHits > before) contacts[rook?.rook?.intangible ? 'intangible' : 'tangible'] += 1;
    }
    engine.destroy();
    expect(contacts.intangible).toBe(0);
    expect(contacts.tangible).toBeGreaterThan(0);
  });
});
