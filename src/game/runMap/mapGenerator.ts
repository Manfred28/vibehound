/**
 * 3-Act Branching Sky Chart Generator (docs/MAP_ECONOMY_RULES.md).
 *
 * Guarantees:
 * - Row 0 is always Skirmish; final row is always Act Boss; penultimate row includes Field Hangar
 * - Every node has >= 1 outgoing path (except Boss) and >= 1 incoming path (except Row 0)
 * - No back-to-back Elite -> Elite or Bazaar -> Bazaar edges (including orphan donor edges)
 */

import type { EnemyKind } from '../engineState';
import type {
  AscensionLevel,
  ActMap,
  AirspaceFrontId,
  BossKindId,
  RunMapGraph,
  RunMapNode,
  RunNodeType,
  SkirmishIntelId,
  WaveModifierId,
} from '../types';
import { sampleWithoutRepeats } from '../random';
import { getRegularKinds, getStrayPool } from './nodeEncounters';
import { SKIRMISH_INTEL_SPECS } from './routeFeatures';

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
    { kind: 'boss_rook', name: 'Rook Calloway', subtitle: 'The Sable Lurcher' },
    { kind: 'boss_arachne', name: 'Lady Arachne', subtitle: 'Silk-Rigged Weaver' },
  ],
  2: [
    { kind: 'boss_ignis', name: 'Ignis von Vulcan', subtitle: 'Foundry Master' },
    { kind: 'boss_purrdition', name: 'Lord Purrdition', subtitle: 'The Crimson Sovereign' },
    { kind: 'boss_vault_king', name: 'The Vault King', subtitle: 'Grand Sovereign Bullion' },
  ],
  3: [
    { kind: 'boss_nyx_void', name: 'Arch-Baroness Nyx', subtitle: 'Eclipse Cartographer' },
    { kind: 'boss_maw_leviathan', name: 'Charybdis, the Maw', subtitle: 'Trench Leviathan' },
    { kind: 'boss_solarius_light', name: 'Arch-Seraph Solarius', subtitle: 'Cantor of the Eternal Light' },
  ],
};

export function getBossEntry(kind: BossKindId): BossEntry {
  return Object.values(ACT_BOSS_POOLS)
    .flat()
    .find((b) => b.kind === kind)!;
}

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

/** What a Sky Event may turn out to be. The Gilded Baron has stops of his own (`bazaar`). */
const SKY_EVENT_POOL: readonly WaveModifierId[] = [
  'hold_the_line',
  'flak_barrage',
  'high_altitude_crosswind',
  'airship_escort',
  'stormfront_slalom',
  'rival_ace_duel',
];

type LaneRole = 'risk' | 'mixed' | 'supply';

function getLaneRole(col: number, cols: number, riskAtTop: boolean): LaneRole {
  if (cols <= 1) return 'mixed';
  const riskCol = riskAtTop ? 0 : cols - 1;
  const supplyCol = riskAtTop ? cols - 1 : 0;
  if (col === riskCol) return 'risk';
  if (col === supplyCol) return 'supply';
  return 'mixed';
}

function labelForNode(
  type: RunNodeType,
  opts?: {
    bossName?: string;
    skirmishIntel?: SkirmishIntelId;
  }
): string {
  switch (type) {
    case 'skirmish':
      return opts?.skirmishIntel
        ? SKIRMISH_INTEL_SPECS[opts.skirmishIntel].name
        : 'Dogfight Skirmish';
    case 'elite':
      return 'Ace Squadron Elite';
    case 'sky_event':
      return 'Sky Event';
    case 'bazaar':
      return 'Gilded Baron';
    case 'hangar':
      return 'Field Hangar';
    case 'boss':
      return opts?.bossName ?? 'Act Boss';
  }
}

function pickSkirmishIntelForLane(
  lane: LaneRole,
  act: 1 | 2 | 3,
  rng: () => number
): SkirmishIntelId {
  const r = rng();
  if (lane === 'supply') {
    if (r < 0.55) return 'supply_convoy';
    if (r < 0.85) return 'ordnance_patrol';
    return 'elemental_wing';
  }
  if (lane === 'risk') {
    if (act === 1) {
      return r < 0.5 ? 'elemental_wing' : 'ordnance_patrol';
    }
    if (r < 0.5) return 'armored_escort';
    if (r < 0.85) return 'elemental_wing';
    return 'ordnance_patrol';
  }
  if (act === 1) {
    if (r < 0.4) return 'ordnance_patrol';
    if (r < 0.75) return 'elemental_wing';
    return 'supply_convoy';
  }
  if (r < 0.35) return 'ordnance_patrol';
  if (r < 0.65) return 'elemental_wing';
  if (r < 0.85) return 'supply_convoy';
  return 'armored_escort';
}

function pickMiddleNodeType(
  row: number,
  rows: number,
  lane: LaneRole,
  rng: () => number
): RunNodeType {
  if (row === 1) {
    const r = rng();
    if (lane === 'risk') {
      if (r < 0.45) return 'sky_event';
      return 'skirmish';
    }
    if (lane === 'supply') {
      if (r < 0.4) return 'bazaar';
      if (r < 0.8) return 'skirmish';
      return 'sky_event';
    }
    if (r < 0.5) return 'skirmish';
    if (r < 0.82) return 'sky_event';
    return 'bazaar';
  }

  if (row === rows - 2) {
    // Penultimate row: real tradeoff — Supply lane gets Hangar, Risk lane gets Elite/Bazaar.
    if (lane === 'supply') return 'hangar';
    const r = rng();
    if (lane === 'risk') {
      return r < 0.6 ? 'elite' : 'bazaar';
    }
    return r < 0.55 ? 'bazaar' : 'sky_event';
  }

  const r = rng();
  if (lane === 'risk') {
    if (r < 0.42) return 'elite';
    if (r < 0.72) return 'sky_event';
    return 'skirmish';
  }
  if (lane === 'supply') {
    if (r < 0.36) return 'skirmish';
    if (r < 0.66) return 'bazaar';
    if (r < 0.88) return 'hangar';
    return 'sky_event';
  }
  if (r < 0.32) return 'skirmish';
  if (r < 0.52) return 'elite';
  if (r < 0.74) return 'sky_event';
  if (r < 0.88) return 'bazaar';
  return 'hangar';
}

const breaksBackToBackRule = (from: RunMapNode, to: RunMapNode): boolean =>
  from.type === to.type && (from.type === 'elite' || from.type === 'bazaar');

/** The one line of stops from here to the Boss, or null once there is a choice on the way. */
function getOnlyLine(start: RunMapNode, nodesByRow: RunMapNode[][]): RunMapNode[] | null {
  const line = [start];
  for (let row = start.row + 1; row < nodesByRow.length; row += 1) {
    const { nextIds } = line[line.length - 1];
    if (nextIds.length > 1) return null;
    line.push(nodesByRow[row].find((n) => n.id === nextIds[0])!);
  }
  return line;
}

function downgradeToSkirmish(
  target: RunMapNode,
  lane: LaneRole,
  act: 1 | 2 | 3,
  rng: () => number
): void {
  const intel = pickSkirmishIntelForLane(lane, act, rng);
  target.type = 'skirmish';
  target.skyEventModifier = undefined;
  target.skirmishIntel = intel;
  target.label = labelForNode('skirmish', { skirmishIntel: intel });
}

/**
 * Whichever stop the player opens with, there is a fork later on: the earliest that fits. If none
 * does, a second Elite or Bazaar in a row turns into a Skirmish, or as a last resort routes cross.
 */
function forkEveryStart(
  nodesByRow: RunMapNode[][],
  riskAtTop: boolean,
  act: 1 | 2 | 3,
  rng: () => number
): void {
  for (const start of nodesByRow[0]) {
    const line = getOnlyLine(start, nodesByRow);
    if (!line) continue;
    const forks = line.slice(0, -2).flatMap((from) => {
      const next = nodesByRow[from.row + 1];
      const crosses = (to: RunMapNode) =>
        nodesByRow[from.row].some((other) =>
          other.nextIds.some((id) => {
            const { col } = next.find((n) => n.id === id)!;
            return (other.col - from.col) * (col - to.col) < 0;
          })
        );
      return next
        .filter((to) => !from.nextIds.includes(to.id))
        .map((to) => ({
          from,
          to,
          cost: (crosses(to) ? 2 : 0) + (breaksBackToBackRule(from, to) ? 1 : 0),
        }));
    });
    const { from, to } = forks.reduce((best, f) => (f.cost < best.cost ? f : best));
    if (breaksBackToBackRule(from, to)) {
      downgradeToSkirmish(to, getLaneRole(to.col, nodesByRow[to.row].length, riskAtTop), act, rng);
    }
    from.nextIds.push(to.id);
  }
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
  const riskAtTop = rng() < 0.5;
  // Act 1 is so short that its Ace Elite is either in row 2 or right before the Boss, never both.
  const act1EliteRow = rows > 5 ? null : rng() < 0.5 ? 2 : rows - 2;
  const nodesByRow: RunMapNode[][] = [];
  const allNodes: RunMapNode[] = [];

  // Row 0 gets 3 distinct Skirmish Intel tags aligned to the 3 starting lanes.
  // Armored Escort is an all-Elite fight and only appears from Act 2 onward.
  const row0IntelPool: SkirmishIntelId[] =
    act > 1 && rng() < 0.5
      ? ['armored_escort', 'ordnance_patrol', 'supply_convoy']
      : ['elemental_wing', 'ordnance_patrol', 'supply_convoy'];
  if (!riskAtTop) row0IntelPool.reverse();

  for (let r = 0; r < rows; r += 1) {
    const isFirst = r === 0;
    const isBoss = r === rows - 1;
    const cols = isBoss ? 1 : isFirst ? 3 : rng() < 0.55 ? 3 : 2;
    const rowNodes: RunMapNode[] = [];

    for (let c = 0; c < cols; c += 1) {
      const lane = getLaneRole(c, cols, riskAtTop);
      let type: RunNodeType = isBoss
        ? 'boss'
        : isFirst
          ? 'skirmish'
          : pickMiddleNodeType(r, rows, lane, rng);

      // Guarantee at least one Field Hangar on the penultimate row (supply side).
      if (r === rows - 2 && lane === 'supply') {
        type = 'hangar';
      }
      // Guarantee at least one Ace Elite on the risk side: row 2, or Act 1's chosen row.
      if (r === (act1EliteRow ?? 2) && lane === 'risk') {
        type = 'elite';
      } else if (act1EliteRow !== null && type === 'elite' && r !== act1EliteRow) {
        type = r === rows - 2 ? 'bazaar' : 'sky_event';
      }

      const xNorm = cols === 1 ? 0.5 : (c + 0.5) / cols;
      const skyEventModifier =
        type === 'sky_event'
          ? SKY_EVENT_POOL[Math.floor(rng() * SKY_EVENT_POOL.length)]
          : undefined;
      const skirmishIntel =
        type === 'skirmish'
          ? isFirst
            ? row0IntelPool[c]
            : pickSkirmishIntelForLane(lane, act, rng)
          : undefined;

      const node: RunMapNode = {
        id: `a${act}_r${r}_c${c}`,
        act,
        row: r,
        col: c,
        xNorm,
        type,
        label: labelForNode(type, {
          bossName: isBoss ? boss.name : undefined,
          skirmishIntel,
        }),
        nextIds: [],
        visited: false,
        cleared: false,
        skyEventModifier,
        skirmishIntel,
      };
      rowNodes.push(node);
      allNodes.push(node);
    }

    nodesByRow.push(rowNodes);
  }

  // Ensure every Act has at least one Gilded Baron (the way into a Bazaar) so Scrip routing always pays off.
  const middleNodes = allNodes.filter((n) => n.row >= 1 && n.row <= rows - 2);
  if (!middleNodes.some((n) => n.type === 'bazaar')) {
    const candidate =
      nodesByRow[rows - 2].find(
        (n) =>
          n.type !== 'elite' &&
          getLaneRole(n.col, nodesByRow[rows - 2].length, riskAtTop) !== 'supply'
      ) ?? nodesByRow[1][riskAtTop ? nodesByRow[1].length - 1 : 0];
    if (candidate && candidate.type !== 'hangar') {
      candidate.type = 'bazaar';
      candidate.skirmishIntel = undefined;
      candidate.skyEventModifier = undefined;
      candidate.label = labelForNode('bazaar');
    }
  }

  // Carve distinct corridors with deliberate junction rows (2 in Act 1, 3 in Acts 2-3).
  const junctionRows = new Set<number>(rows <= 5 ? [0, 1] : [0, 1, 3]);

  for (let r = 0; r < rows - 1; r += 1) {
    const curr = nodesByRow[r];
    const next = nodesByRow[r + 1];

    if (next.length === 1) {
      for (const n of curr) {
        n.nextIds.push(next[0].id);
      }
      continue;
    }

    const isJunction = junctionRows.has(r);
    const incoming = new Set<string>();
    const edgePairs: Array<[number, number]> = [];

    for (let i = 0; i < curr.length; i += 1) {
      const mapped = Math.round((i / Math.max(1, curr.length - 1)) * (next.length - 1));
      edgePairs.push([i, mapped]);
    }

    // Add 1-2 clean non-crossing crossover bridges on junction rows.
    if (isJunction) {
      const bridgeRowIdx = Math.floor(rng() * curr.length);
      const mapped = Math.round(
        (bridgeRowIdx / Math.max(1, curr.length - 1)) * (next.length - 1)
      );
      const dir =
        mapped === 0
          ? 1
          : mapped === next.length - 1
            ? -1
            : rng() < 0.5
              ? -1
              : 1;
      const crossTarget = mapped + dir;
      if (crossTarget >= 0 && crossTarget < next.length) {
        edgePairs.push([bridgeRowIdx, crossTarget]);
      }
      // Optional second bridge from the opposite side if 3 lanes wide.
      if (curr.length === 3 && next.length === 3 && rng() < 0.55) {
        const otherIdx = bridgeRowIdx === 0 ? 2 : bridgeRowIdx === 2 ? 0 : 1;
        const otherTarget = otherIdx === 1 ? (dir > 0 ? 0 : 2) : 1;
        edgePairs.push([otherIdx, otherTarget]);
      }
    }

    for (const [i, targetIdx] of edgePairs) {
      const node = curr[i];
      const target = next[targetIdx];
      if (!node || !target || node.nextIds.includes(target.id)) continue;
      if (breaksBackToBackRule(node, target)) {
        downgradeToSkirmish(target, getLaneRole(target.col, next.length, riskAtTop), act, rng);
      }
      node.nextIds.push(target.id);
      incoming.add(target.id);
    }

    // Guarantee every node in next row is reachable without violating back-to-back rules.
    for (let j = 0; j < next.length; j += 1) {
      const target = next[j];
      if (!incoming.has(target.id)) {
        const donorIdx = Math.min(
          curr.length - 1,
          Math.round((j / Math.max(1, next.length - 1)) * (curr.length - 1))
        );
        const donor = curr[donorIdx];
        if (donor && !donor.nextIds.includes(target.id)) {
          if (breaksBackToBackRule(donor, target)) {
            downgradeToSkirmish(target, getLaneRole(target.col, next.length, riskAtTop), act, rng);
          }
          donor.nextIds.push(target.id);
        }
      }
    }
  }

  forkEveryStart(nodesByRow, riskAtTop, act, rng);

  // Assign a connected Airspace Front corridor spanning Row 1 .. Row (rows - 2).
  const frontOnRiskSide = rng() < 0.55;
  const actFront: AirspaceFrontId = frontOnRiskSide
    ? rng() < 0.6
      ? 'storm_front'
      : 'tailwind'
    : rng() < 0.6
      ? 'quiet_thermals'
      : 'tailwind';
  const targetNorm = frontOnRiskSide ? (riskAtTop ? 0 : 1) : riskAtTop ? 1 : 0;
  const byId = new Map(allNodes.map((n) => [n.id, n]));

  let frontCursor: RunMapNode | undefined = nodesByRow[1]?.reduce((best, n) =>
    Math.abs(n.xNorm - targetNorm) < Math.abs(best.xNorm - targetNorm) ? n : best
  );
  while (frontCursor && frontCursor.row <= rows - 2) {
    frontCursor.airspaceFront = actFront;
    if (frontCursor.row === rows - 2) break;
    const nextCandidates: RunMapNode[] = frontCursor.nextIds
      .map((id) => byId.get(id))
      .filter((n): n is RunMapNode => Boolean(n && n.row <= rows - 2));
    if (nextCandidates.length === 0) break;
    frontCursor = nextCandidates.reduce((best, n) =>
      Math.abs(n.xNorm - targetNorm) < Math.abs(best.xNorm - targetNorm) ? n : best
    );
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
    airspaceFront: actFront,
  };
}

/** Ranks 3 and 4 change stops on a finished map, so every rank flies the same routes. */
function applyRank(actMap: ActMap, seed: number, rank: AscensionLevel): ActMap {
  const { nodes, rows, act } = actMap;
  // Its own dice, so the rest of the map never shifts with the rank.
  const rng = createSeededRng(seed + act * 7919);
  if (rank >= 4) {
    // The hangar before the boss always stays open.
    const spare = nodes.find((n) => n.type === 'hangar' && n.row !== rows - 2);
    if (spare) downgradeToSkirmish(spare, 'supply', act, rng);
  }
  if (rank >= 3) {
    const skirmishes = nodes.filter((n) => n.type === 'skirmish');
    const later = skirmishes.filter((n) => n.row > 0);
    const pool = later.length > 0 ? later : skirmishes;
    const stop = pool[Math.floor(rng() * pool.length)];
    stop.skyEventModifier = rng() < 0.5 ? 'flak_barrage' : 'high_altitude_crosswind';
  }
  return actMap;
}

/** The cats that fly in the acts of these bosses. */
export function getKnownCats(beaten: readonly BossKindId[]): Set<EnemyKind> {
  return new Set(
    ([1, 2, 3] as const).flatMap((act) =>
      ACT_BOSS_POOLS[act]
        .filter((boss) => beaten.includes(boss.kind))
        .flatMap((boss) => getRegularKinds({ act, actBossKind: boss.kind }))
    )
  );
}

/** Every light, heavy and sniper cat a run can send. */
export function getAllRegularKinds(): EnemyKind[] {
  return [...getKnownCats(Object.values(ACT_BOSS_POOLS).flat().map((boss) => boss.kind))];
}

/** Rival Ace Duels, hangars and bosses have no strays. */
function hasStray(node: RunMapNode): boolean {
  return node.type !== 'hangar' && node.type !== 'boss' && node.skyEventModifier !== 'rival_ace_duel';
}

/** The fights with strays a player may have flown last before this stop, past any without. */
function getPreviousStrayFights(nodes: readonly RunMapNode[], node: RunMapNode): RunMapNode[] {
  return nodes
    .filter((n) => n.nextIds.includes(node.id))
    .flatMap((n) => (hasStray(n) ? [n] : getPreviousStrayFights(nodes, n)));
}

/**
 * Rolls one stray for every fight, with its own dice. No route meets the same stray twice in a row:
 * a stop with no cat left sends the roll back to the stop before.
 */
function rollStrays(actMap: ActMap, seed: number, beaten?: readonly BossKindId[]): ActMap {
  const { act, bossKind, nodes } = actMap;
  const rng = createSeededRng(seed + act * 104729);
  const pool = getStrayPool({ act, actBossKind: bossKind }, beaten && getKnownCats(beaten));
  const fights = nodes.filter(hasStray).sort((a, b) => a.row - b.row);
  const previous = fights.map((fight) => getPreviousStrayFights(nodes, fight));

  const rollFrom = (i: number): boolean => {
    if (i === fights.length) return true;
    for (const kind of sampleWithoutRepeats(pool, pool.length, rng)) {
      if (previous[i].some((p) => p.strayKind === kind)) continue;
      fights[i].strayKind = kind;
      if (rollFrom(i + 1)) return true;
    }
    fights[i].strayKind = undefined;
    return false;
  };
  if (!rollFrom(0)) {
    // Too few cats known: some fights go without a stray.
    fights.forEach((fight, i) => {
      const last = previous[i].map((p) => p.strayKind);
      [fight.strayKind] = sampleWithoutRepeats(pool.filter((kind) => !last.includes(kind)), 1, rng);
    });
  }
  return actMap;
}

/** `beaten`: bosses this save has beaten, which decide who may stray in. Left out, all of them count. */
export function generateRunMap(
  seed: number,
  bossPools: BossPools = {},
  rank: AscensionLevel = 0,
  beaten?: readonly BossKindId[]
): RunMapGraph {
  const rng = createSeededRng(seed);
  const makeAct = (act: 1 | 2 | 3) =>
    rollStrays(applyRank(generateActMap(act, rng, bossPools), seed, rank), seed, beaten);
  return { seed, acts: [makeAct(1), makeAct(2), makeAct(3)] };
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
