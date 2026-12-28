/**
 * Blasts that are the weapon's own attack: Clockwork Mine, Gravity Vortex's opening burst, Vitriol's splash.
 *
 * Every enemy in the blast takes a direct hit: it can crit, and it gets the gun's statuses. What would
 * multiply with the size of the crowd (relays, chain lightning, crit relics) happens once per blast, on the
 * enemy that set it off or is nearest its centre. That cap, not weaker hits, is what keeps blasts from running away (ORD-R12).
 */
import { soundEngine } from '../audio';
import { EnemyUnit, EngineWorldState, PlayerBullet } from '../engineState';
import { onRelicBulletHit } from '../relics/relicHooks';
import { arcChainOf, fireArcChain } from './arcChain';
import { applyChargeStatus, triggerChargeDischarge } from './chargeStatus';
import { applyCorrosiveStatus } from './corrosiveStatus';
import { applyRimeAndShatter } from './cryoStatus';
import { fireTriggerPayload } from './emitCast';
import { dealEnemyDamage, shouldFireTriggerOnEnemy } from './enemyDamage';
import { stackDot } from './dotStacking';
import { getVolleyPower } from './volleyFalloff';

export interface Blast {
  x: number;
  y: number;
  radius: number;
  /** Share of an enemy's own radius that counts toward being inside. */
  reach: number;
  damage: number;
  /** Already hit by the shot itself, which also spent the once-per-blast effects. -1 when nothing was. */
  directHitEnemyId: number;
  /** Set it off, so it is hit first and always, even when its size kept its centre out of the blast. */
  trippedBy?: EnemyUnit;
  /** Acid stacks per enemy, when not the shot's own. */
  corrosiveStacks?: number;
  /** Damage the acid burn is based on, when not the blast's own. */
  corrosiveSeedDamage?: number;
  /** Damage a burn is based on, when not the blast's own. */
  igniteSeedDamage?: number;
  armorBonusMult?: number;
  /** Fires On-Hit and On-Crit links. Off when the blast hands them to a zone. */
  firesLinks?: boolean;
  onEnemyDeath: (e: EnemyUnit) => void;
}

export function blastEnemies(world: EngineWorldState, b: PlayerBullet, blast: Blast): void {
  const { x, y, radius, reach, directHitEnemyId, onEnemyDeath } = blast;
  const targets: { enemy: EnemyUnit; dist2: number }[] = [];
  for (const enemy of world.enemies) {
    if (enemy.id === directHitEnemyId || enemy.hp <= 0) continue;
    if (enemy === blast.trippedBy) {
      targets.push({ enemy, dist2: 0 });
      continue;
    }
    const dist2 = (enemy.x - x) ** 2 + (enemy.y - y) ** 2;
    if (dist2 <= (radius + enemy.radius * reach) ** 2) targets.push({ enemy, dist2 });
  }
  targets.sort((p, q) => p.dist2 - q.dist2);

  let isPrimary = directHitEnemyId < 0;
  for (const { enemy } of targets) {
    // An earlier hit's chain or discharge may have killed it.
    if (enemy.hp <= 0) continue;
    hitEnemy(world, b, enemy, blast, isPrimary, onEnemyDeath);
    isPrimary = false;
  }
}

function hitEnemy(
  world: EngineWorldState,
  b: PlayerBullet,
  e: EnemyUnit,
  blast: Blast,
  isPrimary: boolean,
  onEnemyDeath: (e: EnemyUnit) => void
): void {
  let dmg = blast.damage;
  const isCrit = b.critChance > 0 && Math.random() < b.critChance;
  if (isCrit) {
    dmg = Math.round(dmg * b.critMult);
    soundEngine.playCritPing();
  }
  if (b.burningBonusMult > 0 && (e.igniteTimer > 0 || e.scorchedTimer > 0)) {
    dmg = Math.round(dmg * (1 + b.burningBonusMult));
  }
  if (e.sunderTimer > 0 && e.sunderBonus > 0) dmg = Math.round(dmg * (1 + e.sunderBonus));

  const volleyPower = getVolleyPower(world, b.rootShotId, e.id);
  if (volleyPower < 1) {
    dmg = Math.max(1, Math.round(dmg * volleyPower));
  }

  const armorBonusMult = Math.max(blast.armorBonusMult ?? 1, 1 + b.armorShredMult);
  dealEnemyDamage(world, e, dmg, b.sourceArchetype, b.depth, 'direct', true, armorBonusMult);
  e.hitFlash = isCrit ? 0.11 : 0.08;
  if (isPrimary) onRelicBulletHit(world, e, b.sourceArchetype, isCrit, onEnemyDeath);

  if (e.hp > 0) {
    if (b.igniteDpsMult > 0 && b.igniteDuration > 0) {
      const dotThermalMult = b.burningBonusMult > 0 ? 1 + b.burningBonusMult * 0.65 : 1;
      const seed = blast.igniteSeedDamage ?? dmg;
      e.igniteDps = stackDot(e.igniteDps, seed * b.igniteDpsMult * dotThermalMult, b.burnStackMax);
      e.igniteTimer = Math.max(e.igniteTimer, b.igniteDuration);
      world.metrics.statusAppsTotal += 1;
    }
    if (b.sunderDuration > 0 && b.sunderBonusMult > 0) {
      e.sunderTimer = Math.max(e.sunderTimer, b.sunderDuration);
      e.sunderBonus = Math.max(e.sunderBonus, b.sunderBonusMult);
      world.metrics.statusAppsTotal += 1;
    }
    if (b.chargeOnHit > 0) applyChargeStatus(world, e, b.chargeOnHit);
    if (isCrit) {
      triggerChargeDischarge(world, e, dmg, b.sourceArchetype, b.depth, b.overchargeLevel > 0, onEnemyDeath);
    }
  }
  if (isPrimary) fireArcChain(world, arcChainOf(b), e, dmg, onEnemyDeath);

  applyRimeAndShatter(
    world,
    e,
    dmg,
    isCrit,
    b.rimeStacksOnHit,
    b.shatterBonusMult,
    b.shatterSplintersAdd,
    false,
    1,
    b.sourceArchetype,
    b.depth,
    isPrimary ? b.triggers : [],
    b.angle,
    onEnemyDeath,
    b.rootShotId
  );
  applyCorrosiveStatus(
    world,
    e,
    blast.corrosiveSeedDamage ?? dmg,
    blast.corrosiveStacks ?? b.corrosiveStacksOnHit,
    b.corrosiveDpsMult,
    b.corrosiveTickSpeedMult,
    b.corrosiveBoilMult,
    b.sourceArchetype,
    b.depth,
    onEnemyDeath
  );

  if (isPrimary && blast.firesLinks && b.triggers.length > 0 && shouldFireTriggerOnEnemy(world, e)) {
    const aim = Math.atan2(e.y - blast.y, e.x - blast.x);
    for (const trig of b.triggers) {
      if (trig.event === 'onHit' || (trig.event === 'onCrit' && isCrit)) {
        fireTriggerPayload(world, trig, blast.x, blast.y, aim, -1, onEnemyDeath, b.rootShotId);
      }
    }
  }
  if (e.hp <= 0) onEnemyDeath(e);
}
