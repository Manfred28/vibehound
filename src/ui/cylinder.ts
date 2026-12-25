/**
 * Angle that brings `slot` under the firing pin, always turning the same way round, so the
 * cylinder never spins backwards when the chain loops to its first chamber.
 */
export function nextCylinderAngle(current: number, slot: number, slotCount: number): number {
  const target = -(slot / Math.max(1, slotCount)) * 360;
  const turn = (((current - target) % 360) + 360) % 360;
  // Swallow float noise that would otherwise read as a full extra turn.
  return turn < 1e-6 || turn > 360 - 1e-6 ? current : current - turn;
}
