/**
 * Ace Miniboss Identity, Phase 2 Overdrive, Wingman Scramble & Signature Maneuvers.
 *
 * Gives every Ace Squadron commander (`isMiniboss: true`) a unique callsign, a 55% HP
 * Phase 2 escalation (armor reforge + wingman scramble + faster tempo), and a readable,
 * telegraphed archetype-specific signature maneuver so Aces function as true minibosses.
 */
import { spawnImplodingHalo } from '../enemies/implodingHalo';
import { spawnCardBouncerWallSet, spawnCardDealerHand } from '../enemies/rookPackCats';
import { soundEngine } from '../audio';
import { getScaledEnemyAttack } from '../enemies/scaling';
import { canStartCardTableAttack } from './hazardsSystem';
import {
  canFitKinematicVolley,
  ENEMY_BULLET_RADII,
  ENEMY_BULLET_SPEED_MULT,
  MAX_WEB_SLOW_ZONES,
  spawnBlastRing,
  spawnEnemyBullet,
  spawnExplosionParticles,
  spawnFloatingText,
  WORLD_H,
  WORLD_W,
  type EnemyKind,
  type EnemyUnit,
} from '../engineState';
import type { EnemyBulletStyle } from '../sprites';
import { getRegularKinds } from '../runMap/nodeEncounters';
import type { EngineRuntime } from './runtime';
import { isInsideArena, SPAWN_WARNING_SEC } from './spawnDirector';

export interface AceMinibossProfile {
  name: string;
  subtitle: string;
  accentHex: string;
  signatureLabel: string;
}

export const ACE_PHASE2_HP_THRESHOLD = 0.55;
export const ACE_SPECIAL_TELEGRAPH_SEC = 0.78;
export const ACE_SPECIAL_CD_P1 = 6.0;
export const ACE_SPECIAL_CD_P2 = 4.5;
export const ACE_PHASE2_PACE_MULT = 1.16;

const DEFAULT_ACE_PROFILE: AceMinibossProfile = {
  name: 'Ace Wing Commander',
  subtitle: 'Elite Squadron Leader',
  accentHex: '#F5B041',
  signatureLabel: 'Ace Barrage',
};

const ACE_MINIBOSS_PROFILES: Partial<Record<EnemyKind, AceMinibossProfile>> = {
  calico_bomber: {
    name: 'Capt. Marigold "Ironpaw"',
    subtitle: 'Sky Armada Dreadnought Ace',
    accentHex: '#F5B041',
    signatureLabel: 'Broadside Flak',
  },
  spider_weaver: {
    name: 'Duchess Gossamer',
    subtitle: 'Silken Loom Ace',
    accentHex: '#C084FC',
    signatureLabel: 'Spindle Crossfire',
  },
  magma_tortie: {
    name: 'Forge-Captain Cinder',
    subtitle: 'Slag Crucible Ace',
    accentHex: '#FB923C',
    signatureLabel: 'Crucible Eruption',
  },
  hell_gargoyle: {
    name: 'Warden Brimstone',
    subtitle: 'Sanctum Chain-Hook Ace',
    accentHex: '#F43F5E',
    signatureLabel: 'Sanctum Guillotine',
  },
  void_maine_coon: {
    name: 'Admiral Umbra',
    subtitle: 'Abyssal Gravity Ace',
    accentHex: '#818CF8',
    signatureLabel: 'Event Horizon',
  },
  light_bastion_shorthair: {
    name: 'Preceptor Aurelia',
    subtitle: 'Solar Bulwark Ace',
    accentHex: '#FDE047',
    signatureLabel: 'Cathedral Halo',
  },
  vault_persian: {
    name: 'Madam Tumbler',
    subtitle: 'Keeper of the Combination',
    accentHex: '#D4AF5F',
    signatureLabel: 'Double Ladder',
  },
  card_bouncer: {
    name: '"Tiny" McGraw',
    subtitle: 'Back-Room Doorman',
    accentHex: '#F5B041',
    signatureLabel: 'Cut the Deck',
  },
  card_dealer: {
    name: 'Queenie Vance',
    subtitle: 'Three-Card Ace',
    accentHex: '#FB7185',
    signatureLabel: 'Find the Lady',
  },
  void_eclipse: {
    name: 'Contessa Corona',
    subtitle: 'Keeper of the Black Moon',
    accentHex: '#FBBF24',
    signatureLabel: 'Totality',
  },
  void_tuxedo: {
    name: 'Count Midnight',
    subtitle: 'First Blade of the Dark',
    accentHex: '#C4B5FD',
    signatureLabel: 'Midnight Volley',
  },
};

export function getAceMinibossProfile(kind: EnemyKind): AceMinibossProfile {
  return ACE_MINIBOSS_PROFILES[kind] ?? DEFAULT_ACE_PROFILE;
}

/**
 * Returns the behavior clock multiplier for an Ace Miniboss (faster tempo in Phase 2).
 */
export function getAcePhasePaceMult(e: EnemyUnit): number {
  return e.isMiniboss && e.phase >= 2 ? ACE_PHASE2_PACE_MULT : 1;
}

function triggerAcePhase2(rt: EngineRuntime, e: EnemyUnit): void {
  const w = rt.world;
  const profile = getAceMinibossProfile(e.kind);

  e.phase = 2;
  e.phaseShiftTimer = 0.65;
  e.invulnTimer = 0.55;
  e.aceSpecialTelegraph = 0;
  e.aceSpecialCooldown = 1.65;

  // Reforge partial armor plating for a second tactical armor-break window
  if (e.maxArmor > 0) {
    e.armor = Math.max(e.armor, Math.round(e.maxArmor * 0.45));
    e.armorBrokenTimer = 0;
  }

  spawnBlastRing(w, e.x, e.y, 118, profile.accentHex, true);
  spawnExplosionParticles(w, e.x, e.y, profile.accentHex, 24);
  w.shakeMagnitude = Math.max(w.shakeMagnitude, 9);
  soundEngine.playBossHorn();
  spawnFloatingText(
    w,
    e.x,
    e.y - e.radius - 18,
    'PHASE 2 · OVERDRIVE!',
    profile.accentHex,
    1.3
  );

  // Wingman Scramble: summon a flanking pair of act-appropriate light escorts with full warnings
  const enc = w.activeEncounter;
  if (!e.aceReinforcementsCalled && enc && !enc.flight) {
    e.aceReinforcementsCalled = true;
    const [lightKind] = getRegularKinds(enc);
    const ab = w.arenaBounds;
    const midY = Math.max(ab.minY + 110, Math.min(ab.maxY - 180, e.y + 30));
    w.spawnWarnings.push(
      {
        kind: lightKind,
        edge: 'left',
        x: ab.minX - 24,
        y: midY,
        timer: SPAWN_WARNING_SEC,
        maxTimer: SPAWN_WARNING_SEC,
        isElite: false,
      },
      {
        kind: lightKind,
        edge: 'right',
        x: ab.maxX + 24,
        y: midY,
        timer: SPAWN_WARNING_SEC,
        maxTimer: SPAWN_WARNING_SEC,
        isElite: false,
      }
    );
  }
}

function fireRadialWithGap(
  rt: EngineRuntime,
  e: EnemyUnit,
  count: number,
  speed: number,
  style: EnemyBulletStyle,
  gapCenter: number,
  gapHalfAngle: number,
  atk: ReturnType<typeof getScaledEnemyAttack>,
  lifetime = 5.0
): void {
  const w = rt.world;
  for (let i = 0; i < count; i += 1) {
    const a = gapCenter + (i / count) * Math.PI * 2;
    let diff = a - gapCenter;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    if (Math.abs(diff) < gapHalfAngle) continue;
    spawnEnemyBullet(
      w,
      e.x + Math.cos(a) * 18,
      e.y + Math.sin(a) * 18,
      a,
      speed,
      ENEMY_BULLET_RADII[style],
      style,
      atk,
      lifetime,
      undefined,
      undefined,
      true,
      e.kind
    );
  }
}

function fireAceSignatureManeuver(
  rt: EngineRuntime,
  e: EnemyUnit,
  angleToPlayer: number
): void {
  const w = rt.world;
  const isP2 = e.phase >= 2;
  const aim = e.aceSpecialAngle ?? angleToPlayer;
  const profile = getAceMinibossProfile(e.kind);
  const atk = getScaledEnemyAttack('boss_spread', e.level, true);

  spawnBlastRing(w, e.x, e.y, isP2 ? 96 : 74, profile.accentHex, false);
  spawnExplosionParticles(w, e.x, e.y, profile.accentHex, 14);
  e.recoilTimer = 0.2;

  switch (e.kind) {
    case 'calico_bomber': {
      // Broadside Flak Curtain: twin staggered fans with clean weave spacing. P2 adds a Yarn Snare, not more yarn
      const fastCount = 5;
      const slowCount = 4;
      for (let i = 0; i < fastCount; i += 1) {
        const off = (i - (fastCount - 1) * 0.5) * 0.16;
        spawnEnemyBullet(
          w,
          e.x + Math.cos(aim + off) * 20,
          e.y + Math.sin(aim + off) * 20,
          aim + off,
          250,
          ENEMY_BULLET_RADII.amber_yarn,
          'amber_yarn',
          atk,
          5.0,
          undefined,
          undefined,
          true,
          e.kind
        );
      }
      for (let i = 0; i < slowCount; i += 1) {
        const off = (i - (slowCount - 1) * 0.5) * 0.16;
        spawnEnemyBullet(
          w,
          e.x + Math.cos(aim + off) * 14,
          e.y + Math.sin(aim + off) * 14,
          aim + off,
          178,
          ENEMY_BULLET_RADII.amber_yarn,
          'amber_yarn',
          atk,
          5.4,
          undefined,
          undefined,
          true,
          e.kind
        );
      }
      if (isP2) {
        const mx = Math.max(120, Math.min(WORLD_W - 120, w.player.x + e.orbitDir * 72));
        const my = Math.max(150, Math.min(WORLD_H - 120, w.player.y - 68));
        const toPlayer = Math.atan2(w.player.y - my, w.player.x - mx);
        w.haloMines.push({
          ownerEnemyId: e.id,
          ownerKind: 'calico_bomber',
          x: mx,
          y: my,
          currentRadius: 22,
          centerSafeRadius: 60,
          maxRadius: 230,
          expandSpeed: 132,
          ringThickness: 11,
          gapAngle: toPlayer - e.orbitDir * 0.65,
          gapHalfAngle: (26 * Math.PI) / 180,
          visualStyle: 'yarn_snare',
          age: 0,
          telegraphSec: 0.65,
          damage: atk.damage,
          accuracy: atk.accuracy,
          isBoss: true,
        });
      }
      soundEngine.playLavaBurst();
      break;
    }

    case 'spider_weaver': {
      // Spindle Crossfire: notched silk ring + fast venom triplet + predictive sticky web
      fireRadialWithGap(
        rt,
        e,
        isP2 ? 14 : 11,
        205,
        'silk_bolus',
        aim + e.orbitDir * 0.45,
        0.38,
        atk
      );
      for (const off of [-0.15, 0, 0.15]) {
        spawnEnemyBullet(
          w,
          e.x,
          e.y,
          aim + off,
          270,
          ENEMY_BULLET_RADII.venom_orb,
          'venom_orb',
          atk,
          4.8,
          undefined,
          undefined,
          true,
          e.kind
        );
      }
      const leadX = Math.max(96, Math.min(WORLD_W - 96, w.player.x + w.player.vx * 0.42));
      const leadY = Math.max(120, Math.min(WORLD_H - 96, w.player.y + w.player.vy * 0.42));
      if (w.webSlowZones.length >= MAX_WEB_SLOW_ZONES) w.webSlowZones.shift();
      w.webSlowZones.push({
        x: leadX,
        y: leadY,
        radius: isP2 ? 86 : 76,
        age: 0,
        telegraphSec: 0.45,
        duration: 5.0,
        slowMult: 0.72,
        seed: e.id * 1.3 + w.totalTime,
      });
      soundEngine.playThermalCharge();
      break;
    }

    case 'magma_tortie': {
      // Crucible Eruption: notched pyro ring + staggered lava fissures bracketing Barnaby
      fireRadialWithGap(
        rt,
        e,
        isP2 ? 15 : 12,
        208,
        'pyro_ring_orb',
        aim + e.orbitDir * 0.5,
        0.4,
        atk
      );
      const fissAtk = getScaledEnemyAttack('lava_fissure', e.level, true);
      const offsets = isP2 ? [-76, 0, 76] : [-58, 58];
      const perpX = -Math.sin(aim);
      const perpY = Math.cos(aim);
      for (const off of offsets) {
        if (w.lavaFissures.length >= 5) break;
        const fx = Math.max(96, Math.min(WORLD_W - 96, w.player.x + perpX * off));
        const fy = Math.max(160, Math.min(WORLD_H - 80, w.player.y + perpY * off));
        w.lavaFissures.push({
          x: fx,
          y: fy,
          radius: isP2 ? 64 : 56,
          age: 0,
          duration: 1.08,
          damage: fissAtk.damage,
          accuracy: fissAtk.accuracy,
        });
      }
      soundEngine.playLavaBurst();
      break;
    }

    case 'hell_gargoyle': {
      // Sanctum Guillotine: twin converging wing-pincer bone lances + fast center spike
      const perpX = -Math.sin(aim);
      const perpY = Math.cos(aim);
      const wingOffsets = isP2 ? [-44, 44] : [-36, 36];
      const fan = isP2 ? [-0.22, -0.08, 0.08, 0.22] : [-0.18, 0, 0.18];
      for (const wOff of wingOffsets) {
        const ox = e.x + perpX * wOff;
        const oy = e.y + perpY * wOff;
        const localAim = Math.atan2(w.player.y - oy, w.player.x - ox);
        for (const fOff of fan) {
          spawnEnemyBullet(
            w,
            ox,
            oy,
            localAim + fOff,
            258,
            ENEMY_BULLET_RADII.bone_lance,
            'bone_lance',
            atk,
            4.2,
            undefined,
            undefined,
            true,
            e.kind
          );
        }
      }
      soundEngine.playCleaverSlash();
      break;
    }

    case 'void_maine_coon': {
      // Event Horizon Pulse: splitting Void Orb cross + Void Gravity Well ahead of player
      const orbCount = isP2 ? 6 : 4;
      const splitSpec = {
        style: 'void_star' as EnemyBulletStyle,
        count: 6,
        speed: 172,
      };
      for (let i = 0; i < orbCount; i += 1) {
        const a = aim + (i / orbCount) * Math.PI * 2 + Math.PI / orbCount;
        spawnEnemyBullet(
          w,
          e.x + Math.cos(a) * 18,
          e.y + Math.sin(a) * 18,
          a,
          172,
          ENEMY_BULLET_RADII.void_orb,
          'void_orb',
          atk,
          1.45,
          splitSpec,
          undefined,
          true,
          e.kind
        );
      }
      if (w.runeSeals.length < 4) {
        const wellAtk = getScaledEnemyAttack('void_well', e.level, true);
        const wx = Math.max(105, Math.min(WORLD_W - 105, w.player.x + w.player.vx * 0.35));
        const wy = Math.max(150, Math.min(WORLD_H - 96, w.player.y + w.player.vy * 0.35));
        w.runeSeals.push({
          x: wx,
          y: wy,
          radius: isP2 ? 90 : 80,
          age: 0,
          duration: 1.5,
          damage: wellAtk.damage,
          accuracy: wellAtk.accuracy,
          isVoidWell: true,
          pullStrength: isP2 ? 120 : 104,
        });
      }
      soundEngine.playThermalCharge();
      break;
    }

    case 'light_bastion_shorthair': {
      // Cathedral Ricochet Halo: wall-bouncing Solar Disc cross + a notched halo closing in on the player
      const discCount = isP2 ? 6 : 4;
      for (let i = 0; i < discCount; i += 1) {
        const a = aim + (i / discCount) * Math.PI * 2 + Math.PI / 4;
        spawnEnemyBullet(
          w,
          e.x + Math.cos(a) * 22,
          e.y + Math.sin(a) * 22,
          a,
          236,
          ENEMY_BULLET_RADII.solar_disc,
          'solar_disc',
          atk,
          5.2,
          undefined,
          undefined,
          true,
          e.kind,
          { bouncesRemaining: 1 }
        );
      }
      spawnImplodingHalo(w, e, {
        startRadius: isP2 ? 255 : 230,
        speed: isP2 ? 162 : 146,
        telegraphSec: 0.56,
        damage: atk.damage,
        accuracy: atk.accuracy,
        isBoss: true,
      });
      soundEngine.playHaloMineChime();
      break;
    }

    case 'vault_persian': {
      // Double Ladder: two bullion bars at ±0.45 rad (Phase 2: ±0.3 rad), drops half a step apart.
      const spread = isP2 ? 0.3 : 0.45;
      const angles = [aim - spread, aim + spread];
      const useLadder = canFitKinematicVolley(w, 'ladder', 2);
      const barSpeed = 150 / ENEMY_BULLET_SPEED_MULT;
      const coinSpeed = 90 / ENEMY_BULLET_SPEED_MULT;
      for (let i = 0; i < angles.length; i += 1) {
        const a = angles[i];
        spawnEnemyBullet(
          w,
          e.x + Math.cos(a) * 24,
          e.y + Math.sin(a) * 24,
          a,
          barSpeed,
          ENEMY_BULLET_RADII.bullion_bar,
          'bullion_bar',
          atk,
          9.0,
          undefined,
          undefined,
          false,
          e.kind,
          undefined,
          useLadder
            ? {
                kind: 'ladder',
                triggerAt: 110,
                ladderDrops: 6,
                ladderOffsetPx: i === 1 ? 55 : 0,
                ladderMode: 0,
                ladderSide: 1,
                childSpeed: coinSpeed,
                childLifetime: 3.5,
              }
            : undefined
        );
      }
      soundEngine.playLavaBurst();
      break;
    }

    case 'card_bouncer': {
      // "Tiny" McGraw: Cut the Deck (P1) or Downward + Sideways set (P2) when lock is free; never overlap sets.
      if (canStartCardTableAttack(w) && !e.cardAceState?.followupSideWall) {
        spawnCardBouncerWallSet(w, e);
        e.dashTimer = 5.2;
      } else {
        const spreads = isP2 ? [-0.46, -0.23, 0, 0.23, 0.46] : [-0.36, -0.18, 0, 0.18, 0.36];
        for (const spread of spreads) {
          const a = aim + spread;
          spawnEnemyBullet(
            w,
            e.x + Math.cos(a) * 24,
            e.y + Math.sin(a) * 24,
            a,
            230 / ENEMY_BULLET_SPEED_MULT,
            ENEMY_BULLET_RADII.boss_diamond,
            'boss_diamond',
            atk,
            5.5,
            undefined,
            undefined,
            false,
            e.kind
          );
        }
        soundEngine.playRailSnap();
      }
      break;
    }

    case 'card_dealer': {
      // Queenie Vance: Find the Lady (P2) or Monte hand (P1) when lock is free, plus a crisp 3-card fan fallback.
      if (canStartCardTableAttack(w)) {
        spawnCardDealerHand(w, e, true);
        if (e.phase === 1) {
          e.cardAceState = { ...e.cardAceState, handChainLeft: Math.max(e.cardAceState?.handChainLeft ?? 0, 1) };
        }
      } else {
        for (const spread of [-0.26, 0, 0.26]) {
          const a = aim + spread;
          spawnEnemyBullet(
            w,
            e.x + Math.cos(a) * 20,
            e.y + Math.sin(a) * 20,
            a,
            215 / ENEMY_BULLET_SPEED_MULT,
            ENEMY_BULLET_RADII.boss_diamond,
            'boss_diamond',
            atk,
            5.5,
            undefined,
            undefined,
            false,
            e.kind
          );
        }
        soundEngine.playRailSnap();
      }
      break;
    }

    case 'void_eclipse':
    case 'void_tuxedo': {
      // Contessa Corona and Count Midnight: a fan between two moons, or between two sets of cuts.
      const lance = e.kind === 'void_tuxedo';
      const style = lance ? 'void_lance' : 'void_orb';
      const gap = lance ? 0.2 : 0.3;
      const count = isP2 ? 5 : 3;
      for (let i = 0; i < count; i += 1) {
        const a = aim + (i - (count - 1) / 2) * gap;
        spawnEnemyBullet(
          w, e.x + Math.cos(a) * 24, e.y + Math.sin(a) * 24, a, lance ? 270 : 165,
          ENEMY_BULLET_RADII[style], style, atk, 6, undefined, undefined, false, e.kind
        );
      }
      soundEngine.playRailSnap();
      break;
    }

    default: {
      fireRadialWithGap(rt, e, isP2 ? 12 : 9, 215, 'amber_yarn', aim, 0.42, atk);
      soundEngine.playLavaBurst();
      break;
    }
  }
}

/**
 * Ticks Ace Miniboss Phase 2 transition and telegraphed signature maneuvers.
 * Called once per frame from `updateEnemies` for living `isMiniboss` units.
 */
export function updateAceMiniboss(
  rt: EngineRuntime,
  e: EnemyUnit,
  dt: number,
  angleToPlayer: number,
  canFire: boolean
): void {
  if (!e.isMiniboss || e.hp <= 0 || e.pendingRemoval) return;

  // Phase 2 transition at 55% HP
  if (e.phase === 1 && e.hp / Math.max(1, e.maxHp) <= ACE_PHASE2_HP_THRESHOLD) {
    triggerAcePhase2(rt, e);
    return;
  }

  // Pause signature cooldown while invulnerable, frozen, or unable to fire
  if (!canFire || (e.invulnTimer ?? 0) > 0 || (e.frozenTimer ?? 0) > 0) return;

  // Active telegraph wind-up (hold normal cannon fire so the signature reads cleanly)
  if ((e.aceSpecialTelegraph ?? 0) > 0) {
    e.fireCooldown = Math.max(e.fireCooldown, 0.35);
    e.aceSpecialTelegraph = Math.max(0, (e.aceSpecialTelegraph ?? 0) - dt);
    // Track player during first half of windup, then lock aim so dodging is crisp
    if (e.aceSpecialTelegraph > ACE_SPECIAL_TELEGRAPH_SEC * 0.45) {
      e.aceSpecialAngle = angleToPlayer;
    }
    if (e.aceSpecialTelegraph <= 0) {
      fireAceSignatureManeuver(rt, e, angleToPlayer);
      e.fireCooldown = Math.max(e.fireCooldown, 1.05);
      e.aceSpecialCooldown = e.phase >= 2 ? ACE_SPECIAL_CD_P2 : ACE_SPECIAL_CD_P1;
    }
    return;
  }

  // Cooldown toward next signature maneuver
  const cd = (e.aceSpecialCooldown ?? ACE_SPECIAL_CD_P1 * 0.65) - dt;
  e.aceSpecialCooldown = cd;
  if (cd <= 0 && isInsideArena(rt.world, e.x, e.y, 28)) {
    e.aceSpecialTelegraph = ACE_SPECIAL_TELEGRAPH_SEC;
    e.aceSpecialAngle = angleToPlayer;
    e.fireCooldown = Math.max(e.fireCooldown, ACE_SPECIAL_TELEGRAPH_SEC + 0.25);
    soundEngine.playThermalCharge();
  }
}
