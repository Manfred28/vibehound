/**
 * Enemy Spawner wired to Flat Roguelike HP/Armor Scaling (docs/ENEMY_RULES.md).
 */
import { CHILL_MODE_RULES, getEnemyHullMult, getSquadRules } from '../ascension';
import { soundEngine } from '../audio';
import { getCanonicalEnemyArmor, getCanonicalEnemyHp } from '../enemies/scaling';
import { getEnemyHandler } from '../enemyRegistry';
import {
  type EnemyKind,
  type EnemyUnit,
  type EngineActBossKind,
  type SpawnEdge,
} from '../engineState';
import { getAceMinibossProfile } from './aceMiniboss';
import type { EngineRuntime } from './runtime';
import { giveStrayRelic } from './strayRelics';

export function spawnEnemy(
  rt: EngineRuntime,
  kind: EnemyKind,
  edge: SpawnEdge,
  isElite = false,
  isMiniboss = false,
  entryPos?: { x: number; y: number },
  squadBearing?: number
): EnemyUnit {
  const w = rt.world;
  const enc = w.activeEncounter;
  const act = enc?.act ?? 1;
  const isBoss = kind.startsWith('boss_');
  const usesSquadRules = Boolean(
    enc && !enc.isBossNode && !enc.flight && enc.skyEventModifier !== 'rival_ace_duel'
  );
  const squadRules = usesSquadRules ? getSquadRules(enc!.ascension, act) : null;

  const handler = getEnemyHandler(kind);
  const init = handler.initSpawn({
    world: w,
    edge,
    forcedPos: entryPos,
    anchorBearing: squadBearing,
  });

  const hullMult = isBoss || !squadRules ? getEnemyHullMult(enc?.ascension ?? 0) : squadRules.squadHullMult;
  const canonicalHp = getCanonicalEnemyHp(kind, act, isElite, isMiniboss) * hullMult;
  const isLight = kind === w.biomeRegularKinds[0] && !isElite && !isMiniboss;
  const lightMult = isLight ? (enc?.flight?.lightHullMult ?? 1) : 1;
  const chillBossMult = enc?.chillMode && isBoss ? CHILL_MODE_RULES.bossHullMult : 1;
  const maxHp =
    kind === enc?.bossKind
      ? Math.round(canonicalHp * (enc.bossHullMult ?? 1) * chillBossMult)
      : Math.round(canonicalHp * (enc?.flight?.enemyHullMult ?? 1) * lightMult * chillBossMult);
  const maxArmor = getCanonicalEnemyArmor(kind, act, isElite, isMiniboss);
  const radius = handler.getRadius(isElite, isMiniboss);
  const aceProfile = isMiniboss ? getAceMinibossProfile(kind) : null;
  const arrivalWardSec = isBoss ? 0 : Math.max(isMiniboss ? 1.0 : 0, squadRules?.wardSec ?? 0);

  const chillFireMult = enc?.chillMode && !isBoss ? CHILL_MODE_RULES.enemyFireCooldownMult : 1;
  const enemy: EnemyUnit = {
    id: w.nextEnemyId++,
    kind,
    x: init.x,
    y: init.y,
    vx: init.vx ?? 0,
    vy: init.vy ?? 0,
    angle: Math.PI / 2,
    radius,
    hp: maxHp,
    maxHp,
    armor: maxArmor,
    maxArmor,
    armorBrokenTimer: 0,
    level: act,
    scoreValue: handler.getScoreValue(isElite, isMiniboss),
    dropChance: handler.getBaseDropChance(isElite, isMiniboss),
    fireCooldown: handler.getInitialFireCooldown() * chillFireMult,
    stateTimer: 0,
    telegraphTimer: 0,
    telegraphAngle: Math.PI / 2,
    hitFlash: 0,
    igniteDps: 0,
    igniteTimer: 0,
    igniteTickAccum: 0,
    napalmTickAccum: 0,
    scorchedTimer: 0,
    scorchedBonus: 0,
    sunderTimer: 0,
    sunderBonus: 0,
    phase: 1,
    spiralAngle: 0,
    orbitDir: Math.random() < 0.5 ? 1 : -1,
    targetX: init.targetX,
    targetY: init.targetY,
    treasureDir: init.treasureDir,
    treasureBaseY: init.treasureBaseY,
    isElite,
    isMiniboss,
    minibossName: aceProfile?.name,
    minibossSubtitle: aceProfile?.subtitle,
    aceSpecialCooldown: isMiniboss ? 2.8 * chillFireMult : undefined,
    spawnWardTimer: arrivalWardSec > 0 ? arrivalWardSec : undefined,
    spawnWardMax: arrivalWardSec > 0 ? arrivalWardSec : undefined,
  };

  giveStrayRelic(w, enemy);
  w.enemies.push(enemy);

  if (kind.startsWith('boss_')) {
    soundEngine.playBossHorn();
    rt.callbacks.onBossSpawned?.({ bossKind: kind as EngineActBossKind });
    if (w.enableBossIntroHold && !w.bossIntroSeenIds.has(kind)) {
      w.bossIntroSeenIds.add(kind);
      w.bossIntroHoldTimer = 1.1;
    }
  } else if (isMiniboss) {
    soundEngine.playBossHorn();
  }

  return enemy;
}
