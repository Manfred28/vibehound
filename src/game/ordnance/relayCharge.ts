/**
 * On-Hit relay charge (docs/ORDNANCE_RULES.md, decision 0022).
 *
 * An On-Hit link fires its payload on every hit, at the power it has recharged since the last one.
 * Without this, a fast or many-pelleted carrier multiplies a heavy payload with no limit.
 */
import type { EngineWorldState } from '../engineState';
import type { TriggerBinding } from '../types';

/** A linked weapon recharges this many times faster than it could fire on its own. */
export const ON_HIT_RECHARGE_SPEED = 2;
/** Share of full power a payload keeps when it has not recharged at all. */
export const ON_HIT_MIN_POWER = 0.1;

export function onHitRechargeSec(payloadFireIntervalSec: number): number {
  return payloadFireIntervalSec / ON_HIT_RECHARGE_SPEED;
}

/** Spends the charge of an On-Hit link and returns the payload's power (0.1 to 1). Other triggers return 1. */
export function spendRelayCharge(world: EngineWorldState, trig: TriggerBinding): number {
  if (trig.event !== 'onHit') return 1;
  const now = world.totalTime;
  const lastFiredAt = world.onHitRelayFiredAt.get(trig.sourceSlotIndex);
  world.onHitRelayFiredAt.set(trig.sourceSlotIndex, now);
  if (lastFiredAt === undefined) return 1;
  const charge = (now - lastFiredAt) / onHitRechargeSec(trig.payload.fireIntervalSec);
  return Math.max(ON_HIT_MIN_POWER, Math.min(1, charge));
}
