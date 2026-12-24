/**
 * Encounter Threat Profile for Roguelike Sky Chart Nodes.
 */

import type { CombatEncounterConfig } from './types';

export type ThreatAxis = 'swarm' | 'sniper' | 'armored' | 'hazards' | 'boss';

export interface EncounterThreatProfile {
  weights: Record<ThreatAxis, number>;
  topThreats: ThreatAxis[];
}

export function getEncounterThreatProfile(
  enc: CombatEncounterConfig
): EncounterThreatProfile {
  const raw: Record<ThreatAxis, number> = {
    swarm: 0.28,
    sniper: 0.22,
    armored: 0.24,
    hazards: 0.16,
    boss: 0,
  };

  if (enc.isBossNode) {
    raw.boss = 0.52;
    raw.hazards = 0.24;
    raw.sniper = 0.12;
    raw.armored = 0.12;
    raw.swarm = 0.0;
  } else if (enc.isEliteNode) {
    raw.armored = 0.34;
    raw.sniper = 0.26;
    raw.hazards = 0.22;
    raw.swarm = 0.18;
  } else if (enc.nodeType === 'sky_event') {
    raw.hazards = 0.38;
    raw.swarm = 0.32;
    raw.sniper = 0.15;
    raw.armored = 0.15;
  }

  if (enc.act === 2) {
    raw.armored += 0.08;
    raw.hazards += 0.06;
  } else if (enc.act === 3) {
    raw.sniper += 0.08;
    raw.hazards += 0.1;
  }

  const total = Object.values(raw).reduce((a, b) => a + b, 0) || 1;
  const weights: Record<ThreatAxis, number> = {
    swarm: raw.swarm / total,
    sniper: raw.sniper / total,
    armored: raw.armored / total,
    hazards: raw.hazards / total,
    boss: raw.boss / total,
  };

  const topThreats = (Object.keys(weights) as ThreatAxis[])
    .filter((k) => weights[k] >= 0.18)
    .sort((a, b) => weights[b] - weights[a]);

  return { weights, topThreats };
}
