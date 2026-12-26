/**
 * Which guns the flight modules work on (ORD-R10: a module does something, or says it doesn't).
 */
import type { ModuleArchetypeId } from '../types';

/** Drawn or dropped in place: there is no shot in the air. */
const NO_FLYING_SHOT: ReadonlySet<ModuleArchetypeId> = new Set(['prism_beam', 'siren_torpedo']);
/** Pincers fly a fixed path to their clap, and Chaff would become a standing bullet shield (ORD-R2). */
const CANNOT_ORBIT: ReadonlySet<ModuleArchetypeId> = new Set([
  ...NO_FLYING_SHOT,
  'glacial_pincer',
  'chaff_canister',
]);
/** These end by going off or lingering, so there is nothing to come back. */
const CANNOT_RETURN: ReadonlySet<ModuleArchetypeId> = new Set([
  ...CANNOT_ORBIT,
  'clockwork_mine',
  'gravity_vortex',
  'ball_lightning',
]);

export const hasFlyingShot = (gun: ModuleArchetypeId): boolean => !NO_FLYING_SHOT.has(gun);
export const canOrbit = (gun: ModuleArchetypeId): boolean => !CANNOT_ORBIT.has(gun);
export const canReturn = (gun: ModuleArchetypeId): boolean => !CANNOT_RETURN.has(gun);

/** Whether a modifier has any effect on the gun it is attached to. */
export function modifierFitsGun(modifier: ModuleArchetypeId, gun: ModuleArchetypeId): boolean {
  if (modifier === 'orbit_gimbal') return canOrbit(gun);
  if (modifier === 'boomerang_vane') return canReturn(gun);
  return true;
}
