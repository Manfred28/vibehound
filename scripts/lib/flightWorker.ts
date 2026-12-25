/** Child process for `flightLogSim.ts`: flies one attempt at a flight log per message. */
import { WinghoundEngine } from '../../src/game/engine';
import {
  canBet,
  chooseOffer,
  finishFight,
  getFight,
  placeBet,
  startFlight,
  takeOff,
  type Bet,
  type FlightState,
  type RookHand,
} from '../../src/game/challenges/flight';
import { FLIGHT_LOGS, type FlightLogId, type SortingRule } from '../../src/game/challenges/flightLogs';
import { checkSorting, isJammed } from '../../src/game/challenges/sorting';
import { createSeededRng } from '../../src/game/runMap/mapGenerator';
import type { BarrelState, ModuleItem, RunStats, StarterPlaneId } from '../../src/game/types';
import { flyUntilOver } from './flyFight';
import { createHeadlessCanvas, installHeadlessBrowserGlobals } from './headlessEngine';

/** Hull bet on a weak, even and strong hand. */
export type BetPlan = Record<RookHand, Bet>;

export interface FlightJob {
  logId: FlightLogId;
  seed: number;
  secondClass?: boolean;
  plane?: StarterPlaneId;
  bets?: BetPlan;
  /** Empty Chamber: which offers to take. */
  take?: 'none' | 'suits' | 'first' | 'all' | 'random';
  sort?: 'best' | 'tidy' | 'random' | 'worst' | 'untouched';
}

export interface FlightResult {
  cleared: boolean;
  gold: boolean;
  stalled: boolean;
  /** Per fight flown. */
  seconds: number[];
  hullLost: number[];
  /** Index of the fight that ended the flight early, else -1. */
  lostAt: number;
  hands: RookHand[];
  hullLeft: number;
  peakEnemyBullets: number;
  /** The number the gold goal counts. */
  measure: number;
}

function layouts(barrel: BarrelState, rule: SortingRule, rng: () => number): BarrelState[] {
  const items = [...barrel.slots, ...barrel.reserve].filter((m): m is ModuleItem => Boolean(m));
  return Array.from({ length: 3000 }, () => {
    const bag = [...items];
    for (let i = bag.length - 1; i > 0; i -= 1) {
      const j = Math.floor(rng() * (i + 1));
      [bag[i], bag[j]] = [bag[j], bag[i]];
    }
    const slots = Array.from({ length: barrel.slotCount }, (_, i) =>
      isJammed(rule, i) ? null : (bag.shift() ?? null)
    );
    return { ...barrel, slots, reserve: bag };
  }).filter((b) => checkSorting(b, rule).problem === null);
}

function prepare(state: FlightState, job: FlightJob, rng: () => number): FlightState {
  const log = FLIGHT_LOGS[job.logId];
  if (log.prep === 'betting') {
    const bet = job.bets?.[state.hands[state.fight]] ?? 0;
    return canBet(state, bet) ? placeBet(state, bet) : state;
  }
  const offers = getFight(state).offers;
  if (log.prep === 'offers') {
    if (!offers || !job.take || job.take === 'none') return state;
    if (job.take === 'suits') return chooseOffer(state, offers.suits);
    if (job.take === 'first') return state.fight === 1 ? chooseOffer(state, offers.suits) : state;
    const bad = offers.modules.filter((m) => m !== offers.suits);
    if (job.take === 'all') return chooseOffer(state, bad[Math.floor(rng() * bad.length)]);
    const pick = Math.floor(rng() * 4);
    return pick === 3 ? state : chooseOffer(state, offers.modules[pick]);
  }
  if (log.prep !== 'sorting' || job.sort === 'untouched') return state;
  const rule = log.fights[state.fight].sorting ?? 'free';
  const options = layouts(state.barrel, rule, rng);
  if (job.sort === 'random') return { ...state, barrel: options[0] };
  if (job.sort === 'tidy') {
    const tidy = options.find((barrel) => checkSorting(barrel, rule).tidy);
    return { ...state, barrel: tidy ?? options[0] };
  }
  const ranked = options
    .map((barrel) => ({ barrel, check: checkSorting(barrel, rule) }))
    .sort((a, b) => b.check.plan.estimatedDps - a.check.plan.estimatedDps);
  if (job.sort === 'worst') return { ...state, barrel: ranked.at(-1)!.barrel };
  return { ...state, barrel: (ranked.find((r) => r.check.tidy) ?? ranked[0]).barrel };
}

function flyLog(job: FlightJob): FlightResult {
  installHeadlessBrowserGlobals();
  Math.random = createSeededRng(job.seed * 31 + 7);
  const rng = createSeededRng(job.seed * 17 + 3);
  let ended: RunStats | null = null;
  const end = (stats: RunStats) => {
    ended = stats;
  };
  const engine = new WinghoundEngine(createHeadlessCanvas(), {
    onHudUpdate: () => {},
    onVictoryReady: end,
    onGameOver: end,
  });
  engine.setAutoAimEnabled(true);
  engine.setAutoFireEnabled(true);

  let state = startFlight(job.logId, { secondClass: job.secondClass, rng, attempt: job.seed, plane: job.plane });
  const result: FlightResult = {
    cleared: false,
    gold: false,
    stalled: false,
    seconds: [],
    hullLost: [],
    lostAt: -1,
    hands: [...state.hands],
    hullLeft: 0,
    peakEnemyBullets: 0,
    measure: 0,
  };
  while (state.status === 'ready') {
    const flight = takeOff(prepare(state, job, rng));
    if (!flight) throw new Error(`Could not take off in ${job.logId} fight ${state.fight + 1}`);
    ended = null;
    engine.startEncounter(flight.encounter);
    // Spawns are seeded and the pilot never hesitates, so without this most attempts would be
    // the same flight and one lucky line would decide the whole row.
    engine.world.player.x += (rng() - 0.5) * 240;
    engine.world.player.y -= rng() * 80;
    const { killFrame, frame } = flyUntilOver(engine, () => {
      result.peakEnemyBullets = Math.max(result.peakEnemyBullets, engine.world.activeEnemyBulletCount);
      return ended !== null;
    });
    result.seconds.push((killFrame || frame) / 60);
    result.hullLost.push(engine.world.stageDamageTakenHull);
    if (!ended) {
      result.stalled = true;
      result.lostAt = state.fight;
      break;
    }
    const fight = state.fight;
    state = finishFight(flight.state, ended);
    if (state.status === 'lost') result.lostAt = fight;
  }
  result.cleared = state.status === 'cleared';
  result.gold = result.cleared && state.goldInReach;
  result.hullLeft = state.hull;
  result.measure = {
    C5: state.bargeHull,
    C2: state.clockLeft,
    C9: Math.round((state.silentSec / Math.max(1, state.aliveSec)) * 100),
    C11: state.beatsDodged,
    C4: engine.world.flightSky?.attacksCancelled ?? 0,
    C3: Number(state.acidFight),
    C8: state.partsCaught,
    C12: state.clockLeft,
  }[job.logId as string] ?? state.hull;
  engine.destroy();
  return result;
}

process.on('message', (job: FlightJob) => {
  process.send!(flyLog(job));
});
