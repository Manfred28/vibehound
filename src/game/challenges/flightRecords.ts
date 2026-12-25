/** What the save keeps about flight logs, and what clearing one pays. */
import { getChartPage, getPageStatus } from '../meta/chartPages';
import { getFlightScene } from '../story/postStory';
import type { FlightRecord, MetaSaveState } from '../types';
import type { FlightState } from './flight';
import { FLIGHT_LOGS, type FlightLevel, type FlightLogId } from './flightLogs';

const FIRST_CLEAR_POSTMARKS: Record<FlightLevel, number> = { easy: 4, medium: 6, hard: 10 };
export const GOLD_POSTMARKS = 3;
const FAILS_UNTIL_SECOND_CLASS = 5;

const NO_RECORD: FlightRecord = { attempts: 0, fails: 0, delivered: false, gold: false };

export const getFlightRecord = (meta: MetaSaveState, id: FlightLogId): FlightRecord =>
  meta.flightLogs[id] ?? NO_RECORD;

export const getClearReward = (id: FlightLogId): number =>
  FIRST_CLEAR_POSTMARKS[FLIGHT_LOGS[id].level];

/** A log can be flown as soon as its chart page is in sight, and again for as long as you like. */
export function isFlightOpen(meta: MetaSaveState, id: FlightLogId): boolean {
  const page = getChartPage(id);
  if (!page) return false;
  const { state } = getPageStatus(page, meta);
  return state === 'open' || state === 'restored';
}

export function offersSecondClass(meta: MetaSaveState, id: FlightLogId): boolean {
  const record = getFlightRecord(meta, id);
  return (
    FLIGHT_LOGS[id].level !== 'hard' &&
    !record.delivered &&
    record.fails >= FAILS_UNTIL_SECOND_CLASS
  );
}

export interface FlightReward {
  /** The log's chart page was restored by this clear. */
  opensPage: boolean;
  firstClear: boolean;
  gold: boolean;
  postmarks: number;
}

/** Writes a finished attempt to the save. Giving up in the air counts as a failed one. */
export function recordFlight(
  meta: MetaSaveState,
  flight: Pick<FlightState, 'logId' | 'status' | 'goldInReach'>
): { nextMeta: MetaSaveState; reward: FlightReward } {
  const id = flight.logId;
  const before = getFlightRecord(meta, id);
  const cleared = flight.status === 'cleared';
  const gold = cleared && flight.goldInReach;
  const reward: FlightReward = {
    opensPage: cleared && !meta.restoredPages.includes(id),
    firstClear: cleared && !before.delivered,
    gold,
    postmarks:
      (cleared && !before.delivered ? getClearReward(id) : 0) +
      (gold && !before.gold ? GOLD_POSTMARKS : 0),
  };
  return {
    reward,
    nextMeta: {
      ...meta,
      postmarks: meta.postmarks + reward.postmarks,
      restoredPages: reward.opensPage ? [...meta.restoredPages, id] : meta.restoredPages,
      playedBeats: reward.firstClear
        ? [...new Set([...meta.playedBeats, ...getFlightScene(id, meta).beats])]
        : meta.playedBeats,
      flightLogs: {
        ...meta.flightLogs,
        [id]: {
          attempts: before.attempts + 1,
          fails: before.fails + (cleared ? 0 : 1),
          delivered: before.delivered || cleared,
          gold: before.gold || gold,
        },
      },
    },
  };
}
