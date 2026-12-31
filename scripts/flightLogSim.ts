/**
 * Flies the flight logs with the automated pilot (docs/CHALLENGE_RULES.md).
 * `--flights N` sets the attempts per row (default 100), `--log C1` flies one log.
 */
import { FLIGHT_LOGS, type FlightLogId } from '../src/game/challenges/flightLogs';
import { printTable } from './lib/combatReport';
import type { BetPlan, FlightJob, FlightResult } from './lib/flightWorker';
import { runJobs } from './lib/jobPool';

const flag = (name: string) => {
  const i = process.argv.indexOf(name);
  return i >= 0 ? process.argv[i + 1] : undefined;
};
const flights = Number(flag('--flights') ?? 100);
const only = flag('--log');
if (!Number.isInteger(flights) || flights < 1 || (only && !only.split(',').every((id) => id in FLIGHT_LOGS))) {
  console.error('Use --flights with a whole number and --log with log ids, such as C10 or C2,C3.');
  process.exit(1);
}

const bet = (weak: BetPlan['weak'], even: BetPlan['even'], strong: BetPlan['strong']): BetPlan => ({
  weak,
  even,
  strong,
});

const ROWS: { label: string; logId: FlightLogId; job?: Partial<FlightJob> }[] = [
  { label: 'C10 sorted well', logId: 'C10', job: { sort: 'best' } },
  { label: 'C10 tidy, no eye for damage', logId: 'C10', job: { sort: 'tidy' } },
  { label: 'C10 sorted at random', logId: 'C10', job: { sort: 'random' } },
  { label: 'C10 sorted badly', logId: 'C10', job: { sort: 'worst' } },
  { label: 'C1', logId: 'C1' },
  { label: 'C1 second class', logId: 'C1', job: { secondClass: true } },
  { label: 'C7 never bets', logId: 'C7', job: { bets: bet(0, 0, 0) } },
  { label: 'C7 20 on weak', logId: 'C7', job: { bets: bet(20, 0, 0) } },
  { label: 'C7 30 on weak, 10 on even', logId: 'C7', job: { bets: bet(30, 10, 0) } },
  { label: 'C7 30 on everything', logId: 'C7', job: { bets: bet(30, 30, 30) } },
  { label: 'C7 30 on strong', logId: 'C7', job: { bets: bet(0, 0, 30) } },
  { label: 'C5', logId: 'C5' },
  { label: 'C2', logId: 'C2' },
  { label: 'C9', logId: 'C9' },
  { label: 'C11', logId: 'C11' },
  { label: 'C4', logId: 'C4' },
  { label: 'C3', logId: 'C3' },
  { label: 'C6 takes nothing', logId: 'C6', job: { take: 'none' } },
  { label: 'C6 takes every marked one', logId: 'C6', job: { take: 'suits' } },
  { label: 'C6 takes only the first marked', logId: 'C6', job: { take: 'first' } },
  { label: 'C6 takes every bad one', logId: 'C6', job: { take: 'all' } },
  { label: 'C6 picks at random', logId: 'C6', job: { take: 'random' } },
  { label: 'C8', logId: 'C8' },
  { label: 'C12 Barnaby', logId: 'C12', job: { plane: 'terrier' } },
  { label: 'C12 Bruiser', logId: 'C12', job: { plane: 'broadhead' } },
  { label: 'C12 Pippa', logId: 'C12', job: { plane: 'swift' } },
  { label: 'C12 Mottle', logId: 'C12', job: { plane: 'moth' } },
  { label: 'C12 Tilda', logId: 'C12', job: { plane: 'dachshund' } },
];
const rows = ROWS.filter((r) => !only || only.split(',').includes(r.logId));

const jobs = rows.flatMap((r) =>
  Array.from({ length: flights }, (_, i): FlightJob => ({ logId: r.logId, seed: 9000 + i * 37, ...r.job }))
);
const results = await runJobs<FlightJob, FlightResult>('flightWorker.ts', jobs);

const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : NaN);
const share = (n: number, of: number) => `${Math.round((n / of) * 100)}%`;
const perFight = (runs: FlightResult[], pick: (r: FlightResult) => number[], count: number) =>
  Array.from({ length: count }, (_, i) => {
    const xs = runs.map((r) => pick(r)[i]).filter((x) => x !== undefined);
    return xs.length ? String(Math.round(mean(xs))) : '-';
  }).join('/');

console.log(`\n=== Flight logs: ${flights} attempts per row ===`);
printTable(
  ['log', 'cleared', 'gold', 'stalls', 'seconds', 'hull lost', 'ended in fight', 'peak shots', 'gold measure'],
  rows.map((r, i) => {
    const runs = results.slice(i * flights, (i + 1) * flights);
    const fights = FLIGHT_LOGS[r.logId].fights.length;
    return [
      r.label,
      share(runs.filter((x) => x.cleared).length, flights),
      share(runs.filter((x) => x.gold).length, flights),
      String(runs.filter((x) => x.stalled).length),
      perFight(runs, (x) => x.seconds, fights),
      perFight(runs, (x) => x.hullLost, fights),
      Array.from({ length: fights }, (_, f) => runs.filter((x) => x.lostAt === f).length).join('/'),
      String(Math.max(...runs.map((x) => x.peakEnemyBullets))),
      String(Math.round(mean(runs.filter((x) => x.cleared).map((x) => x.measure)))),
    ];
  })
);
