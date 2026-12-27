/**
 * Runs the combat half of `npm run run-sim` across CPU cores and prints its report.
 * Every run is seeded and self-contained, so the output does not depend on the core count.
 */
import { ALL_STARTER_PLANE_IDS } from '../../src/game/airframes/starterPlanes';
import { BALANCE_VERSION } from '../../src/game/version';
import type { AscensionLevel } from '../../src/game/types';
import type { CombatRunResult, FightRecord } from './combatRun';
import type { CombatJob } from './combatWorker';
import { runJobs } from './jobPool';

const flyJobs = (jobs: CombatJob[]) =>
  runJobs<CombatJob, CombatRunResult>('combatWorker.ts', jobs);

const flag = (name: string) => process.argv.indexOf(name);
const ranks = flag('--asc') >= 0 ? process.argv[flag('--asc') + 1].split(',').map(Number) : [0, 3];
const ASCENSIONS = ranks as AscensionLevel[];
const LEDGER = flag('--ledger') >= 0;

/** The three launch planes keep the seeds they had before the Moth joined, so old reports still compare. */
const mapSeed = (plane: number, run: number) =>
  1000 + (run * 3 + (plane % 3)) * 37 + Math.floor(plane / 3);

/** Each plane gets its own maps; every ascension flies the same ones so they compare directly. */
function buildJobs(runsPerSetup: number): CombatJob[] {
  return ALL_STARTER_PLANE_IDS.flatMap((planeId, p) =>
    ASCENSIONS.flatMap((ascension) =>
      Array.from({ length: runsPerSetup }, (_, i) => ({
        planeId,
        ascension,
        ledger: LEDGER,
        seed: mapSeed(p, i),
      }))
    )
  );
}

export function flyCombatRuns(runsPerSetup: number): Promise<CombatRunResult[]> {
  return flyJobs(buildJobs(runsPerSetup));
}

/** Barnaby on a brand new save: 18 modules, 12 relics and the three starting bosses. */
export function flyFreshChartRuns(runs: number): Promise<CombatRunResult[]> {
  return flyJobs(
    Array.from({ length: runs }, (_, i) => ({
      planeId: 'terrier' as const,
      ascension: 0 as const,
      seed: 5000 + i * 37,
      freshChart: true,
    }))
  );
}

const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : NaN);
const fmt = (n: number, unit = '') => (Number.isNaN(n) ? '-' : `${Math.round(n)}${unit}`);

export function printTable(header: string[], rows: string[][]): void {
  const widths = header.map((h, i) => Math.max(h.length, ...rows.map((r) => r[i].length)));
  const line = (cells: string[]) =>
    `  ${cells.map((c, i) => (i === 0 ? c.padEnd(widths[i]) : c.padStart(widths[i]))).join('  ')}`;
  console.log(line(header));
  for (const row of rows) console.log(line(row));
}

/** Fights, clears, deaths, stalls, clear time, and hull lost (points and share of max hull). */
function fightCells(fights: FightRecord[]): string[] {
  const count = (o: FightRecord['outcome']) => String(fights.filter((f) => f.outcome === o).length);
  return [
    String(fights.length),
    count('clear'),
    count('death'),
    count('stall'),
    fmt(mean(fights.filter((f) => f.outcome === 'clear').map((f) => f.seconds)), 's'),
    fmt(mean(fights.map((f) => f.hullLost))),
    fmt(mean(fights.map((f) => (f.hullLost / f.maxHull) * 100)), '%'),
  ];
}

const FIGHT_HEADER = ['fights', 'clear', 'death', 'stall', 'time', 'hull', '% max'];

export function printCombatReport(runs: CombatRunResult[]): void {
  console.log(`\n=== Combat runs: ${runs.length} on the real engine (balance ${BALANCE_VERSION}) ===`);
  console.log('Time is the mean clear time; hull is the mean lost per fight, including lost fights.');

  console.log('\nRuns');
  printTable(
    ['plane', 'asc', 'runs', 'win', 'death', 'stall', 'win rate', 'scrip'],
    ALL_STARTER_PLANE_IDS.flatMap((plane) =>
      ASCENSIONS.map((asc) => {
        const set = runs.filter((r) => r.planeId === plane && r.ascension === asc);
        const count = (o: CombatRunResult['outcome']) => set.filter((r) => r.outcome === o).length;
        return [
          plane,
          String(asc),
          String(set.length),
          String(count('victory')),
          String(count('death')),
          String(count('stall')),
          fmt((count('victory') / set.length) * 100, '%'),
          fmt(mean(set.map((r) => r.scripEarned))),
        ];
      })
    )
  );

  for (const asc of ASCENSIONS) {
    const set = runs.filter((r) => r.ascension === asc);
    const fights = set.flatMap((r) => r.fights);
    const acts = [1, 2, 3] as const;

    console.log(`\nAscension ${asc}: fights by act`);
    printTable(
      ['act / node', ...FIGHT_HEADER],
      acts.flatMap((act) =>
        (['skirmish', 'sky_event', 'elite', 'boss'] as const).map((type) => [
          `${act} ${type}`,
          ...fightCells(fights.filter((f) => f.act === act && f.nodeType === type)),
        ])
      )
    );
    console.log(
      `  Hull lost per run that reached the act: ${acts
        .map((act) => {
          const perRun = set
            .map((r) => r.fights.filter((f) => f.act === act))
            .filter((fs) => fs.length > 0)
            .map((fs) => fs.reduce((sum, f) => sum + f.hullLost, 0));
          return `act ${act} ${fmt(mean(perRun))}`;
        })
        .join(', ')}`
    );
    console.log(
      `  Unspent scrip going into the boss: ${acts
        .map((act) => {
          const banks = fights.filter((f) => f.act === act && f.nodeType === 'boss').map((f) => f.scripBank);
          return `act ${act} ${fmt(mean(banks))}`;
        })
        .join(', ')}`
    );
    console.log(
      `  Scrip per won fight (coins picked up): ${acts
        .map((act) => {
          const won = fights.filter((f) => f.act === act && f.outcome === 'clear');
          return `act ${act} ${fmt(mean(won.map((f) => f.scripEarned)))} (${fmt(mean(won.map((f) => f.scripCoins)))})`;
        })
        .join(', ')}`
    );
    console.log(
      `  Scrip in hand entering a Bazaar: ${acts
        .map((act) => {
          const purses = set.flatMap((r) => r.bazaarPurses).filter((b) => b.act === act).map((b) => b.scrip);
          return `act ${act} ${fmt(mean(purses))} (most ${purses.length ? Math.max(...purses) : '-'})`;
        })
        .join(', ')}`
    );

    console.log(`\nAscension ${asc}: bosses`);
    const bosses = [...new Set(fights.filter((f) => f.bossKind).map((f) => `${f.act} ${f.bossKind}`))].sort();
    printTable(
      ['act / boss', ...FIGHT_HEADER],
      bosses.map((name) => [name, ...fightCells(fights.filter((f) => `${f.act} ${f.bossKind}` === name))])
    );
  }

  const picks = new Map<string, number>();
  for (const id of runs.flatMap((r) => r.modules)) picks.set(id, (picks.get(id) ?? 0) + 1);
  const top = [...picks].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 8);
  console.log(`\nMost carried modules: ${top.map(([id, n]) => `${id} ${n}`).join(', ')}`);

  const kinDmg = new Map<string, number>();
  let totalHullDmg = 0;
  let totalDowngraded = 0;
  for (const r of runs) {
    for (const f of r.fights) {
      totalHullDmg += f.hullLost;
      totalDowngraded += f.kinematicDowngraded ?? 0;
      for (const [src, dmg] of Object.entries(f.damageBySource)) {
        if (src.includes('.shot.')) {
          kinDmg.set(src, (kinDmg.get(src) ?? 0) + dmg);
        }
      }
    }
  }
  const topKin = [...kinDmg]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 5);
  const kinStr =
    topKin.length > 0
      ? topKin
          .map(([src, dmg]) => {
            const pct = totalHullDmg > 0 ? ((dmg / totalHullDmg) * 100).toFixed(1) : '0.0';
            return `${src} ${Math.round(dmg)} (${pct}%)`;
          })
          .join(', ')
      : 'none';
  console.log(`Kinematic shots (top 5): ${kinStr} | downgraded: ${totalDowngraded}`);

  const stalls = runs.filter((r) => r.outcome === 'stall');
  if (stalls.length > 0) {
    const where = new Map<string, number>();
    for (const r of stalls) {
      const f = r.fights[r.fights.length - 1];
      const name = f.bossKind ?? `act ${f.act} ${f.nodeType}`;
      where.set(name, (where.get(name) ?? 0) + 1);
    }
    console.log(
      `WARN: ${stalls.length} runs stalled (nothing took damage for 45s), so win rates read low: ${[...where]
        .map(([name, n]) => `${name} ${n}`)
        .join(', ')}`
    );
  }
}
