/**
 * One flight through a log, from the first page to the stamp. Pure state, no React.
 * A lost stage is flown again from its own start; the stages before it stay won.
 */
import { compileBarrelPlan } from '../chainCompiler';
import type { StartEncounterOptions } from '../engine/stageStart';
import { compileFlatDefenseProfile } from '../flight/defense';
import { createModuleItem } from '../ordnance/moduleCatalog';
import type {
  BarrelState,
  CastPlan,
  ModuleArchetypeId,
  ModuleItem,
  RunStats,
  StarterPlaneId,
} from '../types';
import { FLIGHT_LOGS, type FlightLog, type FlightLogId, type PlannedFight } from './flightLogs';
import { applyRule, checkSorting, getFiringBarrel, moveOnTray, type TrayPlace } from './sorting';

export type RookHand = 'weak' | 'even' | 'strong';
export type Bet = 0 | 10 | 20 | 30;

export const BETS: readonly Bet[] = [0, 10, 20, 30];
export const ROOK_HAND_DAMAGE: Record<RookHand, number> = { weak: 0.6, even: 1, strong: 1.4 };
const MAX_WINNINGS_HULL = 160;

export const SECOND_CLASS_HULL = 40;
const LOSSES_UNTIL_SECOND_CLASS = 3;

/** The least a stage is flown again with, so that a bad arrival never leaves it hopeless. */
const RETRY_BETTING_HULL = 60;
const RETRY_BARGE_SHARE = 0.6;
const RETRY_CLOCK_SEC_PER_STAGE = 22;
const RETRY_SPRING_SEC = 45;

export interface FlightState {
  logId: FlightLogId;
  plane: StarterPlaneId;
  status: 'ready' | 'flying' | 'cleared' | 'lost';
  fight: number;
  hull: number;
  /** Hull the bar is drawn against. */
  fullHull: number;
  /** The tray is the barrel's reserve. */
  barrel: BarrelState;
  /** The flight as it stood before the stage in the air. Null on the ground. */
  before: FlightState | null;
  /** Losses of the stage the flight is at. */
  stageLosses: number;
  /** +40 hull after enough losses of one stage. Cannot earn gold. */
  secondClass: boolean;
  goldInReach: boolean;
  /** Rook's three hands, in the order they come up. */
  hands: readonly RookHand[];
  bet: Bet;
  /** Hull won just before the stage that is ready now. */
  hullGained: number;
  clockLeft: number;
  bargeHull: number;
  partsCaught: number;
  /** The Long Watch: the spring ran out in some fight. */
  springEmpty: boolean;
  silentSec: number;
  aliveSec: number;
  beatsDodged: number;
  /** Bad Chemistry: one fight was finished by acid alone. */
  acidFight: boolean;
  /** Empty Chamber: the first two squads change places every other flight. */
  swapped: boolean;
  offer: ModuleArchetypeId | null;
}

export const getLog = (state: FlightState): FlightLog => FLIGHT_LOGS[state.logId];
export function getFight(state: FlightState): PlannedFight {
  const { fights } = FLIGHT_LOGS[state.logId];
  const fight = fights[state.fight];
  return state.swapped && state.fight < 2 ? fights[1 - state.fight] : fight;
}
const getRule = (state: FlightState) => getFight(state).sorting ?? 'free';

function shuffledHands(rng: () => number): RookHand[] {
  const hands: RookHand[] = ['weak', 'even', 'strong'];
  for (let i = hands.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [hands[i], hands[j]] = [hands[j], hands[i]];
  }
  return hands;
}

export function startFlight(
  logId: FlightLogId,
  opts: { secondClass?: boolean; rng?: () => number; attempt?: number; plane?: StarterPlaneId } = {}
): FlightState {
  const log = FLIGHT_LOGS[logId];
  const secondClass = Boolean(opts.secondClass) && log.level !== 'hard';
  const plane = (log.crews && opts.plane) || log.plane;
  const items = (log.crews?.[plane].modules ?? log.modules).map((id) => createModuleItem(id));
  const hull = log.hull + (secondClass ? SECOND_CLASS_HULL : 0);
  const start: FlightState = {
    logId,
    plane,
    before: null,
    stageLosses: 0,
    status: 'ready',
    fight: 0,
    hull,
    fullHull: hull,
    barrel: {
      slotCount: log.slots,
      slots: Array.from({ length: log.slots }, (_, i) => items[i] ?? null),
      enchantments: {},
      reserveCapacity: items.length,
      reserve: items.slice(log.slots),
      retrofits: [],
    },
    secondClass,
    goldInReach: !secondClass,
    hands: log.prep === 'betting' ? shuffledHands(opts.rng ?? Math.random) : [],
    bet: 0,
    hullGained: 0,
    clockLeft: log.clockSec ?? log.spring?.sec ?? 0,
    partsCaught: 0,
    springEmpty: false,
    bargeHull: log.bargeHull ?? 0,
    silentSec: 0,
    aliveSec: 0,
    beatsDodged: 0,
    acidFight: false,
    swapped: log.prep === 'offers' && (opts.attempt ?? 0) % 2 === 1,
    offer: null,
  };
  return { ...start, barrel: applyRule(start.barrel, getRule(start)) };
}

/** Back to the start of the stage that was just lost, or that is being given up in the air. */
export function retryStage(state: FlightState): FlightState {
  const from = state.before;
  if (!from) return state;
  const log = getLog(from);
  const stagesLeft = log.fights.length - from.fight;
  const atLeast = log.clockSec
    ? stagesLeft * RETRY_CLOCK_SEC_PER_STAGE
    : log.spring
      ? RETRY_SPRING_SEC
      : 0;
  return {
    ...from,
    hull: log.prep === 'betting' ? Math.max(from.hull, RETRY_BETTING_HULL) : from.fullHull,
    hullGained: 0,
    bet: 0,
    clockLeft: Math.max(from.clockLeft, atLeast),
    bargeHull: Math.max(from.bargeHull, Math.round((log.bargeHull ?? 0) * RETRY_BARGE_SHARE)),
    goldInReach: false,
    stageLosses: from.stageLosses + 1,
  };
}

export const offersSecondClass = (state: FlightState): boolean =>
  getLog(state).level !== 'hard' && state.stageLosses >= LOSSES_UNTIL_SECOND_CLASS;

export function setSecondClass(state: FlightState, on: boolean): FlightState {
  if (state.status !== 'ready' || !offersSecondClass(state)) return state;
  const fullHull = getLog(state).hull + (on ? SECOND_CLASS_HULL : 0);
  return { ...state, secondClass: on, fullHull, hull: fullHull };
}

/** Whether a saved flight can still go on. Logs may change between versions of the game. */
export function isCheckpointValid(logId: string, state: FlightState): boolean {
  const log = (FLIGHT_LOGS as Partial<Record<string, FlightLog>>)[logId];
  return Boolean(
    log &&
      state.logId === logId &&
      state.status === 'ready' &&
      state.fight < log.fights.length &&
      state.barrel?.slots?.length === log.slots
  );
}

export function sortModule(state: FlightState, from: TrayPlace, to: TrayPlace): FlightState {
  if (state.status !== 'ready' || getLog(state).prep !== 'sorting') return state;
  return { ...state, barrel: moveOnTray(state.barrel, from, to, getRule(state)) };
}

/** Rook never takes a bet that would leave the plane without hull. */
export const canBet = (state: FlightState, bet: Bet): boolean => bet < state.hull;

export function placeBet(state: FlightState, bet: Bet): FlightState {
  if (state.status !== 'ready' || getLog(state).prep !== 'betting' || !canBet(state, bet)) {
    return state;
  }
  return { ...state, bet };
}

/** The Long Watch: whose shift it is. Decided before the first fight. */
export function choosePilot(state: FlightState, plane: StarterPlaneId): FlightState {
  if (state.status !== 'ready' || state.fight > 0 || !getLog(state).crews) return state;
  return startFlight(state.logId, { plane, secondClass: state.secondClass });
}

export function chooseOffer(state: FlightState, offer: ModuleArchetypeId | null): FlightState {
  const offers = getFight(state).offers;
  if (state.status !== 'ready' || (offer && !offers?.modules.includes(offer))) return state;
  return { ...state, offer };
}

/** Helpers go in front of the guns, another gun goes behind them. */
export function boltIn(barrel: BarrelState, id: ModuleArchetypeId): BarrelState {
  const item = createModuleItem(id);
  const filled = barrel.slots.filter((m): m is ModuleItem => m !== null);
  const next = item.kind === 'projectile' ? [...filled, item] : [item, ...filled];
  return { ...barrel, slots: Array.from({ length: barrel.slotCount }, (_, i) => next[i] ?? null) };
}

/** Fire rate from empty slots, against the bare plane. */
export function getEmptySlotRate(log: FlightLog, barrel: BarrelState): number {
  if (!log.emptySlotRate) return 1;
  const empty = barrel.slots.filter((m) => m === null).length;
  const bare = log.slots - log.modules.length;
  return (1 + empty * log.emptySlotRate) / (1 + bare * log.emptySlotRate);
}

export function compileFlightPlan(state: FlightState): CastPlan {
  const log = getLog(state);
  const barrel = state.offer ? boltIn(state.barrel, state.offer) : state.barrel;
  const plan = compileBarrelPlan(getFiringBarrel(barrel, getRule(state)));
  const rate = getEmptySlotRate(log, barrel);
  if (rate === 1) return plan;
  const faster = (blocks: CastPlan['blocks']) =>
    blocks.map((b) => ({ ...b, fireIntervalSec: b.fireIntervalSec / rate }));
  return { ...plan, blocks: faster(plan.blocks), reversedBlocks: faster(plan.reversedBlocks) };
}

/** Why the next fight cannot start yet, or null. */
export function getTakeOffProblem(state: FlightState): string | null {
  return getLog(state).prep === 'sorting'
    ? checkSorting(state.barrel, getRule(state)).problem
    : null;
}

/** Puts the plane in the air. The bet leaves the hull bar here. */
export function takeOff(
  state: FlightState
): { state: FlightState; encounter: StartEncounterOptions } | null {
  if (state.status !== 'ready' || getTakeOffProblem(state)) return null;
  const log = getLog(state);
  const fight = getFight(state);
  const hand = state.hands[state.fight];
  const hull = state.hull - state.bet;
  const goldInReach =
    state.goldInReach &&
    (log.prep !== 'sorting' || checkSorting(state.barrel, getRule(state)).tidy);
  const isBoss = fight.kind === 'boss';
  const crew = log.crews?.[state.plane];
  const relics = crew?.relics ?? log.relics ?? [];

  return {
    state: {
      ...state,
      status: 'flying',
      before: state,
      hull,
      goldInReach,
      hullGained: 0,
      barrel: state.offer ? boltIn(state.barrel, state.offer) : state.barrel,
      offer: null,
    },
    encounter: {
      planeId: state.plane,
      currentHull: hull,
      castPlan: compileFlightPlan(state),
      defenseProfile: {
        ...compileFlatDefenseProfile(state.plane, relics, [], []),
        ...log.handling,
        maxHull: Math.max(state.fullHull, hull),
      },
      relicIds: relics,
      encounter: {
        id: `log_${log.id}_${state.fight + 1}`,
        nodeId: `log_${log.id}_${state.fight + 1}`,
        act: 1,
        actNumber: 1,
        biomeAct: fight.biome ?? 1,
        nodeType: fight.kind,
        title: fight.name,
        subtitle: log.title,
        totalWaves: isBoss ? 1 : (fight.rules?.waves?.length ?? 3),
        isBossNode: isBoss,
        isEliteNode: fight.kind === 'elite',
        bossKind: fight.boss?.kind,
        bossName: fight.boss?.name,
        bossHullMult: fight.boss && fight.boss.hullMult * (crew?.bossHull ?? 1),
        ascension: 0,
        flight: {
          seed: [...log.id].reduce((n, c) => n * 31 + c.charCodeAt(0), 7) * 10 + state.fight,
          ...fight.rules,
          ...(fight.rules?.clock && {
            clock: { ...fight.rules.clock, sec: state.clockLeft },
          }),
          ...(fight.rules?.spring && {
            spring: { ...fight.rules.spring, sec: state.clockLeft },
          }),
          ...(fight.rules?.barge && {
            barge: { ...fight.rules.barge, hull: state.bargeHull },
          }),
          ...(hand && {
            damageMult: ROOK_HAND_DAMAGE[hand] * (fight.rules?.damageMult ?? 1),
            rookStakes: (state.bet / 10) as 0 | 1 | 2 | 3,
          }),
        },
      },
    },
  };
}

export function finishFight(state: FlightState, stats: RunStats): FlightState {
  if (state.status !== 'flying') return state;
  const log = getLog(state);
  const report = stats.flight;
  if (stats.outcome === 'death') {
    return {
      ...state,
      status: 'lost',
      hull: 0,
      bargeHull: report?.bargeHull ?? state.bargeHull,
      clockLeft: report?.clockLeft ?? state.clockLeft,
    };
  }
  const isLast = state.fight + 1 >= log.fights.length;
  const landed = Math.max(1, stats.remainingHull);
  const hull =
    log.prep === 'betting'
      ? Math.min(MAX_WINNINGS_HULL, landed + state.bet * 2)
      : isLast
        ? landed
        : state.fullHull;
  const wound = log.spring
    ? Math.min(log.spring.sec, (report?.clockLeft ?? 0) + log.spring.windSec)
    : (report?.clockLeft ?? 0);
  const next: FlightState = {
    ...state,
    before: null,
    stageLosses: 0,
    hull,
    bet: 0,
    hullGained: log.prep === 'betting' ? hull - landed : 0,
    clockLeft: wound,
    partsCaught: state.partsCaught + (report?.partsCaught ?? 0),
    springEmpty: state.springEmpty || Boolean(report?.springEmpty),
    bargeHull: report?.bargeHull ?? 0,
    silentSec: state.silentSec + (report?.silentSec ?? 0),
    aliveSec: state.aliveSec + (report?.aliveSec ?? 0),
    beatsDodged: state.beatsDodged + (report?.beatsDodged ?? 0),
    acidFight: state.acidFight || Boolean(report?.acidOnly),
  };

  if (!isLast) {
    const ahead: FlightState = { ...next, status: 'ready', fight: state.fight + 1 };
    return { ...ahead, barrel: applyRule(ahead.barrel, getRule(ahead)) };
  }
  return {
    ...next,
    status: 'cleared',
    goldInReach: state.goldInReach && GOLD_GOALS[log.id](next, stats),
  };
}

const GOLD_GOALS: Record<FlightLogId, (end: FlightState, last: RunStats) => boolean> = {
  // Checked before every fight in `takeOff`.
  C10: () => true,
  C1: (_, last) => Boolean(last.bossFinishedByBounce),
  C7: (end) => end.hull >= 60,
  C5: (end) => end.bargeHull > 150,
  C2: (end) => end.clockLeft >= 15,
  C9: (end) => end.silentSec < end.aliveSec * 0.45,
  C11: (end) => end.beatsDodged >= 15,
  C4: (_, last) => (last.flight?.attacksCancelled ?? 0) >= 4,
  C3: (end) => end.acidFight,
  C6: (end) => end.hull >= 40,
  C8: (end) => end.partsCaught >= 9,
  C12: (end) => !end.springEmpty,
};
