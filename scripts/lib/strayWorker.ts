/** Child process for `strayLab.ts`: flies one act's skirmishes with one stray, or none. */
import { compileBarrelPlan } from '../../src/game/chainCompiler';
import { WinghoundEngine } from '../../src/game/engine';
import type { EnemyKind } from '../../src/game/engineState';
import { compileFlatDefenseProfile } from '../../src/game/flight/defense';
import { createSeededRng, generateRunMap, getActMap } from '../../src/game/runMap/mapGenerator';
import { buildCombatEncounter } from '../../src/game/runMap/nodeEncounters';
import type { BossKindId } from '../../src/game/types';
import { flyUntilOver } from './flyFight';
import { createHeadlessCanvas, installHeadlessBrowserGlobals } from './headlessEngine';
import { THEMED_BUILDS, toBarrel } from './labBuilds';

export interface StrayJob {
  act: 1 | 2 | 3;
  boss: BossKindId;
  stray?: EnemyKind;
  seeds: number[];
}

export interface StrayFlight {
  hullLost: number;
  seconds: number;
}

/** Act 3 flies the Act 2 builds: its own clear squads too fast to tell strays apart. */
const TIERS = { 1: 'early', 2: 'mid', 3: 'mid' } as const;
const MAX_FRAMES = 60 * 90;

installHeadlessBrowserGlobals();

function fly({ act, boss, stray }: StrayJob, seed: number): StrayFlight {
  Math.random = createSeededRng(seed * 31 + 7);
  const actMap = getActMap(generateRunMap(seed, { [act]: [boss] }), act);
  const found = actMap.nodes.find((n) => n.type === 'skirmish')!;
  // Intel and weather change the squad, and flights should differ by their stray alone.
  const node = {
    ...found,
    skirmishIntel: undefined,
    airspaceFront: undefined,
    skyEventModifier: undefined,
    strayKind: stray,
  };
  const builds = Object.values(THEMED_BUILDS[TIERS[act]]);
  const defense = compileFlatDefenseProfile('terrier', [], [], [], 0);
  let ended = false;
  const end = () => {
    ended = true;
  };
  const engine = new WinghoundEngine(createHeadlessCanvas(), { onHudUpdate: () => {}, onVictoryReady: end, onGameOver: end });
  engine.setAutoAimEnabled(true);
  engine.setAutoFireEnabled(true);
  engine.startEncounter({
    encounter: buildCombatEncounter(actMap, node, 1),
    planeId: 'terrier',
    currentHull: defense.maxHull,
    castPlan: compileBarrelPlan(toBarrel(builds[seed % builds.length]), [], defense.spreadReductionMult),
    defenseProfile: defense,
    relicIds: [],
  });
  const w = engine.world;
  let frame = 0;
  flyUntilOver(engine, () => {
    // The plane never falls, so every flight counts all its hits.
    w.player.hp = w.player.maxHp;
    frame += 1;
    return ended || frame > MAX_FRAMES;
  });
  const hullLost = w.stageDamageTakenHull;
  engine.destroy();
  return { hullLost, seconds: frame / 60 };
}

process.on('message', (job: StrayJob) => {
  process.send!(job.seeds.map((seed) => fly(job, seed)));
});
