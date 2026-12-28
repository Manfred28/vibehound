import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createHeadlessCanvas, installHeadlessBrowserGlobals } from '../../../scripts/lib/headlessEngine';
import { compileBarrelPlan } from '../chainCompiler';
import { WinghoundEngine } from '../engine';
import type { EnemyUnit } from '../engineState';
import { damagePlayer } from '../engine/playerDamage';
import { compileFlatDefenseProfile } from '../flight/defense';
import {
  createStarterBarrel,
  DRAFT_CHOICES,
  getMissingElement,
  rollModuleDraftChoices,
} from '../ordnance/draftPool';
import { getRelicPool } from '../meta/chartPages';
import { createDefaultMetaSave, landRun } from '../meta/metaProgression';
import { createModuleItem } from '../ordnance/moduleCatalog';
import { getVaultKeyPercent } from '../relics/bossRelics';
import { getBossRelic, NORMAL_RELIC_IDS, RELIC_CATALOG } from '../relics/relicCatalog';
import { rollEliteRelics, rollRelicOffer } from '../relics/relicOffers';
import { ACT_BOSS_POOLS, createSeededRng, generateRunMap, getActMap } from '../runMap/mapGenerator';
import { buildCombatEncounter } from '../runMap/nodeEncounters';
import { AIRSPACE_FRONT_SPECS } from '../runMap/routeFeatures';
import type { ModuleArchetypeId, RelicId, RunState } from '../types';

installHeadlessBrowserGlobals();

const FRAME = 1 / 60;
const barrel = createStarterBarrel('terrier');

beforeEach(() => {
  let seed = 7;
  vi.spyOn(Math, 'random').mockImplementation(() => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  });
});

function start(relicIds: RelicId[], opts: { type?: 'boss' | 'skirmish'; scrip?: number } = {}) {
  const actMap = getActMap(generateRunMap(3, { 1: ['boss_zeppelin'] }, 0), 1);
  const node = actMap.nodes.find((n) => n.type === (opts.type ?? 'skirmish'))!;
  const engine = new WinghoundEngine(createHeadlessCanvas(), {
    onHudUpdate: () => {},
    onVictoryReady: () => {},
    onGameOver: () => {},
  });
  const defense = compileFlatDefenseProfile('terrier', [], [], []);
  engine.startEncounter({
    encounter: buildCombatEncounter(actMap, node, 0),
    planeId: 'terrier',
    currentHull: defense.maxHull,
    castPlan: compileBarrelPlan(barrel, relicIds, 1),
    defenseProfile: defense,
    relicIds,
    scrip: opts.scrip,
  });
  // Only the relics may do anything in these tests.
  engine.setAutoFireEnabled(false);
  const w = engine.world;
  const step = (seconds: number) => {
    for (let t = 0; t < seconds; t += FRAME) {
      w.player.invulnTimer = 1;
      w.player.fireTimer = 99;
      engine.step(FRAME);
    }
  };
  step(4);
  const foe = w.enemies[0];
  return { engine, w, step, foe };
}

/** Parks an enemy next to the plane, in its line of fire. */
function park(w: ReturnType<typeof start>['w'], foe: EnemyUnit, distance: number): void {
  foe.x = w.player.x + Math.cos(w.player.aimAngle) * distance;
  foe.y = w.player.y + Math.sin(w.player.aimAngle) * distance;
  foe.hp = foe.maxHp = 5000;
  foe.armor = 0;
}

describe('Boss relics: where they come from', () => {
  it('gives each of the nine bosses one relic, priced like any other', () => {
    const relics = Object.values(ACT_BOSS_POOLS).flat().map((b) => getBossRelic(b.kind));
    expect(new Set(relics.map((r) => r.id)).size).toBe(9);
    for (const id of NORMAL_RELIC_IDS) expect(RELIC_CATALOG[id].price, id).toBeGreaterThan(0);
  });

  it('joins the pool once its boss has been beaten, and stays out of a new save', () => {
    const fresh = createDefaultMetaSave();
    expect(getRelicPool(fresh).some((id) => RELIC_CATALOG[id].boss)).toBe(false);
    const pool = getRelicPool({ ...fresh, bossKills: { boss_zeppelin: 2, boss_nyx_void: 1 } });
    expect(pool.filter((id) => RELIC_CATALOG[id].boss)).toEqual(['yarn_ball_cannon', 'phase_echo']);
  });

  it('is announced the first time its boss falls, on a lost run too', () => {
    const run = {
      map: generateRunMap(1),
      planeId: 'terrier',
      act: 2,
      ascension: 0,
      nodesCleared: 5,
      score: 0,
      barrel,
      relicIds: [],
      bossesBeaten: ['boss_zeppelin'],
    } as unknown as RunState;
    const first = landRun(createDefaultMetaSave(), run, { outcome: 'lost' });
    expect(first.newlyUnlocked.join()).toContain('Yarn-Ball Cannon');
    expect(getRelicPool(first.nextMeta)).toContain('yarn_ball_cannon');
    expect(landRun(first.nextMeta, run, { outcome: 'lost' }).newlyUnlocked).toEqual([]);
  });

  it('offers Noon Prism only to a run with two elements, or a pool that holds them', () => {
    const offer = { ownedRelicIds: [], barrel, pool: ['noon_prism' as const] };
    const owning = (...ids: ModuleArchetypeId[]) => ({ ...barrel, reserve: ids.map((id) => createModuleItem(id)) });
    expect(rollEliteRelics(offer)).toEqual([]);
    expect(rollEliteRelics({ ...offer, barrel: owning('vitriol_ampoule') })).toEqual([]);
    // Crucible Heart brings the fire.
    const burning = { ...offer, ownedRelicIds: ['crucible_heart' as const], barrel: owning('vitriol_ampoule') };
    expect(rollEliteRelics(burning)).toHaveLength(1);
    expect(rollRelicOffer({ ...offer, modulePool: ['vitriol_ampoule'] })).toBeNull();
    const nearly = { ...offer, barrel: owning('vitriol_ampoule'), modulePool: ['arc_spark' as const] };
    expect(rollRelicOffer(nearly)?.id).toBe('noon_prism');
    expect(rollEliteRelics(nearly)).toEqual([]);
  });
});

describe('Boss relics in the air', () => {
  it('Yarn-Ball Cannon hits each foe in its way once, then rests', () => {
    const { engine, w, step, foe } = start(['yarn_ball_cannon']);
    park(w, foe, 90);
    engine.triggerDash();
    step(0.4);
    const once = foe.maxHp - foe.hp;
    expect(once).toBeGreaterThan(0);
    w.player.dashCharges = 1;
    engine.triggerDash();
    step(0.1);
    expect(w.bossRelics.balls.length).toBeLessThanOrEqual(1);
    expect(foe.maxHp - foe.hp).toBe(once);
  });

  it('Ante Up pays for a clean wave and loses everything to one hit', () => {
    const { w, step, engine } = start(['ante_up']);
    w.wave += 1;
    step(0.1);
    expect(w.bossRelics.ante).toBe(1);
    w.player.invulnTimer = 0;
    // The fight's own damage path, without waiting for a bullet to land.
    damagePlayer((engine as unknown as { rt: Parameters<typeof damagePlayer>[0] }).rt, 5);
    step(0.1);
    expect(w.bossRelics.ante).toBe(0);
    w.wave += 1;
    step(0.1);
    expect(w.bossRelics.ante).toBe(0);
    w.wave += 1;
    step(0.1);
    expect(w.bossRelics.ante).toBe(1);
  });

  it('Silk Spinneret webs what the plane rolls past, not what is far away', () => {
    const { engine, w, step, foe } = start(['silk_spinneret']);
    park(w, foe, 100);
    engine.triggerDash();
    step(0.1);
    expect(foe.webbedTimer).toBeGreaterThan(2);
    for (const e of w.enemies) {
      if (Math.hypot(e.x - w.player.x, e.y - w.player.y) > 400) expect(e.webbedTimer ?? 0).toBe(0);
    }
  });

  it('Crucible Heart leaves fire where a foe fell and turns fire payoffs on', () => {
    const { engine, w, foe } = start(['crucible_heart']);
    const burning = () => w.fireZones.filter((z) => z.active).length;
    const before = burning();
    (engine as unknown as { rt: { onEnemyDeath: (e: EnemyUnit) => void } }).rt.onEnemyDeath(foe);
    expect(burning()).toBe(before + 1);
    expect(getMissingElement('thermal_overpressure', barrel, [])).toBe('fire');
    expect(getMissingElement('thermal_overpressure', barrel, ['crucible_heart'])).toBeNull();
  });

  it('Cracked Bell hurts everybody every ten seconds', () => {
    const { w, step } = start(['cracked_bell']);
    w.bossRelics.bellLeft = 0.01;
    for (const e of w.enemies) e.hp = e.maxHp = 5000;
    const foes = [...w.enemies];
    step(0.05);
    expect(foes.every((e) => e.hp < e.maxHp || e.armor > 0)).toBe(true);
    expect(w.bossRelics.bellLeft).toBeGreaterThan(9);
  });

  it('Vault Key counts unspent Scrip, up to 20%', () => {
    expect([0, 7, 8, 80, 160, 900].map(getVaultKeyPercent)).toEqual([0, 0, 1, 10, 20, 20]);
    expect(start(['vault_key'], { scrip: 60 }).w.bossRelics.scrip).toBe(60);
  });

  it('Phase Echo fires the last volley from where the roll began', () => {
    const { engine, w, step } = start(['phase_echo']);
    w.bossRelics.lastVolley = w.castPlan!.blocks[0].rootNodes;
    const shots = () => w.playerBullets.filter((b) => b.active && b.isMythicGhost).length;
    engine.triggerDash();
    step(0.02);
    expect(w.delayedMythicCasts).toHaveLength(2);
    step(0.4);
    expect(shots()).toBeGreaterThan(0);
    step(0.3);
    expect(w.delayedMythicCasts).toHaveLength(0);
  });

  it('Angler Lantern draws regular foes for two seconds, then bursts', () => {
    const { engine, w, step, foe } = start(['angler_lantern']);
    const plane = { x: w.player.x, y: w.player.y };
    engine.triggerDash();
    step(0.1);
    expect(w.bossRelics.lantern).toMatchObject({ x: plane.x });
    // The plane itself stays where the player flew it.
    expect(Math.hypot(w.player.x - plane.x, w.player.y - plane.y)).toBeGreaterThan(20);
    const lantern = w.bossRelics.lantern!;
    step(1.85);
    foe.x = lantern.x;
    foe.y = lantern.y;
    foe.hp = foe.maxHp = 5000;
    foe.armor = 0;
    step(0.15);
    expect(w.bossRelics.lantern).toBeNull();
    expect(foe.hp).toBeLessThan(5000);
  });

  it('Noon Prism needs two elements on the same foe', () => {
    const { w, step, foe } = start(['noon_prism']);
    park(w, foe, 300);
    foe.chargeStacks = 1;
    foe.chargeTimer = 4;
    step(0.05);
    expect(foe.hp).toBe(5000);
    foe.rimeStacks = 1;
    foe.rimeTimer = 4;
    step(0.02);
    expect(foe.hp).toBeLessThan(5000);
    expect(foe.prismRest).toBeGreaterThan(2);
  });
});

describe('Module crates', () => {
  it('hold three modules, and one arrives as a + in a Storm Front', () => {
    expect(DRAFT_CHOICES).toBe(3);
    expect(rollModuleDraftChoices({ barrel, relicIds: [], isFirstDraft: true })).toHaveLength(3);
    const storm = rollModuleDraftChoices({
      barrel,
      relicIds: [],
      guaranteeUpgraded: AIRSPACE_FRONT_SPECS.storm_front.upgradesDraftCard,
    });
    expect(storm).toHaveLength(3);
    expect(storm.filter((m) => m.upgraded)).toHaveLength(1);
  });

  it('keeps the promise of the first skirmish', () => {
    const rng = createSeededRng(9);
    for (let i = 0; i < 60; i += 1) {
      const crate = rollModuleDraftChoices({
        barrel,
        relicIds: [],
        isFirstDraft: true,
        skirmishIntel: 'elemental_wing',
        rng,
      });
      expect(crate.some((m) => m.tags.some((t) => /^(fire|frost|acid|lightning)_/.test(t)))).toBe(true);
    }
  });
});

describe('Relics that wait for an element', () => {
  it('are offered only where there is something else to take', () => {
    const pool: RelicId[] = ['acid_reservoir'];
    const modulePool = ['vitriol_ampoule' as const];
    const offer = { ownedRelicIds: [], barrel, pool };
    expect(rollRelicOffer({ ...offer, modulePool })?.id).toBe('acid_reservoir');
    expect(rollRelicOffer({ ...offer, modulePool: ['rivet_bolt'] })).toBeNull();
    // An ace leaves one relic, so it has to work.
    expect(rollEliteRelics({ ...offer, modulePool })).toEqual([]);
    const withAcid = { ...barrel, reserve: [createModuleItem('vitriol_ampoule')] };
    expect(rollEliteRelics({ ...offer, barrel: withAcid, modulePool })).toHaveLength(1);
  });
});
