/**
 * Roguelike Wave Spawner, Edge Warnings, Sky Event Modifier Ticks, and Encounter Clear Flow.
 */
import { getSquadRules } from '../ascension';
import { createSeededRng } from '../runMap/mapGenerator';
import { buildWaveRosterForEncounter } from '../runMap/nodeEncounters';
import { AIRSPACE_FRONT_SPECS } from '../runMap/routeFeatures';
import { WAVE_MODIFIER_HANDLERS, WAVE_MODIFIERS } from '../waveModifiers';
import { getAceMinibossProfile } from './aceMiniboss';
import { spawnEnemy } from './enemySpawner';
import { isWindBlowing } from './flightSky';
import { resetWorldHazards } from './hazardRegistry';
import type { EngineRuntime } from './runtime';
import { nextSquadSpawn, SPAWN_WARNING_SEC } from './spawnDirector';
import { beginVictoryExit, VICTORY_BEAT_SEC } from './victoryExit';

/** Flight logs replay the same rolls every attempt: one stream per wave and enemy left to come. */
function spawnRng(rt: EngineRuntime): () => number {
  const { activeEncounter, wave, waveSpawnQueue } = rt.world;
  const seed = activeEncounter?.flight?.seed;
  return seed === undefined
    ? Math.random
    : createSeededRng(seed + wave * 101 + waveSpawnQueue.length * 7);
}

export function queueWaveForCurrentEncounter(rt: EngineRuntime): void {
  const w = rt.world;
  const enc = w.activeEncounter;
  if (!enc) return;

  w.waveSpawnQueue = [];
  w.spawnSquad = null;
  const roster = buildWaveRosterForEncounter(enc, w.wave);
  for (const entry of roster) {
    for (let i = 0; i < entry.count; i += 1) {
      w.waveSpawnQueue.push({
        kind: entry.kind,
        delay: 0,
        isElite: Boolean(entry.isElite),
        isMiniboss: Boolean(entry.isMiniboss),
      });
    }
  }

  // Lightly shuffle non-boss wave order for organic dogfight silhouettes,
  // while keeping any Ace Miniboss leading the formation at the front.
  const minibossIdx = w.waveSpawnQueue.findIndex((q) => q.isMiniboss);
  const leadingMiniboss = minibossIdx >= 0 ? w.waveSpawnQueue.splice(minibossIdx, 1)[0] : null;
  if (!enc.isBossNode && w.waveSpawnQueue.length > 2) {
    const rng = spawnRng(rt);
    for (let i = w.waveSpawnQueue.length - 1; i > 0; i -= 1) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = w.waveSpawnQueue[i];
      w.waveSpawnQueue[i] = w.waveSpawnQueue[j];
      w.waveSpawnQueue[j] = tmp;
    }
  }
  if (leadingMiniboss) {
    w.waveSpawnQueue.unshift(leadingMiniboss);
  }

  // Bosses arrive on the first tick, so a blocking intro starts before anything has moved.
  w.waveSpawnTimer = enc.isBossNode ? 0 : 0.25;
  w.waveBannerText = enc.isBossNode
    ? `BOSS · ${enc.bossName ?? enc.title}`
    : leadingMiniboss
      ? `ACE MINIBOSS · ${getAceMinibossProfile(leadingMiniboss.kind).name}`
      : `WAVE ${w.wave} / ${w.totalStageWaves}`;
  w.waveBannerTimer = leadingMiniboss ? 2.6 : 2.0;

  // Sky Events have one, and so does the bad-weather skirmish of Ascension 3
  if (enc.skyEventModifier) {
    if (w.wave === 1) {
      const spec = WAVE_MODIFIERS[enc.skyEventModifier];
      w.activeWaveModifier = spec;
      w.stageModifierTriggered = true;
      WAVE_MODIFIER_HANDLERS[enc.skyEventModifier]?.setupWave(rt.modifierCtx, w.wave);
    } else {
      WAVE_MODIFIER_HANDLERS[enc.skyEventModifier]?.onWaveStart?.(rt.modifierCtx, w.wave);
    }
  }
}

export function updateWaveSpawner(rt: EngineRuntime, dt: number): void {
  const w = rt.world;
  const enc = w.activeEncounter;
  if (!enc || !rt.running) return;

  // The airship got away: the event is won, whoever is still up breaks off
  if (w.airshipEscort?.delivered) {
    w.waveSpawnQueue = [];
    w.spawnWarnings = [];
    resetWorldHazards(w);
    beginVictoryExit(rt, VICTORY_BEAT_SEC);
    w.waveBannerText = 'AIRSHIP AWAY SAFE';
    return;
  }

  // Boss post-kill explosion & loot vacuum breath -> fire defeat talk or emit victory
  if (w.bossLootWindowSec > 0) {
    w.bossLootWindowSec = Math.max(0, w.bossLootWindowSec - dt);
    if (w.bossLootWindowSec <= 0) {
      const bossKind = w.pendingDefeatedBossKind;
      w.pendingDefeatedBossKind = null;
      if (bossKind) {
        rt.callbacks.onBossDefeated?.({ bossKind });
      }
      if (!w.dialogueHold) {
        beginVictoryExit(rt, 0);
      }
    }
    return;
  }

  // Tick edge spawn warnings and materialize enemies when countdown finishes
  for (let i = w.spawnWarnings.length - 1; i >= 0; i -= 1) {
    const sw = w.spawnWarnings[i];
    sw.timer -= dt;
    if (sw.timer <= 0) {
      spawnEnemy(
        rt,
        sw.kind,
        sw.edge,
        sw.isElite,
        sw.isMiniboss,
        { x: sw.x, y: sw.y },
        sw.anchorBearing
      );
      w.spawnWarnings.splice(i, 1);
    }
  }

  // Pop queued enemies onto edge warnings
  if (w.waveSpawnQueue.length > 0) {
    w.waveSpawnTimer -= dt;
    const usesSquadRules =
      !enc.isBossNode && !enc.flight && enc.skyEventModifier !== 'rival_ace_duel';
    if (
      usesSquadRules &&
      getSquadRules(enc.ascension, enc.act).earlySpawn &&
      w.enemies.length + w.spawnWarnings.length <= 3
    ) {
      w.waveSpawnTimer = Math.min(w.waveSpawnTimer, 0.15);
    }
    if (w.waveSpawnTimer <= 0) {
      const next = w.waveSpawnQueue.shift()!;
      if (next.kind.startsWith('boss_')) {
        spawnEnemy(rt, next.kind, 'top', false, false);
        w.waveSpawnTimer = 1.0;
      } else if (next.isMiniboss) {
        const ab = w.arenaBounds;
        w.spawnWarnings.push({
          kind: next.kind,
          edge: 'top',
          x: (ab.minX + ab.maxX) * 0.5,
          y: ab.minY - 26,
          timer: SPAWN_WARNING_SEC,
          maxTimer: SPAWN_WARNING_SEC,
          isElite: Boolean(next.isElite),
          isMiniboss: true,
        });
        w.waveSpawnTimer = 0.75;
      } else {
        const slot = nextSquadSpawn(w, spawnRng(rt));
        w.spawnWarnings.push({
          kind: next.kind,
          edge: slot.edge,
          x: slot.x,
          y: slot.y,
          anchorBearing: slot.bearing,
          timer: SPAWN_WARNING_SEC,
          maxTimer: SPAWN_WARNING_SEC,
          isElite: Boolean(next.isElite),
          isMiniboss: Boolean(next.isMiniboss),
        });
        const frontMult = enc.airspaceFront
          ? AIRSPACE_FRONT_SPECS[enc.airspaceFront].spawnDelayMult
          : 1;
        w.waveSpawnTimer = (enc.isEliteNode ? 0.65 : 0.72) * frontMult;
      }
    }
    return;
  }

  // Wait until all enemies, warnings, and active wave-modifier objectives (e.g. Hold the Line relay) are cleared
  const modifierBlocking = w.activeWaveModifier
    ? WAVE_MODIFIER_HANDLERS[w.activeWaveModifier.id]?.isBlockingWaveClear(w) ?? false
    : false;
  if (w.enemies.length > 0 || w.spawnWarnings.length > 0 || modifierBlocking) {
    w.waveClearDelay = 0;
    return;
  }

  // Advance to next wave or complete encounter
  if (w.wave < w.totalStageWaves) {
    w.waveClearDelay += dt;
    if (w.waveClearDelay >= 0.85) {
      w.waveClearDelay = 0;
      w.wave += 1;
      queueWaveForCurrentEncounter(rt);
    }
    return;
  }

  if (isWindBlowing(w)) return;

  // See the airship off first. With the sky clear it leaves by itself.
  if (w.airshipEscort && !w.airshipEscort.destroyed) return;

  // Final wave cleared
  beginVictoryExit(rt, VICTORY_BEAT_SEC);
}
