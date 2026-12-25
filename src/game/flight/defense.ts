/**
 * Flat Brotato-Style Defense Compiler (docs/FLIGHT_RULES.md).
 */

import { getStarterPlane } from '../airframes/starterPlanes';
import type {
  AirframeTweakId,
  FlatDefenseProfile,
  RelicId,
  RetrofitId,
  RunState,
  StarterPlaneId,
} from '../types';
import { BASE_DASH_DURATION_SEC, BASE_DASH_SPEED } from './barrelRoll';

export const POST_HIT_INVULN_SEC = 0.55;
export const BASE_HULL_HP = 100;

export function compileFlatDefenseProfile(
  planeId: StarterPlaneId,
  relicIds: readonly RelicId[],
  tweaks: readonly AirframeTweakId[],
  retrofits: readonly RetrofitId[],
  elitesSlain = 0
): FlatDefenseProfile {
  const plane = getStarterPlane(planeId);
  const relics = new Set(relicIds);

  let maxHull = plane.maxHull;
  let startShield = 0;
  let flatDamageReduction = 0;
  let moveSpeedMult = plane.speedMult;
  let dashCharges = plane.dashCharges;
  let dashCooldownSec = plane.dashCooldownSec;
  let spreadReductionMult = 1.0;
  let pickupMagnetRadius = 115;

  if (relics.has('riveted_cowling')) startShield += 12;
  if (relics.has('brass_bulkhead')) {
    maxHull += 25;
    startShield += 15;
  }
  if (relics.has('gilded_plating')) flatDamageReduction += 3;
  if (relics.has('aerobatic_reserve')) dashCharges += 1;
  if (relics.has('gyro_stabilizer')) moveSpeedMult += 0.1;
  if (relics.has('windshear_magnet')) pickupMagnetRadius += 85;
  if (relics.has('field_canteen')) maxHull += 15;
  if (relics.has('warrant_hunter') && elitesSlain > 0) {
    maxHull += elitesSlain * 5;
  }

  for (const tweak of tweaks) {
    if (tweak === 'reinforced_bulkhead') maxHull += 15;
    if (tweak === 'trimmed_ailerons') dashCooldownSec -= 0.15;
    if (tweak === 'tightened_choke') spreadReductionMult *= 0.8;
  }

  if (retrofits.includes('overclocked_barrel')) {
    maxHull = Math.max(40, maxHull - 15);
  }

  dashCooldownSec = Math.max(0.45, Number(dashCooldownSec.toFixed(2)));

  return {
    maxHull: Math.round(maxHull),
    startShield: Math.round(startShield),
    flatDamageReduction,
    moveSpeedMult,
    dashCharges,
    dashCooldownSec,
    dashDurationSec: BASE_DASH_DURATION_SEC,
    dashSpeed: BASE_DASH_SPEED,
    heavyRoll: plane.heavyRoll,
    spreadReductionMult,
    pickupMagnetRadius,
  };
}

/** A run's defence, with the permanent hull bought at the Winghound Post. */
export function compileRunDefense(
  run: Pick<RunState, 'planeId' | 'relicIds' | 'airframeTweaks' | 'barrel' | 'elitesSlain' | 'bonusHull'>
): FlatDefenseProfile {
  const def = compileFlatDefenseProfile(
    run.planeId,
    run.relicIds,
    run.airframeTweaks,
    run.barrel.retrofits,
    run.elitesSlain
  );
  return { ...def, maxHull: def.maxHull + run.bonusHull };
}
