/**
 * Relay charge of On-Hit, On-Expire, In-Flight and Orbit links (docs/ORDNANCE_RULES.md, decisions 0022,
 * 0026 and 0030).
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

export function relayRechargeSec(payloadFireIntervalSec: number): number {
  return payloadFireIntervalSec / RELAY_RECHARGE_SPEED;
}

export type RechargingTrigger = Extract<TriggerType, 'on_hit' | 'on_expire' | 'in_flight' | 'orbit'>;

/** Links that share one recharge between shots. The other triggers need a crit, kill, bounce or ice first. */
export function isRechargingTrigger(type: TriggerType): type is RechargingTrigger {
  return type === 'on_hit' || type === 'on_expire' || type === 'in_flight' || type === 'orbit';
}

/** Spends the charge of a recharging link and returns the payload's power (0.1 to 1). Other triggers return 1. */
export function spendRelayCharge(world: EngineWorldState, trig: TriggerBinding): number {
  if (!isRechargingTrigger(trig.type)) return 1;
  const now = world.totalTime;
  const lastFiredAt = world.relayFiredAt.get(trig.sourceSlotIndex);
  world.relayFiredAt.set(trig.sourceSlotIndex, now);
  if (lastFiredAt === undefined) return 1;
  const charge = (now - lastFiredAt) / relayRechargeSec(trig.payload.fireIntervalSec);
  return Math.max(RELAY_MIN_POWER, Math.min(1, charge));
}
