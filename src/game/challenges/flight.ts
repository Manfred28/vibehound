/** One attempt at a flight log, from the first page to the stamp. Pure state, no React. */
import { compileBarrelPlan } from '../chainCompiler';
import type { StartEncounterOptions } from '../engine/stageStart';
import { compileFlatDefenseProfile } from '../flight/defense';
import { createModuleItem } from '../ordnance/moduleCatalog';
import type { BarrelState, RunStats } from '../types';
import { FLIGHT_LOGS, type FlightLog, type FlightLogId, type PlannedFight } from './flightLogs';
import { applyRule, checkSorting, getFiringBarrel, moveOnTray, type TrayPlace } from './sorting';

export type RookHand = 'weak' | 'even' | 'strong';
export type Bet = 0 | 10 | 20 | 30;

export const BETS: readonly Bet[] = [0, 10, 20, 30];
export const ROOK_HAND_DAMAGE: Record<RookHand, number> = { weak: 0.6, even: 1, strong: 1.4 };
const MAX_WINNINGS_HULL = 160;
const GOLD_TABLE_HULL = 60;

export const SECOND_CLASS_HULL = 40;

export interface FlightState {
  logId: FlightLogId;
  status: 'ready' | 'flying' | 'cleared' | 'lost';
  fight: number;
  hull: number;
  /** Hull the bar is drawn against. */
  fullHull: number;
  /** The tray is the barrel's reserve. */
  barrel: BarrelState;
  /** +40 hull after enough failed attempts. Cannot earn gold. */
  secondClass: boolean;
  goldInReach: boolean;
  /** Rook's three hands, in the order they come up. */
  hands: readonly RookHand[];
  bet: Bet;
  /** Hull repaired or won just before the fight that is ready now. */
  hullGained: number;
}

export const getLog = (state: FlightState): FlightLog => FLIGHT_LOGS[state.logId];
export const getFight = (state: FlightState): PlannedFight =>
  FLIGHT_LOGS[state.logId].fights[state.fight];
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
  opts: { secondClass?: boolean; rng?: () => number } = {}
): FlightState {
  const log = FLIGHT_LOGS[logId];
  const secondClass = Boolean(opts.secondClass) && log.level !== 'hard';
  const items = log.modules.map((id) => createModuleItem(id));
  const hull = log.hull + (secondClass ? SECOND_CLASS_HULL : 0);
  return {
    logId,
    status: 'ready',
    fight: 0,
    hull,
    fullHull: hull,
    barrel: {
      slotCount: log.slots,
      slots: items.slice(0, log.slots),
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
  };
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
  const firing = getFiringBarrel(state.barrel, getRule(state));
  const isBoss = fight.kind === 'boss';

  return {
    state: { ...state, status: 'flying', hull, goldInReach, hullGained: 0 },
    encounter: {
      planeId: 'terrier',
      currentHull: hull,
      castPlan: compileBarrelPlan(firing),
      defenseProfile: {
        ...compileFlatDefenseProfile('terrier', [], [], []),
        maxHull: Math.max(state.fullHull, hull),
      },
      relicIds: [],
      encounter: {
        id: `log_${log.id}_${state.fight + 1}`,
        nodeId: `log_${log.id}_${state.fight + 1}`,
        act: 1,
        actNumber: 1,
        biomeAct: 1,
        nodeType: fight.kind,
        title: fight.name,
        subtitle: log.title,
        totalWaves: isBoss ? 1 : (fight.rules?.waves?.length ?? 3),
        isBossNode: isBoss,
        isEliteNode: fight.kind === 'elite',
        bossKind: fight.boss?.kind,
        bossName: fight.boss?.name,
        bossHullMult: fight.boss?.hullMult,
        ascension: 0,
        flight: {
          seed: [...log.id].reduce((n, c) => n * 31 + c.charCodeAt(0), 7) * 10 + state.fight,
          ...fight.rules,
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
  if (stats.outcome === 'death') return { ...state, status: 'lost', hull: 0 };

  const log = getLog(state);
  const fight = getFight(state);
  const landed = Math.max(1, stats.remainingHull);
  const hull =
    log.prep === 'betting'
      ? Math.min(MAX_WINNINGS_HULL, landed + state.bet * 2)
      : Math.min(state.fullHull, landed + (fight.repairAfter ?? 0));
  const next: FlightState = { ...state, hull, bet: 0, hullGained: hull - landed };

  if (state.fight + 1 < log.fights.length) {
    const ahead: FlightState = { ...next, status: 'ready', fight: state.fight + 1 };
    return { ...ahead, barrel: applyRule(ahead.barrel, getRule(ahead)) };
  }
  const goldMet =
    log.id === 'C1'
      ? Boolean(stats.bossFinishedByBounce)
      : log.id === 'C7'
        ? hull >= GOLD_TABLE_HULL
        : true;
  return { ...next, status: 'cleared', goldInReach: state.goldInReach && goldMet };
}
