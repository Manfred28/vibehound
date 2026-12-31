/**
 * Combat Encounter & Wave Roster Builder for 3-Act Roguelike Nodes
 * (docs/MAP_ECONOMY_RULES.md, docs/ENEMY_RULES.md).
 */

import { getSquadRules, STRAYS } from '../ascension';
import { AIRSPACE_FRONT_SPECS } from './routeFeatures';
import type { EnemyKind } from '../engineState';
import type {
  ActMap,
  AscensionLevel,
  BossKindId,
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

/**
 * Bosses woken at the Post who bring their own cats to the whole act; the others fly with its usual
 * ones. `extraLight` evens out the difficulty: these light cats hit more or less often than usual.
 */
const BOSS_PACKS: Partial<
  Record<BossKindId, { kinds: [EnemyKind, EnemyKind, EnemyKind]; extraLight?: 1 | -1 }>
> = {
  boss_arachne: { kinds: ['spider_skitter', 'spider_weaver', 'spider_fang'], extraLight: 1 },
  boss_purrdition: { kinds: ['hell_imp', 'hell_gargoyle', 'hell_warlock'] },
  boss_nyx_void: { kinds: ['void_sphynx', 'void_eclipse', 'void_tuxedo'], extraLight: 1 },
  boss_maw_leviathan: {
    kinds: ['eldritch_mawcat', 'void_maine_coon', 'eldritch_ocular'],
    extraLight: -1,
  },
  boss_solarius_light: {
    kinds: ['light_seraph_ragdoll', 'light_bastion_shorthair', 'light_oracle_birman'],
    extraLight: 1,
  },
  boss_vault_king: {
    kinds: ['vault_munchkin', 'vault_persian', 'vault_korat'],
  },
  boss_rook: {
    kinds: ['card_partner', 'card_bouncer', 'card_dealer'],
    extraLight: 1,
  },
};

export function bringsOwnCats(boss: BossKindId): boolean {
  return boss in BOSS_PACKS;
}

/** Light, heavy and sniper cat of a fight. */
export function getRegularKinds(
  enc: Pick<CombatEncounterConfig, 'act' | 'actBossKind' | 'flight'>
): [EnemyKind, EnemyKind, EnemyKind] {
  if (enc.flight) return ACT_ROSTERS[enc.flight.rosterAct ?? enc.act];
  return (enc.actBossKind && BOSS_PACKS[enc.actBossKind]?.kinds) ?? ACT_ROSTERS[enc.act];
}

/**
 * Who may stray into an act: never a cat that already flies there, nor one outside `known`.
 * Left out, every cat is known.
 */
export function getStrayPool(
  enc: Pick<CombatEncounterConfig, 'act' | 'actBossKind'>,
  known?: ReadonlySet<EnemyKind>
): EnemyKind[] {
  const locals = getRegularKinds(enc);
  return STRAYS[enc.act].filter((kind) => !locals.includes(kind) && (!known || known.has(kind)));
}

export function buildCombatEncounter(
  actMap: ActMap,
  node: RunMapNode,
  ascension: AscensionLevel,
  bossHullMult = 1,
  chillMode = false
): CombatEncounterConfig {
  const effectiveAscension: AscensionLevel = chillMode ? 0 : ascension;
  const nodeType =
    node.type === 'boss' || node.type === 'elite' || node.type === 'sky_event'
      ? node.type
      : node.type === 'bazaar'
        ? 'sky_event'
        : 'skirmish';

  if (nodeType === 'boss') {
    return {
      id: `enc_${node.id}`,
      nodeId: node.id,
      act: actMap.act,
      actNumber: actMap.act,
      biomeAct: actMap.biomeAct,
      actBossKind: actMap.bossKind,
      nodeType: 'boss',
      title: actMap.bossName,
      subtitle: actMap.bossSubtitle,
      totalWaves: 1,
      isBossNode: true,
      isEliteNode: false,
      bossKind: actMap.bossKind,
      bossName: actMap.bossName,
      bossHullMult,
      ascension: effectiveAscension,
      ...(chillMode ? { chillMode: true } : {}),
    };
  }

  if (nodeType === 'elite') {
    return {
      id: `enc_${node.id}`,
      nodeId: node.id,
      act: actMap.act,
      actNumber: actMap.act,
      biomeAct: actMap.biomeAct,
      actBossKind: actMap.bossKind,
      nodeType: 'elite',
      title: `Act ${actMap.act} Ace Squadron`,
      subtitle: 'A squad of elite cats, guarding a relic.',
      totalWaves: 3,
      isBossNode: false,
      isEliteNode: true,
      airspaceFront: node.airspaceFront,
      strayKind: node.strayKind,
      ascension: effectiveAscension,
      ...(chillMode ? { chillMode: true } : {}),
    };
  }

  if (nodeType === 'sky_event') {
    const isBaron = node.type === 'bazaar';
    const modifier = isBaron ? 'treasure_cat' : (node.skyEventModifier ?? 'hold_the_line');
    const isDuel = modifier === 'rival_ace_duel';
    const isEscort = modifier === 'airship_escort';
    const isSlalom = modifier === 'stormfront_slalom';
    const isHold = modifier === 'hold_the_line';
    return {
      id: `enc_${node.id}`,
      nodeId: node.id,
      act: actMap.act,
      actNumber: actMap.act,
      biomeAct: actMap.biomeAct,
      actBossKind: actMap.bossKind,
      nodeType: 'sky_event',
      title: isBaron
        ? 'Gilded Baron'
        : isEscort
          ? 'Airship Escort'
          : isSlalom
            ? 'Stormfront Slalom'
            : isDuel
              ? 'Rival Ace Duel'
              : isHold
                ? 'Hold the Line'
                : 'Sky Event Sortie',
      subtitle: isBaron
        ? 'Shoot the Baron down before he gets away to open his Bazaar.'
        : isEscort
          ? 'Stay close to the postal airship and see it off to earn a Field Tune-Up.'
          : isSlalom
            ? 'Fly through the amber gates for speed and Scrip.'
            : isDuel
              ? 'Defeat the Rival Ace 1-on-1 to earn a Field Tune-Up.'
              : isHold
                ? 'Hold each shifting beacon ring across 5 waves to earn a Field Tune-Up.'
                : 'Survive all 5 waves to earn a Field Tune-Up.',
      totalWaves: isDuel ? 1 : isBaron ? 2 : 5,
      isBossNode: false,
      isEliteNode: false,
      skyEventModifier: modifier,
      airspaceFront: node.airspaceFront,
      strayKind: node.strayKind,
      ascension: effectiveAscension,
      ...(chillMode ? { chillMode: true } : {}),
    };
  }

  return {
    id: `enc_${node.id}`,
    nodeId: node.id,
    act: actMap.act,
    actNumber: actMap.act,
    biomeAct: actMap.biomeAct,
    actBossKind: actMap.bossKind,
    nodeType: 'skirmish',
    title: `${actMap.title} · ${node.label}`,
    subtitle:
      node.skirmishIntel === 'armored_escort'
        ? 'Every cat is an Elite. Win to get an upgraded module.'
        : 'Beat the cats to pick a module.',
    totalWaves: 3,
    isBossNode: false,
    isEliteNode: false,
    skyEventModifier: node.skyEventModifier,
    skirmishIntel: node.skirmishIntel,
    airspaceFront: node.airspaceFront,
    strayKind: node.strayKind,
    ascension: effectiveAscension,
    ...(chillMode ? { chillMode: true } : {}),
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
    roster.push({ kind: getRegularKinds(enc)[0], count: 1, isElite: true });
  }
  if (enc.actBossKind && !enc.isBossNode && !enc.flight) {
    const light = roster.find((r) => r.kind === getRegularKinds(enc)[0] && !r.isElite);
    if (light) light.count += BOSS_PACKS[enc.actBossKind]?.extraLight ?? 0;
  }
  if (
    !enc.isBossNode &&
    !enc.flight &&
    enc.skyEventModifier !== 'rival_ace_duel' &&
    enc.skirmishIntel !== 'armored_escort'
  ) {
    const extraLight = getSquadRules(enc.ascension, enc.act).extraLightCats;
    if (extraLight > 0) {
      const lightKind = getRegularKinds(enc)[0];
      const existing = roster.find((r) => r.kind === lightKind && !r.isElite && !r.isMiniboss);
      if (existing) existing.count += extraLight;
      else roster.push({ kind: lightKind, count: extraLight });
    }
  }
  if (
    enc.ascension < 1 ||
    enc.isBossNode ||
    enc.flight ||
    enc.skyEventModifier === 'rival_ace_duel' ||
    !enc.strayKind
  ) {
    return roster;
  }
  return [...roster, { kind: enc.strayKind, count: waveNum === 1 ? 1 : 2 }];
}

function getActRoster(
  enc: CombatEncounterConfig,
  waveNum: number
): WaveRosterEntry[] {
  const [light, heavy, sniper] = getRegularKinds(enc);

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
    if (enc.skyEventModifier === 'rival_ace_duel') {
      return [{ kind: sniper, count: 1, isMiniboss: true }];
    }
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
    if (waveNum === 3) {
      return [
        { kind: light, count: 2 },
        { kind: heavy, count: 2 },
        { kind: sniper, count: 1 },
      ];
    }
    if (waveNum === 4) {
      return [
        { kind: light, count: 3 },
        { kind: heavy, count: 1, isElite: true },
        { kind: sniper, count: 1 },
      ];
    }
    return [
      { kind: light, count: 2 },
      { kind: heavy, count: 1 },
      { kind: sniper, count: 2 },
      { kind: light, count: 1, isElite: true },
    ];
  }

  // An upgraded module is worth a hard fight: every cat in the escort is an Elite.
  if (enc.skirmishIntel === 'armored_escort') {
    const elites = (...kinds: EnemyKind[]) =>
      kinds.map((kind): WaveRosterEntry => ({ kind, count: 1, isElite: true }));
    if (waveNum === 1) return elites(light, heavy);
    if (waveNum === 2) return elites(light, sniper);
    return elites(heavy, light, sniper);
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
  return [
    { kind: heavy, count: 2 },
    { kind: sniper, count: 1 },
    { kind: light, count: 2 },
  ];
}
