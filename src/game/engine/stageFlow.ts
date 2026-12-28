/**
 * Encounter Flow Helpers & RunStats Builder.
 */
import type { EngineWorldState } from '../engineState';
import type { RunStats } from '../types';
import { getFlightReport } from './flightSky';
import type { EngineRuntime } from './runtime';
import { beginVictoryExit } from './victoryExit';

export function buildRunStats(
  world: EngineWorldState,
  outcome: 'clear' | 'death'
): RunStats {
  const enc = world.activeEncounter;
  const skyEventCompleted = Boolean(
    enc?.nodeType === 'sky_event' &&
      outcome === 'clear' &&
      !world.airshipEscort?.destroyed
  );
  const activeBoss = world.enemies.find((e) => e.kind.startsWith('boss_') && e.maxHp > 0);
  const liveBossPct = activeBoss ? Math.max(0, activeBoss.hp / activeBoss.maxHp) : 1;
  const bossLowestHpPct =
    world.bossesDefeated > 0
      ? 0
      : enc?.nodeType === 'boss'
        ? Math.min(world.bossLowestHpPct, liveBossPct)
        : undefined;
  return {
    encounterId: enc?.id ?? 'unknown',
    nodeId: enc?.nodeId ?? 'unknown',
    act: enc?.act ?? 1,
    nodeType: enc?.nodeType ?? 'skirmish',
    outcome,
    kills: world.kills,
    damageDealt: Math.round(world.stageDamageDealt),
    damageTakenHull: Math.round(world.stageDamageTakenHull),
    hitsTaken: world.stageHitsTaken,
    dashesUsed: world.dashesUsed,
    scripCollected: world.scripCollectedInEncounter,
    remainingHull: Math.max(0, Math.round(world.player.hp)),
    durationSec: Number(world.stageElapsedSec.toFixed(1)),
    bossDefeated: world.bossesDefeated > 0,
    skyEventCompleted,
    damageByProjectile: { ...world.stageDamageByProjectile },
    damageTakenBySource: { ...world.stageDamageTakenBySource },
    repairRivetsDropped: world.repairRivetsDroppedInEncounter,
    overchargeEvents: world.overchargeEvents,
    peakBullets: world.peakBullets,
    bossFinishedByBounce: world.bossFinishedByBounce,
    safeReturnUsed: world.safeReturnUsed,
    baronDefeated: world.treasureTracker?.status === 'defeated',
    bossLowestHpPct,
    flight: getFlightReport(world),
  };
}

export function finishBossLootWindowEarly(rt: EngineRuntime): void {
  const w = rt.world;
  if (w.bossLootWindowSec > 0 && !w.victoryEmittedForBoss) {
    w.bossLootWindowSec = 0;
    const bossKind = w.pendingDefeatedBossKind;
    w.pendingDefeatedBossKind = null;
    if (bossKind) {
      rt.callbacks.onBossDefeated?.({ bossKind });
    }
    if (!w.dialogueHold) {
      beginVictoryExit(rt, 0);
    }
  }
}

export function handleCanvasWorldClick(
  _rt: EngineRuntime,
  _worldX: number,
  _worldY: number
): boolean {
  return false;
}
