/**
 * Local Playtest Telemetry Recorder (stored in localStorage ring buffer).
 * Accessible for inspection and JSON/summary export inside Cockpit Switchboard (Settings).
 */
import { compileBarrelPlan } from '../chainCompiler';
import { compileRunDefense } from '../flight/defense';
import { getActMap } from '../runMap/mapGenerator';
import type {
  AirframeTweakId,
  AscensionLevel,
  BossKindId,
  ModuleItem,
  ProjectileArchetype,
  RelicId,
  RetrofitId,
  RunState,
  RunStats,
  SlotEnchantmentId,
  StarterPlaneId,
} from '../types';
import { VERSION_COMPACT } from '../version';
import { STORAGE_KEYS } from './storageKeys';

export const MAX_TELEMETRY_ENTRIES = 120;

export interface EncounterTelemetryRecord {
  id: string;
  recordedAt: string;
  version: string;
  runId: string;
  planeId: StarterPlaneId;
  ascension: AscensionLevel;
  act: 1 | 2 | 3;
  nodeType: RunStats['nodeType'];
  encounterId: string;
  outcome: 'clear' | 'death';
  durationSec: number;
  kills: number;
  damageDealt: number;
  damageTakenHull: number;
  hitsTaken: number;
  dashesUsed: number;
  remainingHull: number;
  maxHull: number;
  scripCollected: number;
  repairRivetsDropped: number;
  overchargeEvents: number;
  peakBullets: number;
  barrelSlots: string[];
  relicIds: RelicId[];
  damageByProjectile: Partial<Record<ProjectileArchetype, number>>;
  damageTakenBySource: Record<string, number>;
  // The rest is missing from logs recorded before v1.19.1.
  /** Slot tune-ups by 0-based chamber, matching `barrelSlots`. */
  slotTuneUps?: Record<number, SlotEnchantmentId>;
  airframeTweaks?: AirframeTweakId[];
  retrofits?: RetrofitId[];
  reserve?: string[];
  /** The barrel's estimated DPS as shown to the player. */
  estimatedDps?: number;
  hullBefore?: number;
  /** Unspent Brass Scrip going into the fight. */
  scripBank?: number;
  /** Permanent hull bought at the Post. */
  bonusHull?: number;
  bossKind?: BossKindId;
}

const formatModule = (m: ModuleItem | null): string =>
  m ? `${m.archetypeId}${m.upgraded ? '+' : ''}` : 'empty';

export interface TelemetryAggregateSummary {
  totalEncounters: number;
  clears: number;
  defeats: number;
  avgDurationSec: number;
  avgHullTaken: number;
  avgHitsTaken: number;
  avgRivetsDropped: number;
}

export function loadTelemetryLog(): EncounterTelemetryRecord[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.TELEMETRY_LOG);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as EncounterTelemetryRecord[]) : [];
  } catch {
    return [];
  }
}

export function saveTelemetryLog(entries: EncounterTelemetryRecord[]): void {
  try {
    const trimmed = entries.slice(-MAX_TELEMETRY_ENTRIES);
    window.localStorage.setItem(STORAGE_KEYS.TELEMETRY_LOG, JSON.stringify(trimmed));
  } catch {
    // Ignore storage quota errors in restricted/private environments.
  }
}

export function clearTelemetryLog(): void {
  try {
    window.localStorage.removeItem(STORAGE_KEYS.TELEMETRY_LOG);
  } catch {
    // Ignore storage errors.
  }
}

export function recordEncounterTelemetry(
  run: RunState | null,
  stats: RunStats
): EncounterTelemetryRecord | null {
  if (!run) return null;
  const defense = compileRunDefense(run);
  const record: EncounterTelemetryRecord = {
    id: `${run.runId}_${stats.nodeId}_${Date.now()}`,
    recordedAt: new Date().toISOString(),
    version: VERSION_COMPACT,
    runId: run.runId,
    planeId: run.planeId,
    ascension: run.ascension,
    act: stats.act,
    nodeType: stats.nodeType,
    encounterId: stats.encounterId,
    outcome: stats.outcome,
    durationSec: stats.durationSec,
    kills: stats.kills,
    damageDealt: stats.damageDealt,
    damageTakenHull: stats.damageTakenHull,
    hitsTaken: stats.hitsTaken,
    dashesUsed: stats.dashesUsed,
    remainingHull: stats.remainingHull,
    maxHull: defense.maxHull,
    scripCollected: stats.scripCollected,
    repairRivetsDropped: stats.repairRivetsDropped ?? 0,
    overchargeEvents: stats.overchargeEvents ?? 0,
    peakBullets: stats.peakBullets ?? 0,
    barrelSlots: run.barrel.slots.map(formatModule),
    relicIds: [...run.relicIds],
    damageByProjectile: stats.damageByProjectile ? { ...stats.damageByProjectile } : {},
    damageTakenBySource: stats.damageTakenBySource ? { ...stats.damageTakenBySource } : {},
    slotTuneUps: Object.fromEntries(
      Object.entries(run.barrel.enchantments).map(([slot, e]) => [slot, e.id])
    ),
    airframeTweaks: [...run.airframeTweaks],
    retrofits: [...run.barrel.retrofits],
    reserve: run.barrel.reserve.map(formatModule),
    estimatedDps: Math.round(
      compileBarrelPlan(run.barrel, run.relicIds, defense.spreadReductionMult).estimatedDps
    ),
    hullBefore: run.hull,
    scripBank: run.brassScrip,
    bonusHull: run.bonusHull,
    ...(stats.nodeType === 'boss' ? { bossKind: getActMap(run.map, run.act).bossKind } : {}),
  };

  if (typeof window !== 'undefined') {
    const existing = loadTelemetryLog();
    existing.push(record);
    saveTelemetryLog(existing);
  }
  return record;
}

export function summarizeTelemetryLog(
  entries: readonly EncounterTelemetryRecord[]
): TelemetryAggregateSummary {
  const n = entries.length;
  if (n === 0) {
    return {
      totalEncounters: 0,
      clears: 0,
      defeats: 0,
      avgDurationSec: 0,
      avgHullTaken: 0,
      avgHitsTaken: 0,
      avgRivetsDropped: 0,
    };
  }
  let clears = 0;
  let defeats = 0;
  let totalDur = 0;
  let totalHull = 0;
  let totalHits = 0;
  let totalRivets = 0;
  for (const e of entries) {
    if (e.outcome === 'clear') clears += 1;
    else defeats += 1;
    totalDur += e.durationSec;
    totalHull += e.damageTakenHull;
    totalHits += e.hitsTaken;
    totalRivets += e.repairRivetsDropped;
  }
  return {
    totalEncounters: n,
    clears,
    defeats,
    avgDurationSec: Number((totalDur / n).toFixed(1)),
    avgHullTaken: Number((totalHull / n).toFixed(1)),
    avgHitsTaken: Number((totalHits / n).toFixed(1)),
    avgRivetsDropped: Number((totalRivets / n).toFixed(2)),
  };
}

export function formatTelemetrySummaryText(
  entries: readonly EncounterTelemetryRecord[]
): string {
  const agg = summarizeTelemetryLog(entries);
  const lines = [
    `Winghound Flight Recorder (${VERSION_COMPACT})`,
    `Encounters: ${agg.totalEncounters} (${agg.clears} clear / ${agg.defeats} defeat)`,
    `Avg Duration: ${agg.avgDurationSec}s | Avg Hull Taken: ${agg.avgHullTaken} | Avg Hits: ${agg.avgHitsTaken} | Avg Rivets: ${agg.avgRivetsDropped}`,
    '',
    'Recent Encounters:',
  ];
  const recent = entries.slice(-10).reverse();
  for (const r of recent) {
    lines.push(
      `- [${r.outcome.toUpperCase()}] Act ${r.act} ${r.nodeType} (${r.planeId}) · ${r.durationSec}s · dmg ${r.damageDealt} · hull -${r.damageTakenHull} (${r.hitsTaken} hits, ${r.dashesUsed} rolls) · barrel [${r.barrelSlots.join(' | ')}]`
    );
  }
  return lines.join('\n');
}
