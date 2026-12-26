/**
 * Physical In-Combat Pickup Spawner & Magnet Collection (docs/FLIGHT_RULES.md).
 * Drops only Brass Scrip Coins, Repair Rivets, and Overcharge Cells — never ARPG gear.
 */
import { soundEngine } from '../audio';
import {
  spawnBlastRing,
  spawnFloatingText,
  WORLD_H,
  WORLD_W,
  type EnemyUnit,
  type LootDrop,
} from '../engineState';
import {
  OVERCHARGE_CELL_DURATION_SEC,
  REPAIR_RIVET_BASE_HEAL,
  rollInCombatPickupKind,
} from '../flight/inCombatDrops';
import type { EngineRuntime } from './runtime';

/** The Gilded Baron always drops this much. */
const BARON_PURSE_SCRIP = 25;

export function spawnDropForEnemyDeath(
  rt: EngineRuntime,
  enemy: EnemyUnit
): void {
  const w = rt.world;
  if (w.activeEncounter?.flight) return;
  const isBoss = enemy.kind.startsWith('boss_');
  const isElite = enemy.isElite || Boolean(enemy.isMiniboss);
  const isBaron = enemy.kind === 'treasure_cat';
  const dropRoll = Math.random();
  const baseChance = isBoss || isBaron ? 1.0 : isElite ? 0.65 : enemy.dropChance;

  if (dropRoll > baseChance) return;

  const hullRatio = w.player.hp / Math.max(1, w.player.maxHp);
  const hasSalvageRivets = w.ownedRelicIds.has('salvage_rivets');
  const isHeavyNode =
    w.activeEncounter?.nodeType === 'elite' || w.activeEncounter?.nodeType === 'boss';
  const maxRivetsInEncounter = (isHeavyNode ? 2 : 1) + (hasSalvageRivets ? 1 : 0);
  let kind = isBaron
    ? 'scrip_coin'
    : rollInCombatPickupKind(hullRatio, isElite || isBoss, hasSalvageRivets);
  if (kind === 'repair_rivet' && w.repairRivetsDroppedInEncounter >= maxRivetsInEncounter) {
    kind = 'scrip_coin';
  }
  if (kind === 'repair_rivet') {
    w.repairRivetsDroppedInEncounter += 1;
  }

  const angle = Math.random() * Math.PI * 2;
  const spd = 65 + Math.random() * 45;
  const scripVal = isBaron ? BARON_PURSE_SCRIP : isBoss ? 18 : isElite ? 10 : 5;

  const drop: LootDrop = {
    id: w.nextLootId++,
    x: enemy.x,
    y: enemy.y,
    vx: Math.cos(angle) * spd,
    vy: Math.sin(angle) * spd,
    age: 0,
    maxAge: 14,
    kind,
    rarity:
      kind === 'overcharge_cell'
        ? 'magic'
        : kind === 'repair_rivet'
          ? 'rare'
          : 'common',
    label:
      kind === 'scrip_coin'
        ? `+${scripVal} Scrip`
        : kind === 'repair_rivet'
          ? '+Hull Rivet'
          : 'OVERCHARGE!',
    amount:
      kind === 'scrip_coin'
        ? scripVal
        : kind === 'repair_rivet'
          ? REPAIR_RIVET_BASE_HEAL + (hasSalvageRivets ? 4 : 0)
          : OVERCHARGE_CELL_DURATION_SEC +
            (w.ownedRelicIds.has('rivet_patch_kit') ? 2.0 : 0),
  };

  w.lootDrops.push(drop);
}

export function updateLoot(rt: EngineRuntime, dt: number): void {
  const w = rt.world;
  const p = w.player;
  const magnetRadius = w.defenseProfile.pickupMagnetRadius;
  const magnetR2 = magnetRadius * magnetRadius;

  const wonFight = w.bossLootWindowSec > 0 || w.victoryExitSec > 0;

  for (let i = w.lootDrops.length - 1; i >= 0; i -= 1) {
    const d = w.lootDrops[i];
    d.age += dt;
    if (d.age >= d.maxAge) {
      w.lootDrops.splice(i, 1);
      continue;
    }

    d.vx *= Math.pow(0.92, dt * 60);
    d.vy *= Math.pow(0.92, dt * 60);

    const dx = p.x - d.x;
    const dy = p.y - d.y;
    const dist2 = dx * dx + dy * dy;

    // Auto-pull pickups when inside magnet range or once the fight is won
    if (dist2 <= magnetR2 || wonFight) {
      const dist = Math.max(1, Math.sqrt(dist2));
      const pullSpd = w.victoryExitSec > 0 ? 1100 : wonFight ? 520 : 340;
      d.vx = (dx / dist) * pullSpd;
      d.vy = (dy / dist) * pullSpd;
    }

    d.x = Math.max(24, Math.min(WORLD_W - 24, d.x + d.vx * dt));
    d.y = Math.max(24, Math.min(WORLD_H - 24, d.y + d.vy * dt));

    if (dist2 <= 28 * 28) {
      w.lootCollectedCount += 1;
      soundEngine.playPickup();

      if (d.kind === 'scrip_coin') {
        w.scripCollectedInEncounter += d.amount;
        w.score += d.amount * 5;
        spawnFloatingText(w, d.x, d.y - 14, `+${d.amount} SCRIP`, '#FBBF24', 0.9);
      } else if (d.kind === 'repair_rivet') {
        const before = p.hp;
        p.hp = Math.min(p.maxHp, p.hp + d.amount);
        const healed = Math.round(p.hp - before);
        spawnFloatingText(
          w,
          d.x,
          d.y - 14,
          healed > 0 ? `+${healed} HULL` : 'HULL FULL',
          '#34D399',
          0.95
        );
      } else if (d.kind === 'overcharge_cell') {
        w.overchargeCellTimer = Math.max(w.overchargeCellTimer, d.amount);
        if (w.ownedRelicIds.has('rivet_patch_kit')) {
          p.hp = Math.min(p.maxHp, p.hp + 5);
        }
        spawnBlastRing(w, p.x, p.y, 70, '#38BDF8', true);
        spawnFloatingText(w, d.x, d.y - 18, 'OVERCHARGE CELL!', '#38BDF8', 1.05);
      }

      w.lootDrops.splice(i, 1);
    }
  }
}
