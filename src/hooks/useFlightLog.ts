import { useCallback, useState } from 'react';
import {
  finishFight,
  getLog,
  startFlight,
  takeOff,
  type FlightState,
} from '../game/challenges/flight';
import type { FlightReward } from '../game/challenges/flightRecords';
import type { FlightLogId } from '../game/challenges/flightLogs';
import type { StartEncounterOptions } from '../game/engine';
import type { RunStats } from '../game/types';

interface UseFlightLogParams {
  /** Writes a finished attempt to the save. */
  onLand: (flight: FlightState) => FlightReward;
  onLaunch: (encounter: StartEncounterOptions) => void;
}

/** One flight log in progress. It lives beside the saved run and never touches it. */
export function useFlightLog({ onLand, onLaunch }: UseFlightLogParams) {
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

  /** Turning back once the plane has been up counts as a failed attempt. */
  const giveUp = useCallback(() => {
    if (flight && (flight.status === 'flying' || (flight.status === 'ready' && flight.fight > 0))) {
      onLand({ ...flight, status: 'lost' });
    }
  }, [flight, onLand]);

  const open = useCallback((id: FlightLogId, secondClass = false, attempt = 0) => {
    setReward(null);
    setFlight(startFlight(id, { secondClass, attempt }));
  }, []);

  const finish = useCallback(
    (stats: RunStats) => {
      if (!flight) return;
      const next = finishFight(flight, stats);
      setFlight(next);
      if (next.status === 'cleared' || next.status === 'lost') setReward(onLand(next));
    },
    [flight, onLand]
  );

  /** Back to the first fight. Logs with nothing to prepare go straight up; returns whether it did. */
  const restart = useCallback((): boolean => {
    if (!flight) return false;
    giveUp();
    setReward(null);
    const fresh = startFlight(flight.logId, {
      secondClass: flight.secondClass,
      plane: flight.plane,
      attempt: flight.swapped ? 0 : 1,
    });
    if (getLog(fresh).prep !== 'none') {
      setFlight(fresh);
      return false;
    }
    launch(fresh);
    return true;
  }, [flight, giveUp, launch]);

  const leave = useCallback(() => {
    giveUp();
    setFlight(null);
    setReward(null);
  }, [giveUp]);

  return { flight, reward, setFlight, open, launch, finish, restart, leave };
}
