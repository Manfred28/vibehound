import { afterEach, describe, expect, it } from 'vitest';
import {
  createHeadlessCanvas,
  installHeadlessBrowserGlobals,
} from '../../../scripts/lib/headlessEngine';
import { compileBarrelPlan } from '../chainCompiler';
import { WinghoundEngine } from '../engine';
import { dealEnemyDamage } from '../ordnance/enemyDamage';
import { compileFlatDefenseProfile } from '../flight/defense';
import { createStarterBarrel } from '../ordnance/draftPool';
import { createSeededRng, generateRunMap, getActMap } from '../runMap/mapGenerator';
import { buildCombatEncounter } from '../runMap/nodeEncounters';
import { cardRingAngles, ROOK_RING_GAP_RAD } from '../enemies/rookDuelBoss';

const DT = 1 / 60;
const originalRandom = Math.random;

function startRookFight() {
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
    encounter: buildCombatEncounter(actMap, actMap.nodes.find((n) => n.type === 'boss')!, 0),
    planeId: 'terrier',
    currentHull: defense.maxHull,
    castPlan: compileBarrelPlan(createStarterBarrel('terrier'), [], defense.spreadReductionMult),
    defenseProfile: defense,
    relicIds: [],
  });
  return engine;
}

describe('Rook card table (ADR-010)', () => {
  afterEach(() => {
    Math.random = originalRandom;
  });

  it('leaves exactly one wide gap in every card ring, centred where asked', () => {
    const angles = cardRingAngles(1);
    const gaps = angles.slice(1).map((a, i) => a - angles[i]);
    expect(angles[0] - 1).toBeCloseTo(ROOK_RING_GAP_RAD / 2, 5);
    expect(1 + Math.PI * 2 - angles[angles.length - 1]).toBeCloseTo(ROOK_RING_GAP_RAD / 2, 5);
    expect(Math.max(...gaps)).toBeLessThan(ROOK_RING_GAP_RAD / 3);
  });

  it.each([
    [1, 1],
    [2, 0.5],
    [3, 0.2],
  ] as const)('parks in the arena, takes damage and deals without ramming in phase %i', (phase, hpFrac) => {
    const engine = startRookFight();
    const w = engine.world;
    let dealt = 0;
    let tableFrames = 0;
    let hpLost = 0;
    for (let i = 0; i < 60 * 45; i += 1) {
      w.player.hp = w.player.maxHp;
      const rook = w.enemies.find((e) => e.kind === 'boss_rook');
      if (rook) rook.hp = rook.maxHp * hpFrac;
      engine.step(DT);
      if (rook?.rook?.mode !== 'table') continue;
      tableFrames += 1;
      expect(rook.phase).toBe(phase);
      expect(rook.rook.intangible).toBe(true);
      const b = w.arenaBounds;
      expect(rook.x).toBeGreaterThan(b.minX + 100);
      expect(rook.x).toBeLessThan(b.maxX - 100);
      expect(rook.y).toBeGreaterThan(b.minY + 100);
      expect(rook.y).toBeLessThan(b.maxY - 100);
      dealt = Math.max(dealt, w.activeEnemyBulletCount);
      const before = rook.hp;
      dealEnemyDamage(w, rook, 5, 'rivet_bolt', 0, 'direct', false, 1);
      hpLost += before - rook.hp;
    }
    engine.destroy();
    expect(tableFrames).toBeGreaterThan(60 * 5);
    expect(dealt).toBeGreaterThan(40);
    expect(hpLost).toBeGreaterThan(0);
  });
});
