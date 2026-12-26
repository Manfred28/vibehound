/**
 * Thin engine shell React talks to: canvas sizing, frame loop, settings, and per-tick order.
 * Game logic lives in `engine/*` as functions over a shared `EngineRuntime`.
 */
import { type BiomeActConfig, DEFAULT_BIOME_ACT } from './biomes';
import { handleEnemyDeath } from './engine/enemyDeath';
import { spawnEnemy } from './engine/enemySpawner';
import { compactEnemies, updateEnemies } from './engine/enemyUpdate';
import { tickFlightSky } from './engine/flightSky';
import { updateWorldHazards } from './engine/hazardRegistry';
import { updateEnemyBullets } from './engine/hazardsSystem';
import { emitHudSnapshot } from './engine/hudSnapshot';
import { updateLoot } from './engine/lootSystem';
import { damagePlayer } from './engine/playerDamage';
import { updatePlayer } from './engine/playerUpdate';
import type { BiomeTransitionState, EngineRuntime } from './engine/runtime';
import {
  buildRunStats,
  finishBossLootWindowEarly,
  handleCanvasWorldClick,
} from './engine/stageFlow';
import { setDialogueHold, tickDialogueHold } from './engine/dialogueHold';
import { type StartEncounterOptions, startEncounter } from './engine/stageStart';
import { tickVictoryExit } from './engine/victoryExit';
import { updateWaveSpawner } from './engine/waveSpawner';
import { tickBossRelics } from './relics/bossRelics';
import {
  type EngineCallbacks,
  type EngineWorldState,
  type ViewportMetrics,
  WORLD_H,
  WORLD_W,
  createInitialWorldState,
  rebuildEnemySpatialGrid,
  updateFloatingTexts,
  updateParticles,
  updateTransientFx,
  updateWorldClouds,
} from './engineState';
import { InputController } from './inputController';
import {
  updateFireZonesAndStatus,
  updatePlayerBullets,
} from './ordnanceCombat';
import { isActBossKind } from './radioChatter';
import { renderGameWorld } from './renderer';
import { type SpriteAtlas, createSpriteAtlas } from './sprites';
import type { CastPlan, FlatDefenseProfile, RelicId, RunStats, VisualSettings } from './types';
import { WAVE_MODIFIER_HANDLERS } from './waveModifiers';

export { WORLD_W, WORLD_H };
export type { EngineCallbacks, StartEncounterOptions };

export class WinghoundEngine {
  private readonly rt: EngineRuntime;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly atlas: SpriteAtlas;
  private readonly handleResizeBound: () => void;

  private rafId: number | null = null;
  private lastFrameTs = 0;
  private readonly reportedFrameErrors = new Set<string>();

  private viewport: ViewportMetrics = {
    viewScale: 1,
    viewOffsetX: 0,
    viewOffsetY: 0,
    dpr: 1,
  };
  private viewportCssW = WORLD_W;
  private cameraCenterX = WORLD_W * 0.5;
  private lastRenderTs = 0;

  constructor(canvas: HTMLCanvasElement, callbacks: EngineCallbacks) {
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) {
      throw new Error('Could not initialize 2D rendering context');
    }
    this.ctx = ctx;
    this.atlas = createSpriteAtlas();
    this.rt = this.createRuntime(canvas, callbacks);

    this.handleResizeBound = this.resize.bind(this);
    window.addEventListener('resize', this.handleResizeBound);
    window.addEventListener('orientationchange', this.handleResizeBound);
    window.visualViewport?.addEventListener('resize', this.handleResizeBound);

    this.resize();
    this.startLoop();
  }

  public get world(): EngineWorldState {
    return this.rt.world;
  }

  public get activeBiome(): BiomeActConfig {
    return this.rt.biome;
  }

  public get biomeTransition(): BiomeTransitionState | null {
    return this.rt.biomeTransition;
  }

  private createRuntime(canvas: HTMLCanvasElement, callbacks: EngineCallbacks): EngineRuntime {
    const world = createInitialWorldState();
    let rt!: EngineRuntime;

    const input = new InputController(
      canvas,
      () => this.viewport,
      () => rt.running && !rt.paused,
      () => world.player.aimAngle,
      (wx, wy) => handleCanvasWorldClick(rt, wx, wy),
      () => world.arenaBounds
    );

    const onEnemyDeath = (e: EngineWorldState['enemies'][number]) => handleEnemyDeath(rt, e);
    const damagePlayerBound = (
      rawDamage: number,
      enemyAccuracy: number,
      isHeavy: boolean,
      isBoss: boolean,
      source?: string
    ) => damagePlayer(rt, rawDamage, enemyAccuracy, isHeavy, isBoss, source);

    const enemyBehaviorCtx: EngineRuntime['enemyBehaviorCtx'] = {
      world,
      spawnEnemy: (kind, isElite, edge, forcedPos, isMiniboss) =>
        spawnEnemy(rt, kind, edge ?? 'top', Boolean(isElite), Boolean(isMiniboss), forcedPos),
      damagePlayer: (...hit) => {
        if (!world.bossRelics.isLuring) damagePlayerBound(...hit);
      },
      onEnemyDeath,
      onBossPhaseChange: (bossKind, phase) => {
        if (isActBossKind(bossKind)) {
          callbacks.onBossPhaseShift?.({ bossKind, phase });
        }
      },
      onBossSpecialAttack: (bossKind, attackId, castIndex) => {
        if (isActBossKind(bossKind)) {
          callbacks.onBossSpecialChatter?.({ bossKind, attackId, castIndex });
        }
      },
    };

    const modifierCtx: EngineRuntime['modifierCtx'] = {
      world,
      spawnEnemy: enemyBehaviorCtx.spawnEnemy,
      spawnModifierBonusCrate: () => {
        // Roguelike mode rewards nodes on clear via drafts rather than ARPG crates.
      },
      damagePlayer: damagePlayerBound,
    };

    rt = {
      world,
      canvas,
      callbacks,
      input,
      biome: DEFAULT_BIOME_ACT,
      biomeTransition: null,
      running: false,
      paused: false,
      enemyBehaviorCtx,
      modifierCtx,
      onEnemyDeath,
      damagePlayer: damagePlayerBound,
    };
    return rt;
  }

  public destroy(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    window.removeEventListener('resize', this.handleResizeBound);
    window.removeEventListener('orientationchange', this.handleResizeBound);
    window.visualViewport?.removeEventListener('resize', this.handleResizeBound);
    this.rt.input.destroy();
  }

  public resize(): void {
    const rect = this.rt.canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cssW = Math.max(320, rect.width || window.innerWidth);
    const cssH = Math.max(240, rect.height || window.innerHeight);

    this.viewportCssW = cssW;
    this.rt.canvas.width = Math.round(cssW * dpr);
    this.rt.canvas.height = Math.round(cssH * dpr);

    const ab = this.world.arenaBounds;
    const minX = Math.min(0, ab.minX);
    const maxX = Math.max(WORLD_W, ab.maxX);
    const minY = Math.min(0, ab.minY);
    const maxY = Math.max(WORLD_H, ab.maxY);
    const arenaW = Math.max(WORLD_W, maxX - minX);
    const arenaH = Math.max(WORLD_H, maxY - minY);
    const fitScale = Math.min(cssW / arenaW, cssH / arenaH);
    const isPortrait = cssH > cssW * 1.05;

    let scale = fitScale;
    let viewOffsetY = (cssH - arenaH * scale) * 0.5 - minY * scale;

    if (isPortrait) {
      // Portrait phone camera: zoom into a comfortable ~680u horizontal window while keeping
      // the full arena height visible above the bottom thumb zone (no forced landscape lock).
      const portraitMaxHScale = (cssH * 0.72) / arenaH;
      const portraitZoomScale = cssW / Math.min(arenaW, 680);
      scale = Math.min(portraitMaxHScale, Math.max(fitScale, portraitZoomScale));
      const extraH = Math.max(0, cssH - arenaH * scale);
      viewOffsetY = extraH * 0.38 - minY * scale;
    }

    this.cameraCenterX = this.computeClampedCameraX(
      this.rt.running ? this.world.player.x : (minX + maxX) * 0.5,
      scale
    );

    this.viewport = {
      viewScale: scale,
      viewOffsetX: this.computeCameraOffsetX(this.cameraCenterX, scale),
      viewOffsetY,
      dpr,
    };
  }

  private computeClampedCameraX(desiredX: number, scale: number): number {
    const ab = this.world.arenaBounds;
    const minX = Math.min(0, ab.minX);
    const maxX = Math.max(WORLD_W, ab.maxX);
    const arenaW = Math.max(WORLD_W, maxX - minX);
    if (arenaW * scale <= this.viewportCssW + 1) {
      return (minX + maxX) * 0.5;
    }
    const halfVisW = this.viewportCssW / (2 * scale);
    return Math.max(minX + halfVisW, Math.min(maxX - halfVisW, desiredX));
  }

  private computeCameraOffsetX(centerX: number, scale: number): number {
    const ab = this.world.arenaBounds;
    const minX = Math.min(0, ab.minX);
    const maxX = Math.max(WORLD_W, ab.maxX);
    const arenaW = Math.max(WORLD_W, maxX - minX);
    if (arenaW * scale <= this.viewportCssW + 1) {
      return (this.viewportCssW - arenaW * scale) * 0.5 - minX * scale;
    }
    return this.viewportCssW * 0.5 - centerX * scale;
  }

  private syncPortraitCamera(): number {
    const now = performance.now();
    const dt =
      this.lastRenderTs > 0 ? Math.min(0.05, Math.max(0.001, (now - this.lastRenderTs) / 1000)) : 1 / 60;
    this.lastRenderTs = now;

    const scale = this.viewport.viewScale;
    const targetX = this.computeClampedCameraX(this.world.player.x, scale);
    const blend = 1 - Math.exp(-dt * 9.5);
    this.cameraCenterX += (targetX - this.cameraCenterX) * blend;
    this.viewport.viewOffsetX = this.computeCameraOffsetX(this.cameraCenterX, scale);
    return dt;
  }

  public startEncounter(opts: StartEncounterOptions): void {
    startEncounter(this.rt, opts);
    this.resize();
  }

  public updateLoadout(
    castPlan: CastPlan,
    defenseProfile: FlatDefenseProfile,
    relicIds: readonly RelicId[]
  ): void {
    const w = this.world;
    w.castPlan = castPlan;
    w.defenseProfile = defenseProfile;
    w.ownedRelicIds = new Set(relicIds);
    w.player.maxHp = defenseProfile.maxHull;
    w.player.hp = Math.min(w.player.hp, defenseProfile.maxHull);
    w.player.maxShield = defenseProfile.startShield;
    w.player.maxDashCharges = defenseProfile.dashCharges;
    w.player.dashCharges = Math.min(w.player.dashCharges, defenseProfile.dashCharges);
    w.player.dashDuration = defenseProfile.dashDurationSec;
    emitHudSnapshot(this.rt);
  }

  public setPaused(paused: boolean): void {
    this.rt.paused = paused;
    if (paused) {
      this.rt.input.clearActiveInputs();
    }
  }

  /** Freezes the fight while a blocking conversation is on screen. */
  public setDialogueHold(held: boolean): void {
    setDialogueHold(this.rt, held);
  }

  public stop(): void {
    this.rt.running = false;
    this.rt.paused = false;
    this.rt.input.clearActiveInputs();
  }

  public triggerDash(): void {
    this.rt.input.triggerDash();
  }

  public finishBossLootWindowEarly(): void {
    finishBossLootWindowEarly(this.rt);
  }

  public setVisualSettings(settings: VisualSettings): void {
    this.world.projectileOutlines = settings.projectileOutlines;
    this.world.showHitboxCore = settings.showHitboxCore;
    this.world.playerProjectileOpacity = settings.playerProjectileOpacity;
    this.world.screenShake = settings.screenShake;
  }

  public setAutoAimEnabled(enabled: boolean): void {
    this.rt.input.setAutoAimEnabled(enabled);
  }

  public setAutoFireEnabled(enabled: boolean): void {
    this.rt.input.setAutoFireEnabled(enabled);
  }

  public getRunStats(): RunStats {
    return buildRunStats(this.world, 'clear');
  }

  /**
   * Public deterministic simulation step used by both the rAF loop and headless verification tools.
   */
  public step(dt: number): void {
    const clampedDt = Math.max(0, Math.min(0.05, dt));
    this.update(clampedDt);
  }

  private startLoop(): void {
    this.lastFrameTs = performance.now();
    const tick = (now: number) => {
      // Schedule first: an exception below must cost one frame, not freeze the game for good.
      this.rafId = requestAnimationFrame(tick);
      const rawDt = (now - this.lastFrameTs) / 1000;
      this.lastFrameTs = now;
      const dt = Math.min(0.05, Math.max(0.001, rawDt));

      try {
        if (this.rt.running && !this.rt.paused) {
          this.update(dt);
        } else {
          updateWorldClouds(this.world, dt * 0.45);
        }
      } catch (err) {
        this.reportFrameError('update', err);
      }

      try {
        this.render();
      } catch (err) {
        this.reportFrameError('render', err);
        // Drop the save/clip stack the aborted frame left behind.
        this.ctx.reset?.();
      }
    };
    this.rafId = requestAnimationFrame(tick);
  }

  /** Logs each distinct frame error once, so a repeating one does not flood the console. */
  private reportFrameError(stage: 'update' | 'render', err: unknown): void {
    const key = `${stage}: ${err instanceof Error ? err.message : String(err)}`;
    if (this.reportedFrameErrors.has(key)) return;
    this.reportedFrameErrors.add(key);
    console.error(`[Winghound] frame ${key}`, err);
  }

  private update(dt: number): void {
    const w = this.world;
    w.spawnsThisFrame = 0;

    if (tickDialogueHold(this.rt, dt)) return;
    if (tickVictoryExit(this.rt, dt)) return;

    if (w.hitstopTimer > 0) {
      w.hitstopTimer = Math.max(0, w.hitstopTimer - dt);
      if (w.shakeMagnitude > 0) {
        w.shakeMagnitude = Math.max(0, w.shakeMagnitude - dt * 18);
      }
      updateParticles(w, dt * 0.35);
      updateTransientFx(w, dt * 0.5);
      return;
    }

    w.totalTime += dt;
    w.stageElapsedSec += dt;

    if (w.enemies.length > 0) {
      w.stageCombatElapsedSec += dt;
      if (w.enemies.some((e) => e.kind.startsWith('boss_'))) {
        w.stageBossCombatElapsedSec += dt;
      }
    }

    if (w.bossIntroHoldTimer > 0) {
      w.bossIntroHoldTimer = Math.max(0, w.bossIntroHoldTimer - dt);
    }

    if (w.waveBannerTimer > 0) {
      w.waveBannerTimer = Math.max(0, w.waveBannerTimer - dt);
      if (w.waveBannerTimer <= 0) {
        w.waveBannerText = null;
      }
    }

    if (w.shakeMagnitude > 0) {
      w.shakeMagnitude = Math.max(0, w.shakeMagnitude - dt * 18);
    }

    updateWorldClouds(w, dt);

    // 1. Pre-player ground hazards
    updateWorldHazards(w, 'prePlayer', dt, this.rt.damagePlayer);

    // 2. Player flight, barrel-roll, and ordnance firing
    updatePlayer(this.rt, dt);

    // 3. Spatial index & wave spawner
    rebuildEnemySpatialGrid(w);
    updateWaveSpawner(this.rt, dt);

    // 4. Active Sky Event modifier tick (if any)
    if (w.activeWaveModifier) {
      WAVE_MODIFIER_HANDLERS[w.activeWaveModifier.id]?.update(this.rt.modifierCtx, dt);
    }

    tickFlightSky(this.rt, dt);
    if (!this.rt.running) return;

    // 5. Enemies & post-enemy hazards
    updateEnemies(this.rt, dt);
    updateWorldHazards(w, 'postEnemies', dt, this.rt.damagePlayer);
    tickBossRelics(this.rt, dt);

    // 6. Player ordnance, statuses, siren drops (ticked in updatePlayerBullets)
    updatePlayerBullets(w, dt, this.rt.onEnemyDeath);
    updateFireZonesAndStatus(w, dt, this.rt.onEnemyDeath);

    // 7. Enemy bullets & post-bullet hazards
    updateEnemyBullets(w, dt, this.rt.damagePlayer);
    updateWorldHazards(w, 'postBullets', dt, this.rt.damagePlayer);

    // 8. Compact dead enemies & tick in-combat pickups
    compactEnemies(this.rt);
    updateLoot(this.rt, dt);

    // 9. Particles, floating combat text, transient FX
    updateParticles(w, dt);
    updateFloatingTexts(w, dt);
    updateTransientFx(w, dt);

    // 10. Throttled HUD snapshot push (~15Hz)
    w.hudEmitAccum += dt;
    if (w.hudEmitAccum >= 0.065) {
      w.hudEmitAccum = 0;
      emitHudSnapshot(this.rt);
    }
  }

  private render(): void {
    const renderDt = this.syncPortraitCamera();
    if (this.rt.biomeTransition && !this.rt.paused) {
      this.rt.biomeTransition.elapsedSec += renderDt;
      if (this.rt.biomeTransition.elapsedSec >= this.rt.biomeTransition.durationSec) {
        this.rt.biomeTransition = null;
      }
    }
    const w = this.world;
    const activeModifierHandler = w.activeWaveModifier
      ? WAVE_MODIFIER_HANDLERS[w.activeWaveModifier.id] ?? null
      : null;

    renderGameWorld(
      this.ctx,
      this.rt.canvas.width,
      this.rt.canvas.height,
      w,
      this.atlas,
      this.rt.biome,
      this.viewport,
      this.rt.input.getView(),
      {
        running: this.rt.running,
        paused: this.rt.paused,
      },
      activeModifierHandler,
      this.rt.biomeTransition
    );
  }
}
