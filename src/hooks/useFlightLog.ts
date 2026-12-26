import { useCallback, useState } from 'react';
import {
  finishFight,
  getLog,
  retryStage,
  startFlight,
  takeOff,
  type FlightState,
} from '../game/challenges/flight';
import type { FlightReward } from '../game/challenges/flightRecords';
import type { FlightLogId } from '../game/challenges/flightLogs';
import type { StartEncounterOptions } from '../game/engine';
import type { FlightRecord, RunStats } from '../game/types';

interface UseFlightLogParams {
  /** Writes a cleared log or a lost stage to the save. */
  onLand: (flight: FlightState) => FlightReward;
  /** Keeps a flight that is still under way. */
  onCheckpoint: (flight: FlightState) => void;
  onLaunch: (encounter: StartEncounterOptions) => void;
}

/** One flight log in progress. It lives beside the saved run and never touches it. */
export function useFlightLog({ onLand, onCheckpoint, onLaunch }: UseFlightLogParams) {
  const [flight, setFlight] = useState<FlightState | null>(null);
  const [reward, setReward] = useState<FlightReward | null>(null);

  const launch = useCallback(
    (from: FlightState) => {
      const next = takeOff(from);
      if (!next) return;
      setFlight(next.state);
      onLaunch(next.encounter);
    },
    [onLaunch]
  );

  /** Goes on from the last stage reached, if the log was left half flown. */
  const open = useCallback((id: FlightLogId, record?: FlightRecord) => {
    setReward(null);
    setFlight(record?.checkpoint ?? startFlight(id, { attempt: record?.attempts }));
  }, []);

  const finish = useCallback(
    (stats: RunStats) => {
      if (!flight) return;
      const next = finishFight(flight, stats);
      setFlight(next);
      if (next.status === 'ready') onCheckpoint(next);
      else setReward(onLand(next));
    },
    [flight, onLand, onCheckpoint]
  );

  /** The stage again. Logs with nothing to prepare go straight up; returns whether it did. */
  const retry = useCallback((): boolean => {
    if (!flight) return false;
    if (flight.status === 'flying') onLand({ ...flight, status: 'lost' });
    setReward(null);
    const again = retryStage(flight);
    if (getLog(again).prep !== 'none') {
      setFlight(again);
      return false;
    }
    launch(again);
    return true;
  }, [flight, onLand, launch]);

  /** From the first stage, with gold in reach again. */
  const startOver = useCallback(() => {
    if (!flight) return;
    const fresh = startFlight(flight.logId, { plane: flight.plane, attempt: flight.swapped ? 0 : 1 });
    onCheckpoint(fresh);
    setReward(null);
    setFlight(fresh);
  }, [flight, onCheckpoint]);

  /** Between stages nothing is lost. In the air, the stage is. */
  const leave = useCallback(() => {
    if (flight?.status === 'flying') onLand({ ...flight, status: 'lost' });
    else if (flight?.status === 'ready') onCheckpoint(flight);
    setFlight(null);
    setReward(null);
  }, [flight, onLand, onCheckpoint]);

  return { flight, reward, setFlight, open, launch, finish, retry, startOver, leave };
}
