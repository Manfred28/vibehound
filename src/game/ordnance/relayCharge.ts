/**
 * Relay charge of every link but On-Crit and On-Kill (docs/ORDNANCE_RULES.md, decisions 0022, 0026, 0030
 * and 0056).
 *
 * Shots that do not pierce expire on the hit, so these links fire at the carrier's pace. They fire their
 * payload every time, at the power it has recharged since the last one.
 * Without this, a fast or many-pelleted carrier multiplies a heavy payload with no limit.
 */
import type { EngineWorldState } from '../engineState';
import type { TriggerBinding, TriggerType } from '../types';

/** A linked weapon recharges this many times faster than it could fire on its own. */
export const RELAY_RECHARGE_SPEED = 2;
/** Share of full power a payload keeps when it has not recharged at all. */
export const RELAY_MIN_POWER = 0.1;
/** Floor for On-Bounce links so small bounce builds stay punchy while infinite chains are bounded. */
export const ON_BOUNCE_MIN_POWER = 0.2;

/** Higher, since ice only lasts a moment and a frost build has nothing else to fire with. */
export const ON_SHATTER_MIN_POWER = 0.35;

export function relayRechargeSec(payloadFireIntervalSec: number): number {
  return payloadFireIntervalSec / RELAY_RECHARGE_SPEED;
}

export function relayMinPower(type: TriggerType): number {
  if (type === 'on_shatter') return ON_SHATTER_MIN_POWER;
  return type === 'on_bounce' ? ON_BOUNCE_MIN_POWER : RELAY_MIN_POWER;
}

export type RechargingTrigger = Extract<
  TriggerType,
  'on_hit' | 'on_expire' | 'in_flight' | 'orbit' | 'on_bounce' | 'on_shatter'
>;

/** Links that share one recharge between shots. The other triggers need a crit or a kill first. */
export function isRechargingTrigger(type: TriggerType): type is RechargingTrigger {
  return (
    type === 'on_hit' ||
    type === 'on_expire' ||
    type === 'in_flight' ||
    type === 'orbit' ||
    type === 'on_bounce' ||
    type === 'on_shatter'
  );
}

/** Spends the charge of a recharging link and returns the payload's power (floor to 1). Other triggers return 1. */
export function spendRelayCharge(world: EngineWorldState, trig: TriggerBinding): number {
  if (trig.openCircuitPower !== undefined) return trig.openCircuitPower;
  if (!isRechargingTrigger(trig.type)) return 1;
  const now = world.totalTime;
  const key = trig.payload.sourceSlotIndex;
  const lastFiredAt = world.relayFiredAt.get(key);
  world.relayFiredAt.set(key, now);
  if (lastFiredAt === undefined) return 1;
  const charge = (now - lastFiredAt) / relayRechargeSec(trig.payload.fireIntervalSec);
  return Math.max(relayMinPower(trig.type), Math.min(1, charge));
}
