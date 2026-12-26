/** Draw scale and opacity of a payload at `power` (0.1 to 1): weak ones shrink and fade but stay visible. */
export function payloadDrawStrength(power: number): number {
  return power >= 1 ? 1 : 0.4 + 0.6 * power;
}
