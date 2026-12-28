/**
 * Which guns the flight modules work on (ORD-R10: a module does something, or says it doesn't).
 */
import { MODULE_BLUEPRINTS } from './moduleCatalog';
import type { ModuleArchetypeId } from '../types';

/** Rare guns that stay out and are fed by every cast (`livingWeapons.ts`). They shoot no bullets. */
const LIVING_GUNS: ReadonlySet<ModuleArchetypeId> = new Set(['cryo_spire', 'big_mine', 'queen_wasp']);
/** Drawn or dropped in place: there is no shot in the air. */
const NO_FLYING_SHOT: ReadonlySet<ModuleArchetypeId> = new Set([
  'prism_beam',
  'siren_torpedo',
  ...LIVING_GUNS,
]);
/** Pincers fly a fixed path to their clap. */
const CANNOT_ORBIT: ReadonlySet<ModuleArchetypeId> = new Set([...NO_FLYING_SHOT, 'glacial_pincer']);
/** These end by going off or lingering, so there is nothing to come back. */
const CANNOT_RETURN: ReadonlySet<ModuleArchetypeId> = new Set([
  ...CANNOT_ORBIT,
  'chaff_canister',
  'clockwork_mine',
  'gravity_vortex',
  'ball_lightning',
]);

/** These only change how a shot flies or what it does after a hit. */
const NEEDS_BULLET: ReadonlySet<ModuleArchetypeId> = new Set([
  'homing_vane',
  'ricochet_fins',
  'pierce_choke',
]);

export const isLivingGun = (gun: string): boolean => LIVING_GUNS.has(gun as ModuleArchetypeId);
export const hasFlyingShot = (gun: ModuleArchetypeId): boolean => !NO_FLYING_SHOT.has(gun);
export const canOrbit = (gun: ModuleArchetypeId): boolean => !CANNOT_ORBIT.has(gun);
export const canReturn = (gun: ModuleArchetypeId): boolean => !CANNOT_RETURN.has(gun);
export const isLinkModule = (id: ModuleArchetypeId): boolean => Boolean(MODULE_BLUEPRINTS[id]?.link);

/** Whether a modifier has any effect on the gun it is attached to. */
export function modifierFitsGun(modifier: ModuleArchetypeId, gun: ModuleArchetypeId): boolean {
  if (modifier === 'orbit_gimbal') return canOrbit(gun);
  if (modifier === 'boomerang_vane') return canReturn(gun);
  if (NEEDS_BULLET.has(modifier)) return !isLivingGun(gun);
  return true;
}

/** Whether a gun can ever set off this trigger. */
export function triggerFitsGun(trigger: ModuleArchetypeId, gun: ModuleArchetypeId): boolean {
  if (trigger === 'in_flight_trigger') return hasFlyingShot(gun);
  if (trigger === 'on_bounce_trigger') return !isLivingGun(gun);
  // The spire melts and the mine blows up, but the Queen never leaves.
  if (trigger === 'on_expire_trigger') return gun !== 'queen_wasp';
  return true;
}

/** Whether a modifier/link card can work in a gap with `hasCarrierBefore` and `hasGunAfter`. */
export function modifierFitsGap(
  modifier: ModuleArchetypeId,
  hasCarrierBefore: boolean,
  hasGunAfter: boolean
): boolean {
  if (isLinkModule(modifier)) return hasCarrierBefore && hasGunAfter;
  return hasGunAfter;
}
