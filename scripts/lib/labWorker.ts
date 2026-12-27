/** Child process for `buildLab.ts`: flies one barrel against a boss and a squad on the real engine. */
import { compileBarrelPlan } from '../../src/game/chainCompiler';
import { WinghoundEngine } from '../../src/game/engine';
import { compileFlatDefenseProfile } from '../../src/game/flight/defense';
import { MODULE_BLUEPRINTS } from '../../src/game/ordnance/moduleCatalog';
import { createSeededRng, generateRunMap, getActMap } from '../../src/game/runMap/mapGenerator';
import { buildCombatEncounter } from '../../src/game/runMap/nodeEncounters';
import type { AscensionLevel, ModuleArchetypeId, ModuleBlueprint, RelicId, RetrofitId } from '../../src/game/types';
import { flyUntilOver } from './flyFight';
import { createHeadlessCanvas, installHeadlessBrowserGlobals } from './headlessEngine';
import { type LabBuild, toBarrel } from './labBuilds';

/** Numbers to try out on module blueprints without editing the catalog. */
export type BlueprintPatch = Partial<Record<ModuleArchetypeId, Partial<ModuleBlueprint>>>;

export interface LabJob {
  build: LabBuild;
  act: 1 | 2 | 3;
  ascension: AscensionLevel;
  bossSeeds: number[];
  squadSeeds: number[];
  patch?: BlueprintPatch;
  retrofits?: RetrofitId[];
  relics?: RelicId[];
  reserve?: LabBuild;
  retrofitSlots?: Record<string, number>;
  /** Hull of squad cats against today's. */
  squadHull?: number;
  /** Seconds of arrival ward for squad cats. */
  squadWard?: number;
}

export interface LabResult {
  /** Damage per second on the act's boss, held in its first phase. */
  bossDps: number;
  /** Median seconds from a cat entering the sky to its death. */
  catLife: number;
  /** Share of cats dead within `POP_SEC` of entering. */
  popped: number;
  clearSec: number;
  /** Mean hull damage taken across squad flights (plane is refilled each frame, so this counts hits). */
  hullLost: number;
}

/** A cat that dies this soon after entering never got to do anything. */
export const POP_SEC = 1.5;
const BOSS_ENTRANCE_FRAMES = 60 * 4;
const BOSS_FRAMES = 60 * 22;
const SQUAD_FRAMES = 60 * 60;

const mean = (xs: number[]) => (xs.length > 0 ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);

function fly(job: LabJob, nodeType: 'boss' | 'skirmish', seed: number) {
  Math.random = createSeededRng(seed * 31 + 7);
  const actMap = getActMap(generateRunMap(seed), job.act);
  const found = actMap.nodes.find((n) => n.type === nodeType)!;
  // Intel and weather change the squad, and builds should differ by their barrel alone.
  const node = { ...found, skirmishIntel: undefined, airspaceFront: undefined, skyEventModifier: undefined };
  const retrofits = job.retrofits ?? [];
  const relicIds = job.relics ?? [];
  const defense = compileFlatDefenseProfile('terrier', relicIds, [], retrofits, 0);

  let ended = false;
  const end = () => {
    ended = true;
  };
  const engine = new WinghoundEngine(createHeadlessCanvas(), { onHudUpdate: () => {}, onVictoryReady: end, onGameOver: end });
  engine.setAutoAimEnabled(true);
  engine.setAutoFireEnabled(true);
  engine.startEncounter({
    encounter: buildCombatEncounter(actMap, node, job.ascension),
    planeId: 'terrier',
    currentHull: defense.maxHull,
    castPlan: compileBarrelPlan(
      toBarrel(job.build, {
        retrofits,
        reserve: job.reserve,
        retrofitSlots: job.retrofitSlots,
      }),
      relicIds,
      defense.spreadReductionMult
    ),
    defenseProfile: defense,
    relicIds,
  });

  const w = engine.world;
  const entered = new Map<number, number>();
  const lives: number[] = [];
  let frame = 0;
  let entranceDamage = 0;
  let clearFrame = 0;
  flyUntilOver(engine, () => {
    // The plane never falls: this measures the barrel, not the pilot.
    w.player.hp = w.player.maxHp;
    if (nodeType === 'boss') {
      for (const e of w.enemies) e.hp = Math.max(e.hp, e.maxHp * 0.9);
      if (frame === BOSS_ENTRANCE_FRAMES) entranceDamage = w.stageDamageDealt;
    } else {
      const alive = new Set(w.enemies.map((e) => e.id));
      for (const e of w.enemies) {
        if (entered.has(e.id)) continue;
        entered.set(e.id, frame);
        e.maxHp *= job.squadHull ?? 1;
        e.hp *= job.squadHull ?? 1;
        if (job.squadWard && job.squadWard > 0) {
          const ward = Math.max(e.spawnWardTimer ?? 0, job.squadWard);
          e.spawnWardTimer = ward;
          e.spawnWardMax = Math.max(e.spawnWardMax ?? 0, ward);
        }
      }
      for (const [id, since] of entered) {
        if (since < 0 || alive.has(id)) continue;
        lives.push((frame - since) / 60);
        entered.set(id, -1);
        clearFrame = frame;
      }
    }
    frame += 1;
    return ended || frame > (nodeType === 'boss' ? BOSS_FRAMES : SQUAD_FRAMES);
  });
  // Cats the barrel could not kill in time lived at least this long.
  for (const since of entered.values()) {
    if (since < 0) continue;
    lives.push((frame - since) / 60);
    clearFrame = frame;
  }
  const dps = (w.stageDamageDealt - entranceDamage) / ((frame - BOSS_ENTRANCE_FRAMES) / 60);
  const hullLost = w.stageDamageTakenHull;
  engine.destroy();
  return { dps, lives, clearSec: clearFrame / 60, hullLost };
}

function flyBuild(job: LabJob): LabResult {
  const originals = new Map<ModuleArchetypeId, ModuleBlueprint>();
  for (const [id, changes] of Object.entries(job.patch ?? {}) as [ModuleArchetypeId, Partial<ModuleBlueprint>][]) {
    originals.set(id, MODULE_BLUEPRINTS[id]);
    MODULE_BLUEPRINTS[id] = { ...MODULE_BLUEPRINTS[id], ...changes };
  }
  try {
    const bosses = job.bossSeeds.map((seed) => fly(job, 'boss', seed));
    const squads = job.squadSeeds.map((seed) => fly(job, 'skirmish', seed));
    const lives = squads.flatMap((s) => s.lives).sort((a, b) => a - b);
    return {
      bossDps: mean(bosses.map((b) => b.dps)),
      catLife: lives.length > 0 ? lives[Math.floor(lives.length / 2)] : 0,
      popped: lives.length > 0 ? lives.filter((s) => s < POP_SEC).length / lives.length : 0,
      clearSec: mean(squads.map((s) => s.clearSec)),
      hullLost: mean(squads.map((s) => s.hullLost)),
    };
  } finally {
    for (const [id, blueprint] of originals) MODULE_BLUEPRINTS[id] = blueprint;
  }
}

if (process.send) {
  installHeadlessBrowserGlobals();
  process.on('message', (job: LabJob) => {
    process.send!(flyBuild(job));
  });
}
