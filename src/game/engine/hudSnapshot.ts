/**
 * Emits Lightweight Flat HUD Snapshots (docs/UI_UX_RULES.md).
 */
import type { BossHudInfo, HudSnapshot } from '../types';
import { WAVE_MODIFIER_HANDLERS } from '../waveModifiers';
import type { EngineRuntime } from './runtime';

export function emitHudSnapshot(rt: EngineRuntime): void {
  const w = rt.world;
  const p = w.player;
  const enc = w.activeEncounter;

  let boss: BossHudInfo | null = null;
  for (let i = 0; i < w.enemies.length; i += 1) {
    const e = w.enemies[i];
    if (e.hp > 0 && !e.pendingRemoval && e.kind.startsWith('boss_')) {
      boss = {
        id: e.id,
        name: enc?.bossName ?? 'Act Boss',
        subtitle: enc?.subtitle ?? '',
        hp: Math.ceil(e.hp),
        maxHp: Math.ceil(e.maxHp),
        phase: e.phase,
        staggered: e.armorBrokenTimer > 0,
      };
      break;
    }
  }

  const dashCd = Math.max(0.01, w.defenseProfile.dashCooldownSec);
  const dashCooldownProgress =
    p.dashCharges >= p.maxDashCharges
      ? 1
      : Math.max(0, Math.min(1, 1 - p.dashCooldownTimer / dashCd));

  const modHandler = w.activeWaveModifier
    ? WAVE_MODIFIER_HANDLERS[w.activeWaveModifier.id] ?? null
    : null;

  const twist = enc?.flight?.twist;

  const snapshot: HudSnapshot = {
    hp: Math.ceil(p.hp),
    maxHp: Math.ceil(p.maxHp),
    shield: Math.ceil(p.shield),
    maxShield: Math.ceil(p.maxShield),
    dashCharges: p.dashCharges,
    maxDashCharges: p.maxDashCharges,
    dashCooldownProgress,
    isDashing: p.dashTimer > 0,
    overchargeCellTimer: Number(w.overchargeCellTimer.toFixed(1)),
    brassScripRun: w.scripCollectedInEncounter,
    wave: w.wave,
    totalWaves: w.totalStageWaves,
    enemiesRemaining: w.enemies.length + w.waveSpawnQueue.length + w.spawnWarnings.length,
    kills: w.kills,
    score: w.score,
    fps: Math.round(w.fpsSmoothed),
    activeBullets: w.activePlayerBulletCount,
    overchargeEvents: w.overchargeEvents,
    waveBannerText: w.waveBannerTimer > 0 ? w.waveBannerText : null,
    boss,
    waveModifier: modHandler
      ? modHandler.getHudInfo(w)
      : twist
        ? { id: 'flight_log', name: twist.name, shortRule: twist.rule }
        : null,
    encounterTitle: enc?.title ?? 'Sortie',
    act: enc?.act ?? 1,
    nodeType: enc?.nodeType ?? 'skirmish',
    combatElapsedSec: Number(w.stageCombatElapsedSec.toFixed(1)),
    planeId: w.activePlaneId,
    castBlockCursor: p.castBlockCursor,
    castBlockCount: Math.max(1, w.castPlan?.blocks.length ?? 1),
    volleyCount: w.volleyCount,
  };

  rt.callbacks.onHudUpdate(snapshot);
}
