/**
 * 3-Act Branching Sky Chart Generator (docs/MAP_ECONOMY_RULES.md).
 *
 * Guarantees:
 * - Row 0 is always Skirmish; final row is always Act Boss; penultimate row includes Field Hangar
 * - Every node has >= 1 outgoing path (except Boss) and >= 1 incoming path (except Row 0)
 * - No back-to-back Elite -> Elite or Bazaar -> Bazaar edges (including orphan donor edges)
 */

import type {
  AscensionLevel,
  ActMap,
  BossKindId,
  RunMapGraph,
  RunMapNode,
  RunNodeType,
  WaveModifierId,
} from '../types';

export function createSeededRng(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface BossEntry {
  kind: BossKindId;
  name: string;
  subtitle: string;
}

export const ACT_BOSS_POOLS: Record<1 | 2 | 3, readonly BossEntry[]> = {
  1: [
    { kind: 'boss_zeppelin', name: 'Baron von Whiskers', subtitle: 'Brass Dreadnought' },
    { kind: 'boss_rook', name: 'The Iron Rook', subtitle: 'Ace Interceptor' },
    { kind: 'boss_arachne', name: 'Lady Arachne', subtitle: 'Silk-Rigged Weaver' },
  ],
  2: [
    { kind: 'boss_ignis', name: 'Baron Ignis', subtitle: 'Molten Foundry Sovereign' },
    { kind: 'boss_purrdition', name: 'Arch-Inquisitor Purrdition', subtitle: 'Ashen Sanctum Bell-Keeper' },
    { kind: 'boss_vault_king', name: 'The Vault King', subtitle: 'Gilded Bullion Cruiser' },
  ],
  3: [
    { kind: 'boss_nyx_void', name: 'Arch-Baroness Nyx', subtitle: 'Abyssal Eclipse Weaver' },
    { kind: 'boss_maw_leviathan', name: 'Charybdis, the Maw', subtitle: 'Trench Leviathan' },
    { kind: 'boss_solarius_light', name: 'Arch-Seraph Solarius', subtitle: 'Solar Crown Sovereign' },
  ],
};

const ACT_META: Record<
  1 | 2 | 3,
  { title: string; subtitle: string; biomeAct: 1 | 2 | 3 | 4; rows: number }
> = {
  1: {
    title: 'Act I · Twilight Frontier',
    subtitle: 'Brass clouds and rival cat patrols.',
    biomeAct: 1,
    rows: 5,
  },
  2: {
    title: 'Act II · Cinder & Crucible',
    subtitle: 'Volcanic thermals and armored cat squadrons.',
    biomeAct: 3,
    rows: 6,
  },
  3: {
    title: 'Act III · The Solar Crown',
    subtitle: 'High-altitude sanctum of the Void and Sun.',
    biomeAct: 4,
    rows: 6,
  },
};

const SKY_EVENT_POOL: readonly WaveModifierId[] = [
  'hold_the_line',
  'treasure_cat',
  'flak_barrage',
  'high_altitude_crosswind',
];

function labelForNodeType(type: RunNodeType, bossName?: string): string {
  switch (type) {
    case 'skirmish':
      return 'Dogfight Skirmish';
    case 'elite':
      return 'Ace Squadron Elite';
    case 'sky_event':
      return 'Sky Event';
    case 'bazaar':
      return 'Sky Bazaar';
    case 'hangar':
      return 'Field Hangar';
    case 'boss':
      return bossName ?? 'Act Boss';
  }
}

function pickMiddleNodeType(row: number, rows: number, rng: () => number): RunNodeType {
  if (row === 1) {
    const r = rng();
    if (r < 0.55) return 'skirmish';
    if (r < 0.8) return 'sky_event';
    return 'bazaar';
  }
  if (row === rows - 2) {
    // Penultimate row favors Hangars & Bazaars before Boss
    const r = rng();
    if (r < 0.55) return 'hangar';
    if (r < 0.8) return 'bazaar';
    return 'skirmish';
  }
  const r = rng();
  if (r < 0.34) return 'skirmish';
  if (r < 0.56) return 'elite';
  if (r < 0.74) return 'sky_event';
  if (r < 0.88) return 'bazaar';
  return 'hangar';
}

/** Which bosses each act may roll. Acts left out use the full pool. */
export type BossPools = Partial<Record<1 | 2 | 3, readonly BossKindId[]>>;

function generateActMap(act: 1 | 2 | 3, rng: () => number, bossPools: BossPools): ActMap {
  const meta = ACT_META[act];
  const allowed = bossPools[act];
  const bossPool = allowed
    ? ACT_BOSS_POOLS[act].filter((b) => allowed.includes(b.kind))
    : ACT_BOSS_POOLS[act];
  const boss = bossPool[Math.floor(rng() * bossPool.length)];
  const rows = meta.rows;
  const nodesByRow: RunMapNode[][] = [];
  const allNodes: RunMapNode[] = [];

  for (let r = 0; r < rows; r += 1) {
    const isFirst = r === 0;
    const isBoss = r === rows - 1;
    const cols = isBoss ? 1 : isFirst ? 3 : rng() < 0.5 ? 3 : 2;
    const rowNodes: RunMapNode[] = [];

    for (let c = 0; c < cols; c += 1) {
      let type: RunNodeType = isBoss
        ? 'boss'
        : isFirst
          ? 'skirmish'
          : pickMiddleNodeType(r, rows, rng);

      // Guarantee at least one Field Hangar on the penultimate row
      if (r === rows - 2 && c === 0) {
        type = 'hangar';
      }
      // Guarantee at least one Ace Elite in middle rows
      if (r === 2 && c === cols - 1 && type !== 'elite') {
        type = 'elite';
      }

      const xNorm = cols === 1 ? 0.5 : (c + 0.5) / cols;
      const skyEventModifier =
        type === 'sky_event'
          ? SKY_EVENT_POOL[Math.floor(rng() * SKY_EVENT_POOL.length)]
          : undefined;

      const node: RunMapNode = {
        id: `a${act}_r${r}_c${c}`,
        act,
        row: r,
        col: c,
        xNorm,
        type,
        label: labelForNodeType(type, isBoss ? boss.name : undefined),
        nextIds: [],
        visited: false,
        cleared: false,
        skyEventModifier,
      };
      rowNodes.push(node);
      allNodes.push(node);
    }

    nodesByRow.push(rowNodes);
  }

  // Wire forward edges cleanly without crossed chaos
  for (let r = 0; r < rows - 1; r += 1) {
    const curr = nodesByRow[r];
    const next = nodesByRow[r + 1];

    if (next.length === 1) {
      for (const n of curr) {
        n.nextIds.push(next[0].id);
      }
      continue;
    }

    const incoming = new Set<string>();
    for (let i = 0; i < curr.length; i += 1) {
      const node = curr[i];
      const mapped = Math.round((i / Math.max(1, curr.length - 1)) * (next.length - 1));
      const candidates = new Set<number>([mapped]);
      if (mapped > 0 && rng() < 0.45) candidates.add(mapped - 1);
      if (mapped < next.length - 1 && rng() < 0.45) candidates.add(mapped + 1);

      for (const targetIdx of candidates) {
        const target = next[targetIdx];
        if (!target) continue;
        if (
          (node.type === 'elite' && target.type === 'elite') ||
          (node.type === 'bazaar' && target.type === 'bazaar')
        ) {
          target.type = 'skirmish';
          target.label = labelForNodeType('skirmish');
        }
        node.nextIds.push(target.id);
        incoming.add(target.id);
      }
    }

    // Guarantee every node in next row is reachable without violating back-to-back rule
    for (let j = 0; j < next.length; j += 1) {
      const target = next[j];
      if (!incoming.has(target.id)) {
        const donorIdx = Math.min(
          curr.length - 1,
          Math.round((j / Math.max(1, next.length - 1)) * (curr.length - 1))
        );
        const donor = curr[donorIdx];
        if (donor && !donor.nextIds.includes(target.id)) {
          if (
            (donor.type === 'elite' && target.type === 'elite') ||
            (donor.type === 'bazaar' && target.type === 'bazaar')
          ) {
            target.type = 'skirmish';
            target.label = labelForNodeType('skirmish');
          }
          donor.nextIds.push(target.id);
        }
      }
    }
  }

  return {
    act,
    title: meta.title,
    subtitle: meta.subtitle,
    biomeAct: meta.biomeAct,
    bossKind: boss.kind,
    bossName: boss.name,
    bossSubtitle: boss.subtitle,
    rows,
    nodes: allNodes,
  };
}

/** Ranks 3 and 4 change stops on a finished map, so every rank flies the same routes. */
function applyRank(actMap: ActMap, seed: number, rank: AscensionLevel): ActMap {
  const { nodes, rows, act } = actMap;
  if (rank >= 4) {
    // The hangar before the boss always stays open.
    const spare = nodes.find((n) => n.type === 'hangar' && !(n.row === rows - 2 && n.col === 0));
    if (spare) Object.assign(spare, { type: 'skirmish', label: labelForNodeType('skirmish') });
  }
  if (rank >= 3) {
    const rng = createSeededRng(seed + act * 7919);
    const skirmishes = nodes.filter((n) => n.type === 'skirmish');
    const later = skirmishes.filter((n) => n.row > 0);
    const pool = later.length > 0 ? later : skirmishes;
    const stop = pool[Math.floor(rng() * pool.length)];
    stop.skyEventModifier = rng() < 0.5 ? 'flak_barrage' : 'high_altitude_crosswind';
  }
  return actMap;
}

export function generateRunMap(
  seed: number,
  bossPools: BossPools = {},
  rank: AscensionLevel = 0
): RunMapGraph {
  const rng = createSeededRng(seed);
  return {
    seed,
    acts: [
      applyRank(generateActMap(1, rng, bossPools), seed, rank),
      applyRank(generateActMap(2, rng, bossPools), seed, rank),
      applyRank(generateActMap(3, rng, bossPools), seed, rank),
    ],
  };
}

export function getActMap(map: RunMapGraph, act: 1 | 2 | 3): ActMap {
  return map.acts[act - 1];
}

/** The stop the player entered but left before finishing (quit mid-fight), if any. */
export function getUnfinishedNode(
  actMap: ActMap,
  currentNodeId: string | null
): RunMapNode | null {
  const current = actMap.nodes.find((n) => n.id === currentNodeId);
  return current && current.visited && !current.cleared ? current : null;
}

export function getReachableNodeIds(
  actMap: ActMap,
  currentNodeId: string | null
): Set<string> {
  if (!currentNodeId) {
    return new Set(actMap.nodes.filter((n) => n.row === 0).map((n) => n.id));
  }
  const current = actMap.nodes.find((n) => n.id === currentNodeId);
  if (!current) return new Set();
  // Quitting mid-fight must not skip the fight: it has to be finished first.
  if (getUnfinishedNode(actMap, currentNodeId)) return new Set([current.id]);
  return new Set(current.nextIds);
}
