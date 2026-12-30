import { beforeEach, describe, expect, it } from 'vitest';
import { getEnemyHandler, type EnemyBehaviorContext } from '../enemyRegistry';
import {
  createInitialWorldState,
  spawnDyingUnitFx,
  type EnemyKind,
  type EnemyUnit,
  type EngineWorldState,
} from '../engineState';
import {
  BASE_DASH_DURATION_SEC,
  DASH_RECOVERY_SEC,
  tickBarrelRoll,
  tryStartBarrelRoll,
} from '../flight/barrelRoll';
import {
  computeBarrelRollKinematics,
  computeDyingUnitPhase,
  computePreFireCharge,
  tickDyingUnits,
} from '../unitAnimations';

function makeTestEnemy(kind: EnemyKind, overrides: Partial<EnemyUnit> = {}): EnemyUnit {
  return {
    id: 1,
    kind,
    level: 1,
    x: 640,
    y: 220,
    vx: 0,
    vy: 0,
    targetX: 640,
    targetY: 220,
    angle: Math.PI / 2,
    radius: 22,
    hp: 400,
    maxHp: 400,
    armor: 0,
    maxArmor: 0,
    armorBrokenTimer: 0,
    scoreValue: 50,
    dropChance: 0.1,
    isElite: false,
    isMiniboss: false,
    fireCooldown: 0.05,
    stateTimer: 1.5,
    orbitDir: 1,
    phase: 1,
    telegraphTimer: 0,
    telegraphAngle: Math.PI / 2,
    burstShotsLeft: 0,
    burstTimer: 0,
    burstDir: 1,
    dashState: 'idle',
    dashDirX: 0,
    dashDirY: 1,
    hitFlash: 0,
    recoilTimer: 0,
    spawnAnimTimer: 0,
    igniteTimer: 0,
    igniteDps: 0,
    scorchedTimer: 0,
    scorchedBonus: 0,
    sunderTimer: 0,
    sunderBonus: 0,
    chillTimer: 0,
    chillStacks: 0,
    freezeTimer: 0,
    freezeImmunityTimer: 0,
    corrodeStacks: 0,
    corrodeTimer: 0,
    chargeStacks: 0,
    chargeTimer: 0,
    pendingRemoval: false,
    ...overrides,
  } as EnemyUnit;
}

describe('Three-Moment Motion (Anticipation -> Execution -> Recovery)', () => {
  let world: EngineWorldState;

  beforeEach(() => {
    world = createInitialWorldState();
    world.player.x = 640;
    world.player.y = 520;
    world.player.aimAngle = -Math.PI / 2;
  });

  describe('Player Barrel-Roll 3-moment kinematics', () => {
    it('progresses cleanly through anticipation, inverted execution apex, recovery, and none', () => {
      const dur = BASE_DASH_DURATION_SEC;

      // Moment 1: Anticipation (opening 16% of dash)
      const ant = computeBarrelRollKinematics(dur * 0.92, dur, 0, 1);
      expect(ant.phase).toBe('anticipation');
      expect(ant.scaleX).toBeLessThan(1);
      expect(ant.extraRot).toBeLessThan(0); // counter-bank against rollSign +1
      expect(ant.offsetY).toBeGreaterThan(0); // slight tuck aft

      // Moment 2: Execution (inverted apex mid-roll)
      const execApex = computeBarrelRollKinematics(dur * 0.42, dur, 0, 1);
      expect(execApex.phase).toBe('execution');
      expect(execApex.scaleX).toBeLessThan(0); // axial inversion through 180 deg
      expect(execApex.bellyShade).toBeGreaterThan(0);
      expect(execApex.liftScale).toBeGreaterThan(1);
      expect(execApex.rollGlow).toBeGreaterThan(0.5);

      // Moment 3: Recovery (post-dash wing-leveling spring)
      const rec = computeBarrelRollKinematics(0, dur, DASH_RECOVERY_SEC * 0.65, 1);
      expect(rec.phase).toBe('recovery');
      expect(rec.scaleX).toBeGreaterThan(1); // subtle settling spread
      expect(rec.recoveryProgress).toBeGreaterThan(0);
      expect(rec.recoveryProgress).toBeLessThan(1);

      // Rest state
      const idle = computeBarrelRollKinematics(0, dur, 0, 1);
      expect(idle.phase).toBe('none');
      expect(idle.scaleX).toBe(1);
      expect(idle.extraRot).toBe(0);
    });

    it('sets dashRollSign from lateral input and transitions into dashRecoveryTimer when i-frames end', () => {
      // Aiming straight up (-PI/2): moving left (-1, 0) is sideways < 0 => rollSign -1
      const started = tryStartBarrelRoll(world, { moveX: -1, moveY: 0, pressedDash: true });
      expect(started).toBe(true);
      expect(world.player.dashTimer).toBeCloseTo(world.defenseProfile.dashDurationSec, 5);
      expect(world.player.dashRollSign).toBe(-1);
      expect(world.player.dashRecoveryTimer).toBe(0);

      // Advance through full dash duration
      const step = 1 / 60;
      for (let i = 0; i < 16; i += 1) {
        tickBarrelRoll(world, step);
      }
      expect(world.player.dashTimer).toBe(0);
      expect(world.player.dashRecoveryTimer).toBeGreaterThan(0);
      expect(world.player.dashRecoveryTimer).toBeLessThanOrEqual(DASH_RECOVERY_SEC);

      // Advance past recovery
      for (let i = 0; i < 20; i += 1) {
        tickBarrelRoll(world, step);
      }
      expect(world.player.dashRecoveryTimer).toBe(0);
    });
  });

  describe('Enemy Death 3-moment cosmetic sequence', () => {
    it('steps through anticipation swell, execution biome burst, recovery fade, and pool release', () => {
      const enemy = makeTestEnemy('tabby_scout', { x: 500, y: 260, isElite: false });
      spawnDyingUnitFx(world, enemy);

      const du = world.dyingUnits[0];
      expect(du.active).toBe(true);
      expect(du.popped).toBe(false);
      expect(computeDyingUnitPhase(du)).toBe('anticipation');

      // Advance within anticipation (not yet popped)
      tickDyingUnits(world, 0.02);
      expect(du.popped).toBe(false);
      expect(computeDyingUnitPhase(du)).toBe('anticipation');

      // Cross anticipation -> execution boundary; should trigger biome death burst once
      tickDyingUnits(world, 0.06);
      expect(du.popped).toBe(true);
      expect(computeDyingUnitPhase(du)).toBe('execution');
      const activeParticles = world.particles.filter((pt) => pt.active).length;
      const activeRings = world.blastRings.filter((r) => r.active).length;
      expect(activeParticles).toBeGreaterThan(0);
      expect(activeRings).toBeGreaterThan(0);

      // Advance into recovery phase
      tickDyingUnits(world, 0.2);
      expect(du.active).toBe(true);
      expect(computeDyingUnitPhase(du)).toBe('recovery');

      // Complete sequence -> cleanly deactivated
      tickDyingUnits(world, 0.25);
      expect(du.active).toBe(false);
    });

    it('grants bosses a longer anticipation and recovery tail than regular mobs', () => {
      const mob = makeTestEnemy('tabby_scout', { id: 10 });
      const boss = makeTestEnemy('boss_zeppelin', { id: 11 });
      spawnDyingUnitFx(world, mob);
      spawnDyingUnitFx(world, boss);

      expect(world.dyingUnits[1].isBoss).toBe(true);
      expect(world.dyingUnits[1].anticipationSec).toBeGreaterThan(
        world.dyingUnits[0].anticipationSec
      );
      expect(world.dyingUnits[1].maxAge).toBeGreaterThan(world.dyingUnits[0].maxAge);
    });
  });

  describe('Enemy pre-fire anticipation charge & firing recoil recovery', () => {
    it('computes pre-fire charge smoothly within the windup window and respects telegraphTimer', () => {
      const early = makeTestEnemy('tabby_scout', { stateTimer: 0.2, fireCooldown: 0.05 });
      expect(computePreFireCharge(early, 0.3)).toBe(0);

      const far = makeTestEnemy('tabby_scout', { stateTimer: 2.0, fireCooldown: 0.9 });
      expect(computePreFireCharge(far, 0.3)).toBe(0);

      const halfway = makeTestEnemy('tabby_scout', { stateTimer: 2.0, fireCooldown: 0.15 });
      expect(computePreFireCharge(halfway, 0.3)).toBeCloseTo(0.5, 4);

      const imminent = makeTestEnemy('tabby_scout', { stateTimer: 2.0, fireCooldown: 0.03 });
      expect(computePreFireCharge(imminent, 0.3)).toBeCloseTo(0.9, 4);

      const telegraphed = makeTestEnemy('siamese_sniper', {
        stateTimer: 2.0,
        fireCooldown: 1.5,
        telegraphTimer: 0.06,
      });
      expect(computePreFireCharge(telegraphed, 0.3)).toBeCloseTo(0.8, 4);
    });

    it.each<EnemyKind>([
      'tabby_scout',
      'calico_bomber',
      'siamese_sniper',
      'spider_weaver',
      'magma_tortie',
      'hell_warlock',
      'light_seraph_ragdoll',
      'light_bastion_shorthair',
      'light_oracle_birman',
      'card_partner',
      'card_bouncer',
      'card_dealer',
    ])('%s sets positive recoilTimer upon firing', (kind) => {
      const handler = getEnemyHandler(kind);
      const e = makeTestEnemy(kind, {
        x: 640,
        y: 220,
        targetX: 640,
        targetY: 220,
        fireCooldown: 0.02,
        dashTimer: 0.02,
        stateTimer: 1.4,
      });
      const ctx: EnemyBehaviorContext = {
        world,
        spawnEnemy: () => {},
      };

      const angleToPlayer = Math.atan2(world.player.y - e.y, world.player.x - e.x);
      let maxRecoilSeen = 0;
      for (let i = 0; i < 60; i += 1) {
        handler.update(e, ctx, 1 / 60, angleToPlayer, true);
        if ((e.recoilTimer ?? 0) > maxRecoilSeen) {
          maxRecoilSeen = e.recoilTimer ?? 0;
        }
        if (maxRecoilSeen > 0) break;
      }
      expect(maxRecoilSeen).toBeGreaterThan(0);
    });
  });
});
