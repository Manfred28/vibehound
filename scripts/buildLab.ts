/**
 * Looks for builds that are far too strong or too weak (docs/VERIFICATION_RULES.md).
 *
 * Per tier it compares every gun in the same barrel, flies themed builds, then flies random builds and
 * keeps improving the best of both. `--tier early,mid,late` picks tiers, `--hunt N` sets the random builds
 * (0 skips them), `--asc N` the Ascension. `--build "twin_barrel rivet_bolt+"` flies one barrel, and
 * `--patch '{"blight_wasp":{"pelletCount":2}}'` tries out catalog numbers without editing them, and
 * `--squad-hull 1.5` tougher cats.
 */
import { MODULE_BLUEPRINTS } from '../src/game/ordnance/moduleCatalog';
import { createSeededRng } from '../src/game/runMap/mapGenerator';
import type { AscensionLevel, ModuleArchetypeId } from '../src/game/types';
import { printTable } from './lib/combatReport';
import { runJobs } from './lib/jobPool';
import {
  describeBuild,
  gunSweep,
  isWired,
  LAB_TIERS,
  type LabBuild,
  type LabTier,
  type LabTierId,
  mutateBuild,
  parseBuild,
  randomBuild,
  THEMED_BUILDS,
} from './lib/labBuilds';
import { type BlueprintPatch, type LabJob, type LabResult, POP_SEC } from './lib/labWorker';

/** A finished combo may beat a plain one-gun stack by this much. */
const MAX_BOSS_RATIO = 5;
/** A build that reads well on the cards should not fall further below the stack than this. */
const MIN_THEME_RATIO = 0.8;
/** Share of cats that may die before they get to do anything. */
const MAX_POPPED = 0.8;
/** How far one gun may be from the middle gun in the same barrel. */
const GUN_RANGE = [0.5, 1.75] as const;

/** Three bosses, so a build that only suits one does not win. */
const HUNT_SEEDS = [71, 83, 97];
/** Winners are flown again here, so a lucky fight does not count. */
const REPORT_SEEDS = [211, 223, 227, 229];
const HUNT_ROUNDS = 4;
const PARENTS = 12;
const CHILDREN = 5;

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

const flag = (name: string) => {
  const i = process.argv.indexOf(name);
  return i >= 0 ? process.argv[i + 1] : undefined;
};
const tierIds = (flag('--tier') ?? 'early,mid,late').split(',') as LabTierId[];
const huntSize = Number(flag('--hunt') ?? 120);
const ascension = Number(flag('--asc') ?? 0) as AscensionLevel;
const squadHull = Number(flag('--squad-hull') ?? 1);
if (!(squadHull > 0)) fail('--squad-hull needs a number above 0.');
if (tierIds.some((id) => !LAB_TIERS[id])) fail('--tier takes early, mid and late.');
if (!Number.isInteger(huntSize) || huntSize < 0) fail('--hunt needs a whole number.');
if (![0, 1, 2, 3, 4, 5, 6].includes(ascension)) fail('--asc needs a rank from 0 to 6.');

function readPatch(): BlueprintPatch | undefined {
  const text = flag('--patch');
  if (!text) return undefined;
  const patch = JSON.parse(text) as BlueprintPatch;
  // A blueprint only lists the numbers it uses, so a key counts as known if any module has it.
  const known = new Set(Object.values(MODULE_BLUEPRINTS).flatMap((bp) => Object.keys(bp)));
  for (const [id, changes] of Object.entries(patch)) {
    if (!MODULE_BLUEPRINTS[id as ModuleArchetypeId]) fail(`Unknown module in --patch: ${id}`);
    for (const key of Object.keys(changes)) {
      if (!known.has(key)) fail(`No module has a number called ${key}.`);
    }
  }
  return patch;
}
const patch = readPatch();

/** The reference flies without the patch, so ratios before and after one compare. */
const fly = (tier: LabTier, builds: LabBuild[], bossSeeds = REPORT_SEEDS, squadSeeds = REPORT_SEEDS) =>
  runJobs<LabJob, LabResult>(
    'labWorker.ts',
    builds.map((build) => ({
      build,
      act: tier.act,
      ascension,
      bossSeeds,
      squadSeeds,
      patch: build === tier.reference ? undefined : patch,
      squadHull,
    }))
  );

const median = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)] ?? NaN;
const times = (n: number) => `${n.toFixed(n < 10 ? 1 : 0)}x`;
const percent = (n: number) => `${Math.round(n * 100)}%`;
const cells = (r: LabResult, compareTo: number) => [
  String(Math.round(r.bossDps)),
  times(r.bossDps / compareTo),
  `${r.catLife.toFixed(1)}s`,
  percent(r.popped),
  `${Math.round(r.clearSec)}s`,
];
const COLUMNS = ['boss DPS', 'ratio', 'cat lives', 'popped', 'clear'];

function verdict(r: LabResult, reference: LabResult, themed = false): string {
  const ratio = r.bossDps / reference.bossDps;
  const notes: string[] = [];
  if (ratio > MAX_BOSS_RATIO) notes.push('TOO STRONG');
  if (themed && ratio < MIN_THEME_RATIO) notes.push('WEAK');
  if (r.popped > MAX_POPPED) notes.push('POPS SQUADS');
  return notes.join(', ');
}

async function reportGuns(tier: LabTier): Promise<void> {
  const sweep = gunSweep(tier);
  const results = await fly(tier, sweep.map((s) => s.build));
  for (const { label } of tier.gunBarrels) {
    const rows = sweep.map((s, i) => ({ ...s, result: results[i] })).filter((s) => s.label === label);
    const middle = median(rows.map((r) => r.result.bossDps));
    console.log(`\nEvery gun ${label} in the same barrel (ratio: to the middle gun)`);
    printTable(
      ['gun', ...COLUMNS, ''],
      rows
        .sort((a, b) => b.result.bossDps - a.result.bossDps)
        .map(({ gun, result }) => {
          const ratio = result.bossDps / middle;
          const notes = [
            ...(ratio > GUN_RANGE[1] ? ['HIGH'] : ratio < GUN_RANGE[0] ? ['LOW'] : []),
            ...(result.popped > MAX_POPPED ? ['POPS SQUADS'] : []),
          ];
          return [gun, ...cells(result, middle), notes.join(', ')];
        })
    );
  }
}

async function hunt(tier: LabTier, reference: LabResult): Promise<void> {
  const rng = createSeededRng(4242 + tier.act);
  const random = Array.from({ length: huntSize }, () => randomBuild(tier, rng));
  const flown = new Map<string, { build: LabBuild; result: LabResult }>();
  const flyNew = async (builds: LabBuild[]) => {
    const fresh = [...new Map(builds.map((b) => [b.join(' '), b])).entries()].filter(([key]) => !flown.has(key));
    const results = await fly(tier, fresh.map(([, build]) => build), HUNT_SEEDS, HUNT_SEEDS.slice(0, 1));
    fresh.forEach(([key, build], i) => flown.set(key, { build, result: results[i] }));
  };
  const strongest = () => [...flown.values()].sort((a, b) => b.result.bossDps - a.result.bossDps);
  const quickest = () => [...flown.values()].sort((a, b) => a.result.catLife - b.result.catLife);

  await flyNew(random);
  const sample = [...flown.values()];
  await flyNew([...Object.values(THEMED_BUILDS[tier.id]), ...gunSweep(tier).map((s) => s.build)]);
  for (let round = 0; round < HUNT_ROUNDS; round += 1) {
    const parents = [...strongest().slice(0, PARENTS / 2), ...quickest().slice(0, PARENTS / 2)];
    await flyNew(parents.flatMap((p) => Array.from({ length: CHILDREN }, () => mutateBuild(p.build, rng))));
  }

  const ratios = sample.map((s) => s.result.bossDps / reference.bossDps).sort((a, b) => a - b);
  const at = (share: number) => times(ratios[Math.min(ratios.length - 1, Math.floor(share * ratios.length))]);
  console.log(
    `\nRandom linked builds against the reference: lowest tenth ${at(0.1)}, middle ${at(0.5)}, best tenth ${at(0.9)}, best ${at(1)}`
  );
  console.log(
    `Pop most squads: ${percent(sample.filter((s) => s.result.popped > MAX_POPPED).length / sample.length)} of them`
  );

  // The best builds are close relatives, so each set of guns and triggers is shown once.
  const core = (build: LabBuild) =>
    build
      .map((id) => id.replace('+', '') as ModuleArchetypeId)
      .filter((id) => ['projectile', 'trigger'].includes(MODULE_BLUEPRINTS[id].kind))
      .join(' ');
  const cores = new Set<string>();
  const finalists: LabBuild[] = [];
  for (const { build } of strongest()) {
    if (cores.has(core(build))) continue;
    cores.add(core(build));
    finalists.push(build);
    if (finalists.length === 8) break;
  }
  const again = await fly(tier, finalists);
  console.log('\nStrongest builds found, flown again on new maps (ratio: to the reference)');
  printTable(
    ['build', ...COLUMNS, ''],
    finalists
      .map((build, i) => ({ build, result: again[i] }))
      .sort((a, b) => b.result.bossDps - a.result.bossDps)
      .map(({ build, result }) => [describeBuild(build), ...cells(result, reference.bossDps), verdict(result, reference)])
  );

  const lifts = (Object.keys(MODULE_BLUEPRINTS) as ModuleArchetypeId[])
    .map((id) => {
      const holds = (build: LabBuild) => build.some((m) => m.replace('+', '') === id);
      const dps = (has: boolean) => sample.filter((s) => holds(s.build) === has).map((s) => s.result.bossDps);
      return { id, count: dps(true).length, lift: median(dps(true)) / median(dps(false)) };
    })
    .filter((l) => l.count >= 10)
    .sort((a, b) => b.lift - a.lift);
  const list = (xs: typeof lifts) => xs.map((l) => `${l.id} ${l.lift.toFixed(2)}`).join(', ');
  console.log('\nMiddle boss DPS of random builds with a module, against those without it');
  console.log(`  most:  ${list(lifts.slice(0, 6))}`);
  console.log(`  least: ${list(lifts.slice(-6).reverse())}`);
}

const typed = flag('--build');
if (typed !== undefined) {
  let build: LabBuild;
  try {
    build = parseBuild(typed);
  } catch (error) {
    fail((error as Error).message);
  }
  if (!isWired(build)) console.log('Some modules in this build do nothing.');
  console.log(describeBuild(build));
  const rows: string[][] = [];
  for (const id of tierIds) {
    const tier = LAB_TIERS[id];
    const [result, reference] = await fly(tier, [build, tier.reference]);
    rows.push([`Act ${tier.act}`, ...cells(result, reference.bossDps), verdict(result, reference, true)]);
  }
  printTable(['against the reference of', ...COLUMNS, ''], rows);
} else {
  console.log(`"popped" is the share of cats dead within ${POP_SEC}s of entering. Hull is refilled, bosses stay in phase 1.`);
  for (const id of tierIds) {
    const tier = LAB_TIERS[id];
    console.log(`\n=== ${id}: Act ${tier.act}, ${tier.slots} slots, Ascension ${ascension}${patch ? ', PATCHED' : ''}${squadHull === 1 ? '' : `, squad hull ${squadHull}x`} ===`);
    const themes = Object.entries(THEMED_BUILDS[id]);
    const [reference, ...themed] = await fly(tier, [tier.reference, ...themes.map(([, b]) => b)]);
    console.log(`Reference: ${describeBuild(tier.reference)}`);
    printTable(
      ['themed build', ...COLUMNS, ''],
      [
        ['reference', ...cells(reference, reference.bossDps), verdict(reference, reference)],
        ...themes.map(([name], i) => [name, ...cells(themed[i], reference.bossDps), verdict(themed[i], reference, true)]),
      ]
    );
    await reportGuns(tier);
    if (huntSize > 0) await hunt(tier, reference);
  }
}
