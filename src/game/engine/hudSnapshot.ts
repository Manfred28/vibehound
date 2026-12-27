/**
 * Emits Lightweight Flat HUD Snapshots (docs/UI_UX_RULES.md).
 */
import { isRechargingTrigger, relayRechargeSec } from '../ordnance/relayCharge';
import type { BossHudInfo, CastNode, HudSnapshot } from '../types';
import { WAVE_MODIFIER_HANDLERS } from '../waveModifiers';
import { getAceMinibossProfile } from './aceMiniboss';
import { getFlightPlaque } from './flightSky';
import type { EngineRuntime } from './runtime';

function collectLinkCharge(rt: EngineRuntime): Record<number, number> | undefined {
  const plan = rt.world.castPlan;
  if (!plan || plan.blocks.length === 0) return undefined;
  const { totalTime, relayFiredAt } = rt.world;
  let linkCharge: Record<number, number> | undefined;

  const walk = (node: CastNode): void => {
    for (const trig of node.triggers) {
      if (isRechargingTrigger(trig.type)) {
        const lastFiredAt = relayFiredAt.get(trig.sourceSlotIndex);
        const raw =
          lastFiredAt === undefined
            ? 1
            : Math.max(0, Math.min(1, (totalTime - lastFiredAt) / relayRechargeSec(trig.payload.fireIntervalSec)));
        const slot = trig.payload.sourceSlotIndex;
        const rounded = Number(raw.toFixed(2));
        if (!linkCharge) linkCharge = {};
        linkCharge[slot] = linkCharge[slot] === undefined ? rounded : Math.min(linkCharge[slot], rounded);
      }
      walk(trig.payload);
    }
  };

  for (const block of plan.blocks) {
    for (const root of block.rootNodes) walk(root);
  }
  return linkCharge;
}

export function emitHudSnapshot(rt: EngineRuntime): void {
  const w = rt.world;
  const p = w.player;
  const enc = w.activeEncounter;

  let bossUnit = null;
  for (let i = 0; i < w.enemies.length; i += 1) {
    const e = w.enemies[i];
    if (e.hp <= 0 || e.pendingRemoval) continue;
    if (e.kind.startsWith('boss_')) {
      bossUnit = e;
      break;
    }
    if (e.isMiniboss && !bossUnit) {
      bossUnit = e;
    }
  }

  let boss: BossHudInfo | null = null;
  if (bossUnit) {
    const isMiniboss = Boolean(bossUnit.isMiniboss && !bossUnit.kind.startsWith('boss_'));
    const profile = isMiniboss ? getAceMinibossProfile(bossUnit.kind) : null;
    boss = {
      id: bossUnit.id,
      name: isMiniboss
        ? (bossUnit.minibossName ?? profile?.name ?? 'Ace Wing Commander')
        : (enc?.bossName ?? 'Act Boss'),
      subtitle: isMiniboss
        ? (bossUnit.minibossSubtitle ?? profile?.subtitle ?? 'Ace Squadron Commander')
        : (enc?.subtitle ?? ''),
      arenaName: isMiniboss ? (bossUnit.minibossSubtitle ?? profile?.subtitle ?? '') : rt.biome.name,
      hp: Math.ceil(bossUnit.hp),
      maxHp: Math.ceil(bossUnit.maxHp),
      armor: bossUnit.maxArmor > 0 ? Math.ceil(bossUnit.armor) : undefined,
      maxArmor: bossUnit.maxArmor > 0 ? Math.ceil(bossUnit.maxArmor) : undefined,
      phase: bossUnit.phase,
      staggered: bossUnit.armorBrokenTimer > 0 || (bossUnit.staggerTimer ?? 0) > 0,
      isMiniboss,
      accentHex: profile?.accentHex,
    };
  }

  const dashCd = Math.max(0.01, w.defenseProfile.dashCooldownSec);
  const dashCooldownProgress =
    p.dashCharges >= p.maxDashCharges
      ? 1
      : Math.max(0, Math.min(1, 1 - p.dashCooldownTimer / dashCd));

  const modHandler = w.activeWaveModifier
    ? WAVE_MODIFIER_HANDLERS[w.activeWaveModifier.id] ?? null
    : null;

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
      ? modHandler.shouldHideHud?.(w)
        ? null
        : modHandler.getHudInfo(w)
      : getFlightPlaque(w),
    encounterTitle: enc?.title ?? 'Sortie',
    act: enc?.act ?? 1,
    nodeType: enc?.nodeType ?? 'skirmish',
    combatElapsedSec: Number(w.stageCombatElapsedSec.toFixed(1)),
    planeId: w.activePlaneId,
    castBlockCursor: p.castBlockCursor,
    castBlockCount: Math.max(1, w.castPlan?.blocks.length ?? 1),
    volleyCount: w.volleyCount,
    linkCharge: collectLinkCharge(rt),
  };

  rt.callbacks.onHudUpdate(snapshot);
}
