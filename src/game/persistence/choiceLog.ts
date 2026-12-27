/**
 * Records what each run was offered between fights and what the player took: routes, drafts,
 * relics, tune-ups, retrofits, Bazaar and Hangar stops, and how the run ended.
 *
 * Entries come from comparing the run before and after each change, so run actions
 * do not have to log anything themselves.
 */
import { getTradeInOffers } from '../runMap/hangar';
import { getActMap, getReachableNodeIds } from '../runMap/mapGenerator';
import type {
  AscensionLevel,
  BarrelState,
  FieldTuneUp,
  ModuleItem,
  RunState,
  StarterPlaneId,
} from '../types';
import { VERSION_COMPACT } from '../version';
import { STORAGE_KEYS } from './storageKeys';

/** A run makes about 40 choices, so this keeps roughly the last 12 runs. */
export const MAX_CHOICE_ENTRIES = 500;

export type RunChoiceKind =
  | 'route'
  | 'module'
  | 'reroll'
  | 'relic'
  | 'tune_up'
  | 'retrofit'
  | 'hangar'
  | 'bazaar'
  | 'sell'
  | 'run_end';

export interface RunChoice {
  kind: RunChoiceKind;
  /** Map node the choice was made at. */
  nodeId: string | null;
  offered: string[];
  /** Empty when the player skipped. */
  taken: string[];
  /** 0-based chamber that a slot tune-up went into. */
  slot?: number;
  /** Tune-up that was overwritten in that chamber. */
  replaced?: string;
  /** 0-based chamber a moved tune-up came from. If `replaced` is set, the two traded places. */
  movedFrom?: number;
  /** What a traded-in module could have been swapped for. */
  tradeOffers?: string[];
  /** Bazaar: prices of everything offered, in the order of `offered`. Reroll: the one price paid, 0 if free. Sell: what it paid. */
  prices?: number[];
}

export interface RunChoiceRecord extends RunChoice {
  recordedAt: string;
  version: string;
  runId: string;
  planeId: StarterPlaneId;
  ascension: AscensionLevel;
  act: 1 | 2 | 3;
  hullBefore: number;
  hullAfter: number;
  scripBefore: number;
  scripAfter: number;
}

const ownedModules = (barrel: BarrelState): ModuleItem[] =>
  [...barrel.slots, ...barrel.reserve].filter((m): m is ModuleItem => m !== null);

const newItems = <T>(before: readonly T[], after: readonly T[]): T[] =>
  after.slice(before.length);

/** Modules that were upgraded to + in this step, by duplicate fusion or the anvil. */
function getUpgraded(prev: RunState, next: RunState): string[] {
  const before = new Map(ownedModules(prev.barrel).map((m) => [m.uid, m.upgraded]));
  return ownedModules(next.barrel)
    .filter((m) => m.upgraded && before.get(m.uid) === false)
    .map((m) => m.archetypeId);
}

function describeTuneUp(
  prev: RunState,
  next: RunState
): Pick<RunChoice, 'taken' | 'slot' | 'replaced'> {
  const tweaks = newItems(prev.airframeTweaks, next.airframeTweaks);
  if (tweaks.length > 0) return { taken: tweaks };
  const before = prev.barrel.enchantments;
  const after = next.barrel.enchantments;
  // Compared by identity: refitting the same tune-up still spends the pick.
  const slot = Object.keys(after)
    .map(Number)
    .find((i) => after[i] !== before[i]);
  if (slot === undefined) return { taken: [] };
  return {
    taken: [after[slot].id],
    slot,
    ...(before[slot] ? { replaced: before[slot].id } : {}),
  };
}

const tuneUpIds = (choices: readonly FieldTuneUp[]): string[] => choices.map((t) => t.id);

function describeReward(prev: RunState, next: RunState): RunChoice[] {
  const reward = prev.pendingReward;
  if (!reward) return [];
  const after = next.pendingReward;
  const { nodeId } = reward;
  const choices: RunChoice[] = [];
  const moduleIds = reward.moduleChoices.map((m) => m.archetypeId);

  const paidReroll = (after?.paidRerolls ?? 0) > (reward.paidRerolls ?? 0);
  if (after && (paidReroll || next.rerollsLeft < prev.rerollsLeft)) {
    const prices = [prev.brassScrip - next.brassScrip];
    choices.push({ kind: 'reroll', nodeId, offered: moduleIds, taken: [], prices });
  }
  // Leaving with something unpicked counts as skipping it.
  if (!reward.modulePicked && (!after || after.modulePicked)) {
    const owned = new Set(ownedModules(next.barrel).map((m) => m.uid));
    const added = reward.moduleChoices.filter((m) => owned.has(m.uid)).map((m) => m.archetypeId);
    choices.push({
      kind: 'module',
      nodeId,
      offered: moduleIds,
      taken: added.length > 0 ? added : getUpgraded(prev, next).map((id) => `${id}+`),
    });
  }
  if (!reward.relicClaimed && (!after || after.relicClaimed)) {
    choices.push({
      kind: 'relic',
      nodeId,
      offered: [reward.relicChoice, reward.otherRelicChoice].flatMap((r) => (r ? [r.id] : [])),
      taken: newItems(prev.relicIds, next.relicIds),
    });
  }
  if (!reward.tuneUpPicked && (!after || after.tuneUpPicked)) {
    choices.push({
      kind: 'tune_up',
      nodeId,
      offered: tuneUpIds(reward.tuneUpChoices),
      ...describeTuneUp(prev, next),
    });
  }
  if (!reward.retrofitPicked && (!after || after.retrofitPicked)) {
    choices.push({
      kind: 'retrofit',
      nodeId,
      offered: reward.retrofitChoices.map((r) => r.id),
      taken: newItems(prev.barrel.retrofits, next.barrel.retrofits),
    });
  }
  return choices;
}

/** A tune-up that is in another chamber than before, told by identity. */
function describeMovedTuneUp(
  prev: RunState,
  next: RunState
): Pick<RunChoice, 'taken' | 'slot' | 'replaced' | 'movedFrom'> | null {
  const before = prev.barrel.enchantments;
  const after = next.barrel.enchantments;
  for (const from of Object.keys(before).map(Number)) {
    const slot = Object.keys(after)
      .map(Number)
      .find((i) => i !== from && after[i] === before[from]);
    if (slot === undefined) continue;
    return {
      taken: [`move:${before[from].id}`],
      slot,
      movedFrom: from,
      ...(before[slot] ? { replaced: before[slot].id } : {}),
    };
  }
  return null;
}

function describeTradeIn(
  prev: RunState,
  next: RunState
): Pick<RunChoice, 'taken' | 'tradeOffers'> | null {
  const beforeIds = new Set(ownedModules(prev.barrel).map((m) => m.uid));
  const afterIds = new Set(ownedModules(next.barrel).map((m) => m.uid));
  const added = ownedModules(next.barrel).find((m) => !beforeIds.has(m.uid));
  const isGone = (m: ModuleItem | null): boolean => m !== null && !afterIds.has(m.uid);
  if (!added) return null;
  const slot = prev.barrel.slots.findIndex(isGone);
  const location = slot >= 0 ? 'slot' : 'reserve';
  const index = slot >= 0 ? slot : prev.barrel.reserve.findIndex(isGone);
  const old = prev.barrel[slot >= 0 ? 'slots' : 'reserve'][index];
  if (!old) return null;
  return {
    taken: [`trade:${old.archetypeId}>${added.archetypeId}`],
    tradeOffers: getTradeInOffers(prev, prev.hangarTradeOrder, location, index),
  };
}

function describeHangar(prev: RunState, next: RunState): RunChoice {
  const offer = {
    kind: 'hangar' as const,
    nodeId: prev.activeHangarNodeId,
    offered: [
      'repair',
      ...prev.hangarStations.flatMap((s) =>
        s === 'tune_up' ? tuneUpIds(prev.hangarTuneUpChoices) : [s]
      ),
    ],
  };
  const swap = describeMovedTuneUp(prev, next) ?? describeTradeIn(prev, next);
  if (swap) return { ...offer, ...swap };
  const tuneUp = describeTuneUp(prev, next);
  const forged = getUpgraded(prev, next);
  let taken: string[] = [];
  if (tuneUp.taken.length > 0) taken = tuneUp.taken;
  else if (forged.length > 0) taken = forged.map((id) => `forge:${id}`);
  else if (next.hull > prev.hull) taken = ['repair'];
  return {
    ...offer,
    ...tuneUp,
    taken,
  };
}

function describeBazaar(stock: NonNullable<RunState['activeBazaar']>): RunChoice {
  const items = [
    ...stock.modules.map((m) => ({
      id: m.module.archetypeId as string,
      price: m.price,
      bought: m.purchased,
    })),
    ...(stock.relic
      ? [{ id: stock.relic.relic.id as string, price: stock.relic.price, bought: stock.relic.purchased }]
      : []),
    { id: 'repair', price: stock.repairCost, bought: stock.repairPurchased },
  ];
  return {
    kind: 'bazaar',
    nodeId: stock.nodeId,
    offered: items.map((i) => i.id),
    prices: items.map((i) => i.price),
    taken: items.filter((i) => i.bought).map((i) => i.id),
  };
}

function describeRoute(prev: RunState, next: RunState): RunChoice {
  const actMap = getActMap(prev.map, prev.act);
  const reachable = getReachableNodeIds(actMap, prev.currentNodeId);
  return {
    kind: 'route',
    nodeId: next.currentNodeId,
    offered: actMap.nodes.filter((n) => reachable.has(n.id)).map((n) => n.type),
    taken: actMap.nodes.filter((n) => n.id === next.currentNodeId).map((n) => n.type),
  };
}

/** Selling is the only step that takes a module away and changes nothing else but the purse. */
function describeSale(prev: RunState, next: RunState): RunChoice[] {
  const paid = next.brassScrip - prev.brassScrip;
  if (paid <= 0 || next.pendingReward !== prev.pendingReward) return [];
  const kept = new Set(ownedModules(next.barrel).map((m) => m.uid));
  const sold = ownedModules(prev.barrel).find((m) => !kept.has(m.uid));
  if (!sold) return [];
  const id = `${sold.archetypeId}${sold.upgraded ? '+' : ''}`;
  return [{ kind: 'sell', nodeId: prev.currentNodeId, offered: [], taken: [id], prices: [paid] }];
}

/** Everything the player decided between two states of the run. */
export function describeRunStep(prev: RunState | null, next: RunState | null): RunChoice[] {
  if (!prev || prev === next || prev.status !== 'active') return [];
  const end = (outcome: string): RunChoice => ({
    kind: 'run_end',
    nodeId: prev.currentNodeId,
    offered: [],
    taken: [outcome],
  });
  if (!next || next.runId !== prev.runId) return [end('quit')];

  const choices = [...describeSale(prev, next), ...describeReward(prev, next)];
  const bossRelic = prev.pendingReward ? null : next.pendingReward?.bossRelic;
  if (bossRelic) {
    choices.push({
      kind: 'relic',
      nodeId: next.pendingReward?.nodeId ?? null,
      offered: [bossRelic.id],
      taken: [bossRelic.id],
    });
  }
  if (prev.activeHangarNodeId && !next.activeHangarNodeId) {
    choices.push(describeHangar(prev, next));
  }
  if (prev.activeBazaar && !next.activeBazaar) choices.push(describeBazaar(prev.activeBazaar));
  if (next.currentNodeId && next.currentNodeId !== prev.currentNodeId) {
    choices.push(describeRoute(prev, next));
  }
  if (next.status !== 'active') choices.push(end(next.status));
  return choices;
}

export function loadChoiceLog(): RunChoiceRecord[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.TELEMETRY_CHOICES);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(parsed) ? (parsed as RunChoiceRecord[]) : [];
  } catch {
    return [];
  }
}

export function clearChoiceLog(): void {
  try {
    window.localStorage.removeItem(STORAGE_KEYS.TELEMETRY_CHOICES);
  } catch {
    // Ignore storage errors.
  }
}

export function recordRunStep(prev: RunState | null, next: RunState | null): void {
  const choices = describeRunStep(prev, next);
  if (!prev || choices.length === 0) return;
  const after = next?.runId === prev.runId ? next : prev;
  const records = choices.map((choice): RunChoiceRecord => {
    // Purchases happen before leaving the Bazaar, so add them back.
    const spent =
      choice.kind === 'bazaar'
        ? (choice.prices ?? []).reduce(
            (sum, price, i) => (choice.taken.includes(choice.offered[i]) ? sum + price : sum),
            0
          )
        : 0;
    return {
      ...choice,
      recordedAt: new Date().toISOString(),
      version: VERSION_COMPACT,
      runId: prev.runId,
      planeId: prev.planeId,
      ascension: prev.ascension,
      act: prev.act,
      hullBefore: prev.hull,
      hullAfter: after.hull,
      scripBefore: prev.brassScrip + spent,
      scripAfter: after.brassScrip,
    };
  });
  try {
    const log = [...loadChoiceLog(), ...records].slice(-MAX_CHOICE_ENTRIES);
    window.localStorage.setItem(STORAGE_KEYS.TELEMETRY_CHOICES, JSON.stringify(log));
  } catch {
    // Ignore storage quota errors in restricted/private environments.
  }
}
