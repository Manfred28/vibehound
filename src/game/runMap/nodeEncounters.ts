/**
 * Combat Encounter & Wave Roster Builder for 3-Act Roguelike Nodes
 * (docs/MAP_ECONOMY_RULES.md, docs/ENEMY_RULES.md).
 */

import { STRAYS } from '../ascension';
import { AIRSPACE_FRONT_SPECS } from './routeFeatures';
import type { EnemyKind } from '../engineState';
import type {
  ActMap,
  AscensionLevel,
  CombatEncounterConfig,
  RunMapNode,
} from '../types';

export interface WaveRosterEntry {
  kind: EnemyKind;
  count: number;
  isElite?: boolean;
  isMiniboss?: boolean;
}

const ACT_ROSTERS: Record<1 | 2 | 3, [EnemyKind, EnemyKind, EnemyKind]> = {
  1: ['tabby_scout', 'calico_bomber', 'siamese_sniper'],
  2: ['magma_lynx', 'magma_tortie', 'magma_caracal'],
  3: ['void_sphynx', 'light_bastion_shorthair', 'light_oracle_birman'],
};

export function getRegularKindsForAct(
  act: 1 | 2 | 3
): [EnemyKind, EnemyKind, EnemyKind] {
  return ACT_ROSTERS[act];
}

export function buildCombatEncounter(
  actMap: ActMap,
  node: RunMapNode,
  ascension: AscensionLevel,
  bossHullMult = 1
): CombatEncounterConfig {
  const nodeType =
    node.type === 'boss' || node.type === 'elite' || node.type === 'sky_event'
      ? node.type
      : 'skirmish';

  if (nodeType === 'boss') {
    return {
      id: `enc_${node.id}`,
      nodeId: node.id,
      act: actMap.act,
      actNumber: actMap.act,
      biomeAct: actMap.biomeAct,
      nodeType: 'boss',
      title: actMap.bossName,
      subtitle: actMap.bossSubtitle,
      totalWaves: 1,
      isBossNode: true,
      isEliteNode: false,
      bossKind: actMap.bossKind,
      bossName: actMap.bossName,
      bossHullMult,
      ascension,
    };
  }

  if (nodeType === 'elite') {
    return {
      id: `enc_${node.id}`,
      nodeId: node.id,
      act: actMap.act,
      actNumber: actMap.act,
      biomeAct: actMap.biomeAct,
      nodeType: 'elite',
      title: `Act ${actMap.act} Ace Squadron`,
      subtitle: 'High-value elite wing guarding a Relic cache.',
      totalWaves: 3,
      isBossNode: false,
      isEliteNode: true,
      airspaceFront: node.airspaceFront,
      ascension,
    };
  }

  if (nodeType === 'sky_event') {
    return {
      id: `enc_${node.id}`,
      nodeId: node.id,
      act: actMap.act,
      actNumber: actMap.act,
      biomeAct: actMap.biomeAct,
      nodeType: 'sky_event',
      title: 'Sky Event Sortie',
      subtitle: 'Complete the aerial challenge to earn a Field Tune-Up.',
      totalWaves: 2,
      isBossNode: false,
      isEliteNode: false,
      skyEventModifier: node.skyEventModifier ?? 'hold_the_line',
      airspaceFront: node.airspaceFront,
      ascension,
    };
  }

  return {
    id: `enc_${node.id}`,
    nodeId: node.id,
    act: actMap.act,
    actNumber: actMap.act,
    biomeAct: actMap.biomeAct,
    nodeType: 'skirmish',
    title: `${actMap.title} · ${node.label}`,
    subtitle: 'Clear incoming cat squadrons for a 1-of-3 Module Draft.',
    totalWaves: 3,
    isBossNode: false,
    isEliteNode: false,
    skyEventModifier: node.skyEventModifier,
    skirmishIntel: node.skirmishIntel,
    airspaceFront: node.airspaceFront,
    ascension,
  };
}

/** Who flies in each wave. From Ascension 1 strays from another region join them. */
export function buildWaveRosterForEncounter(
  enc: CombatEncounterConfig,
  waveNum: number
): WaveRosterEntry[] {
  const roster = getActRoster(enc, waveNum);
  // One extra Elite per fight. An Elite stop gets it in its lightest wave.
  if (
    enc.airspaceFront &&
    AIRSPACE_FRONT_SPECS[enc.airspaceFront].addsEliteEscort &&
    waveNum === (enc.isEliteNode ? 1 : 2)
  ) {
    roster.push({ kind: getRegularKindsForAct(enc.act)[0], count: 1, isElite: true });
  }
  if (enc.ascension < 1 || enc.isBossNode || enc.flight) return roster;
  return [...roster, { kind: STRAYS[enc.act], count: waveNum === 1 ? 1 : 2 }];
}

function getActRoster(
  enc: CombatEncounterConfig,
  waveNum: number
): WaveRosterEntry[] {
  const [light, heavy, sniper] = getRegularKindsForAct(
    enc.flight?.rosterAct ?? enc.act
  );

  const planned = enc.flight?.waves?.[waveNum - 1];
  if (planned) {
    return [light, heavy, sniper].flatMap((kind, i) =>
      planned[i] > 0 ? [{ kind, count: planned[i] }] : []
    );
  }

  if (enc.isBossNode && enc.bossKind) {
    return [{ kind: enc.bossKind as EnemyKind, count: 1 }];
  }

  if (enc.isEliteNode) {
    if (waveNum === 1) {
      return [
        { kind: light, count: 3 },
        { kind: heavy, count: 1, isElite: true },
      ];
    }
    if (waveNum === 2) {
      return [
        { kind: sniper, count: 2 },
        { kind: light, count: 2 },
        { kind: sniper, count: 1, isElite: true },
      ];
    }
    return [
      { kind: heavy, count: 1, isMiniboss: true },
      { kind: light, count: 2 },
      { kind: sniper, count: 1 },
    ];
  }

  if (enc.nodeType === 'sky_event') {
    if (waveNum === 1) {
      return [
        { kind: light, count: 4 },
        { kind: heavy, count: 1 },
      ];
    }
    return [
      { kind: light, count: 3 },
      { kind: heavy, count: 1 },
      { kind: sniper, count: 2 },
    ];
  }

  // Standard Skirmish (3 snappy waves targeting 30-45s total clear)
  if (waveNum === 1) {
    return [
      { kind: light, count: 3 },
      { kind: heavy, count: 1 },
    ];
  }
  if (waveNum === 2) {
    return [
      { kind: light, count: 3 },
      { kind: sniper, count: 2 },
    ];
  }
  const armoredEscort = enc.skirmishIntel === 'armored_escort';
  return armoredEscort
    ? [
        { kind: heavy, count: 1, isElite: true },
        { kind: heavy, count: 1 },
        { kind: sniper, count: 1 },
        { kind: light, count: 2 },
      ]
    : [
        { kind: heavy, count: 2 },
        { kind: sniper, count: 1 },
        { kind: light, count: 2 },
      ];
}
