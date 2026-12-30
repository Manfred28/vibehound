/**
 * How much harder each regular cat makes a skirmish when it strays into an act (docs/ENEMY_RULES.md, rule 8).
 * `--kinds a,b` flies only those cats (default all), `--flights N` sets the flights per row (default 200).
 */
import type { EnemyKind } from '../src/game/engineState';
import { MAX_STRAY_HULL_COST, STRAYS } from '../src/game/ascension';
import { getAllRegularKinds } from '../src/game/runMap/mapGenerator';
import { getRegularKinds } from '../src/game/runMap/nodeEncounters';
import { printTable } from './lib/combatReport';
import { runJobs } from './lib/jobPool';
import type { StrayFlight, StrayJob } from './lib/strayWorker';

const flag = (name: string) => {
  const i = process.argv.indexOf(name);
  return i >= 0 ? process.argv[i + 1] : undefined;
};
const all = getAllRegularKinds();
const kinds = (flag('--kinds')?.split(',') ?? all) as EnemyKind[];
const flights = Number(flag('--flights') ?? 200);
if (!Number.isInteger(flights) || flights < 2 || !kinds.every((k) => all.includes(k))) {
  console.error(`Use --flights with a whole number of at least 2 and --kinds with any of: ${all.join(', ')}`);
  process.exit(1);
}

/** Bosses that fly with the act's usual cats. */
const BOSSES = { 1: 'boss_zeppelin', 2: 'boss_ignis', 3: 'boss_nyx_void' } as const;
const CHUNK = 20;
const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

const rows = ([1, 2, 3] as const).flatMap((act) => {
  const locals = getRegularKinds({ act, actBossKind: BOSSES[act] });
  return [undefined, ...kinds.filter((k) => !locals.includes(k))].map((stray) => ({ act, stray }));
});
const seeds = Array.from({ length: flights }, (_, i) => i + 1);
const chunks = Array.from({ length: Math.ceil(flights / CHUNK) }, (_, i) => seeds.slice(i * CHUNK, (i + 1) * CHUNK));
const jobs: StrayJob[] = rows.flatMap((row) => chunks.map((c) => ({ ...row, boss: BOSSES[row.act], seeds: c })));
const flown = await runJobs<StrayJob, StrayFlight[]>('strayWorker.ts', jobs);
const results = rows.map((row, i) => ({ ...row, flights: flown.slice(i * chunks.length, (i + 1) * chunks.length).flat() }));

console.log(`=== Stray lab: ${flights} skirmishes per row, Ascension 1 ===`);
console.log(`Extra hull lost and time against the same flights without a stray. Below ${MAX_STRAY_HULL_COST} a cat may join STRAYS.`);
for (const act of [1, 2, 3] as const) {
  const none = results.find((r) => r.act === act && !r.stray)!.flights;
  console.log(`\nAct ${act}: without a stray ${mean(none.map((f) => f.hullLost)).toFixed(1)} hull, ${mean(none.map((f) => f.seconds)).toFixed(0)}s`);
  const lines = results
    .filter((r) => r.act === act && r.stray)
    .map((r) => {
      const extra = r.flights.map((f, i) => f.hullLost - none[i].hullLost);
      const cost = mean(extra);
      const error = Math.sqrt(extra.reduce((sum, x) => sum + (x - cost) ** 2, 0)) / extra.length;
      const time = mean(r.flights.map((f, i) => f.seconds - none[i].seconds));
      return { kind: r.stray!, cost, error, time };
    })
    .sort((a, b) => a.cost - b.cost);
  printTable(
    ['stray', 'extra hull', '±', 'extra time', 'verdict', 'in pool'],
    lines.map((l) => [
      l.kind,
      l.cost.toFixed(2),
      l.error.toFixed(2),
      `${l.time.toFixed(1)}s`,
      l.cost < MAX_STRAY_HULL_COST ? 'fits' : 'too hard',
      STRAYS[act].includes(l.kind) ? 'yes' : '',
    ])
  );
}
