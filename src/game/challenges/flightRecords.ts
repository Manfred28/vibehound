/** What the save keeps about flight logs, and what clearing one pays. */
import { getChartPage, getPageStatus } from '../meta/chartPages';
import { getFlightScene } from '../story/postStory';
import type { FlightRecord, MetaSaveState } from '../types';
import { retryStage, type FlightState } from './flight';
import { FLIGHT_LOGS, type FlightLevel, type FlightLogId } from './flightLogs';

const FIRST_CLEAR_POSTMARKS: Record<FlightLevel, number> = { easy: 4, medium: 6, hard: 10 };
export const GOLD_POSTMARKS = 3;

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

export interface FlightReward {
  /** The log's chart page was restored by this clear. */
  opensPage: boolean;
  firstClear: boolean;
  gold: boolean;
  postmarks: number;
}

/** Keeps the flight at the stage it has reached, or forgets it when there is nothing to keep. */
export function saveCheckpoint(meta: MetaSaveState, flight: FlightState): MetaSaveState {
  const { checkpoint: _, ...record } = getFlightRecord(meta, flight.logId);
  const underWay = flight.status === 'ready' && (flight.fight > 0 || flight.stageLosses > 0);
  return {
    ...meta,
    flightLogs: {
      ...meta.flightLogs,
      [flight.logId]: underWay ? { ...record, checkpoint: flight } : record,
    },
  };
}

/** Writes a cleared log or a lost stage to the save. Turning back in the air loses the stage. */
export function recordFlight(
  meta: MetaSaveState,
  flight: FlightState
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
  const kept = saveCheckpoint(meta, cleared ? flight : retryStage(flight)).flightLogs[id];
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
          ...kept,
          attempts: before.attempts + 1,
          fails: before.fails + (cleared ? 0 : 1),
          delivered: before.delivered || cleared,
          gold: before.gold || gold,
        },
      },
    },
  };
}
