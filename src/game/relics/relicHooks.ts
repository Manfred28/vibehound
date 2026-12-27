/**
 * Runtime Combat Hooks for Relics (docs/RELIC_RULES.md).
 * All secondary procs obey ORD-R12 (never crit, apply Charge, or recurse).
 */

import {
  spawnBlastRing,
  spawnFloatingText,
  type EnemyUnit,
  type EngineWorldState,
} from '../engineState';
import { shaveDashCooldown } from '../flight/barrelRoll';
import { dealEnemyDamage } from '../ordnance/enemyDamage';
import type { ProjectileArchetype, RelicId } from '../types';

export function onRelicBulletHit(
  world: EngineWorldState,
  enemy: EnemyUnit,
  archetype: ProjectileArchetype,
  isCrit: boolean,
  onEnemyDeath: (e: EnemyUnit) => void
): void {
  const relics = world.ownedRelicIds;

  // Spring-Loaded Breech: crits shave 0.15s off Barrel-Roll cooldown
  if (isCrit && relics.has('spring_loaded_breech')) {
    shaveDashCooldown(world, world.activeEncounter?.flight?.critRollSec ?? 0.15);
  }

  // Volatile Primer: crits explode for 18 secondary splash damage
  if (isCrit && relics.has('volatile_primer')) {
    spawnBlastRing(world, enemy.x, enemy.y, 72, '#F43F5E', true);
    const r2 = 72 * 72;
    for (let i = 0; i < world.enemies.length; i += 1) {
      const other = world.enemies[i];
      if (other.id === enemy.id || other.hp <= 0 || other.pendingRemoval) continue;
      const dx = other.x - enemy.x;
      const dy = other.y - enemy.y;
      if (dx * dx + dy * dy <= r2) {
        dealEnemyDamage(world, other, 18, archetype, 0, 'secondary', false, 1);
        other.hitFlash = Math.max(other.hitFlash, 0.08);
        if (other.hp <= 0) onEnemyDeath(other);
      }
    }
  }

  // Static Siphon: lightning crits restore +4 flat Shield (1.5s ICD)
  if (
    isCrit &&
    relics.has('static_siphon') &&
    (archetype === 'arc_spark' || archetype === 'ball_lightning') &&
    world.player.staticSiphonIcd <= 0
  ) {
    world.player.staticSiphonIcd = 1.5;
    world.player.shield = Math.min(
      Math.max(world.player.maxShield, 20),
      world.player.shield + 4
    );
    world.player.shieldFlash = 0.25;
  }

  // Thermal Shock: Cryo or Lightning hit on a Burning enemy pops a 32-damage steam burst
  if (
    relics.has('thermal_shock') &&
    enemy.igniteTimer > 0 &&
    (archetype === 'hoarfrost_needle' ||
      archetype === 'glacial_pincer' ||
      archetype === 'cryo_spire' ||
      archetype === 'arc_spark' ||
      archetype === 'ball_lightning')
  ) {
    enemy.igniteTimer = Math.max(0, enemy.igniteTimer - 0.8);
    spawnBlastRing(world, enemy.x, enemy.y, 82, '#FB923C', true);
    spawnFloatingText(world, enemy.x, enemy.y - 22, 'THERMAL SHOCK!', '#FB923C', 0.65);
    dealEnemyDamage(world, enemy, 32, archetype, 0, 'secondary', false, 1);
    enemy.hitFlash = Math.max(enemy.hitFlash, 0.1);
    if (enemy.hp <= 0) onEnemyDeath(enemy);
  }
}

export function onRelicEnemyKilled(
  world: EngineWorldState,
  enemy: EnemyUnit
): void {
  const relics = world.ownedRelicIds;

  // Alchemical Condenser: spread Burn / Acid to nearest living enemy on kill
  if (
    relics.has('alchemical_condenser') &&
    (enemy.igniteTimer > 0 || (enemy.corrodedStacks ?? 0) > 0)
  ) {
    let nearest: EnemyUnit | null = null;
    let bestD2 = 220 * 220;
    for (let i = 0; i < world.enemies.length; i += 1) {
      const other = world.enemies[i];
      if (other.id === enemy.id || other.hp <= 0 || other.pendingRemoval) continue;
      const d2 = (other.x - enemy.x) ** 2 + (other.y - enemy.y) ** 2;
      if (d2 < bestD2) {
        bestD2 = d2;
        nearest = other;
      }
    }
    if (nearest) {
      if (enemy.igniteTimer > 0) {
        nearest.igniteTimer = Math.max(nearest.igniteTimer, 2.2);
        nearest.igniteDps = Math.max(nearest.igniteDps, enemy.igniteDps);
      }
      if ((enemy.corrodedStacks ?? 0) > 0) {
        nearest.corrodedStacks = Math.min(8, (nearest.corrodedStacks ?? 0) + 2);
        nearest.corrodedTimer = Math.max(nearest.corrodedTimer ?? 0, 3.2);
      }
    }
  }
}

export function getRelicEncounterClearHullHeal(relicIds: readonly RelicId[]): number {
  let heal = 0;
  if (relicIds.includes('lucky_aviator_scarf')) heal += 10;
  return heal;
}

export function getRelicSkipDraftScripBonus(relicIds: readonly RelicId[]): number {
  return relicIds.includes('scavengers_habit') ? 35 : 20;
}

export function getRelicBazaarDiscountPct(relicIds: readonly RelicId[]): number {
  return relicIds.includes('barons_signet') ? 20 : 0;
}

export function getRelicNodeClearScripBonus(
  relicIds: readonly RelicId[],
  isElite: boolean
): number {
  let bonus = 0;
  if (relicIds.includes('golden_compass')) bonus += 12;
  if (isElite && relicIds.includes('warrant_hunter')) bonus += 25;
  return bonus;
}

export function getRelicHangarRepairFraction(relicIds: readonly RelicId[]): number {
  return relicIds.includes('field_canteen') ? 0.55 : 0.4;
}
