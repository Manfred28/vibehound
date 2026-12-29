import {
  AimTouchState,
  ArenaBounds,
  DEFAULT_ARENA_BOUNDS,
  EnemyUnit,
  EngineWorldState,
  findAutoAimTarget,
  MoveTouchState,
  ViewportMetrics,
  WORLD_H,
  WORLD_W,
} from './engineState';

export interface InputSnapshotView {
  readonly autoAimEnabled: boolean;
  readonly hasMouseMoved: boolean;
  readonly usedTouchInput: boolean;
  readonly mouseWorldX: number;
  readonly mouseWorldY: number;
  readonly mouseHoverTargetId: number;
  readonly moveTouch: MoveTouchState | null;
  readonly aimTouch: AimTouchState | null;
}

export interface PlayerMoveOutput {
  moveX: number;
  moveY: number;
}

export interface PlayerAimOutput {
  usingAutoAim: boolean;
}

export interface PlayerControlOutput extends PlayerMoveOutput, PlayerAimOutput {}

export interface TouchDodgeOptions {
  doubleTap: boolean;
  swipe: boolean;
}

export interface DashInput {
  pressed: boolean;
  dirX?: number;
  dirY?: number;
}

interface TouchGestureTrack {
  startX: number;
  startY: number;
  startTs: number;
  maxTravel: number;
  swiped: boolean;
  consumedTap: boolean;
}

const TOUCH_MOUSE_SUPPRESS_MS = 650;
const DOUBLE_TAP_WINDOW_MS = 320;
const DOUBLE_TAP_MAX_DIST_PX = 72;
const TAP_MAX_DURATION_MS = 240;
const TAP_MAX_TRAVEL_PX = 20;
const SWIPE_MAX_DURATION_MS = 180;
const SWIPE_MIN_DIST_PX = 46;
const SWIPE_MIN_SPEED_PX_PER_SEC = 550;
const SWIPE_COOLDOWN_MS = 320;
export const TOUCH_STICK_MAX_RADIUS = 42;
export const TOUCH_STICK_LEASH_RADIUS = 110;

/**
 * Finds the closest living, targetable enemy directly beneath or immediately
 * bordering the mouse cursor for crisp hover confirmation and gentle lead assist.
 */
function findMouseHoveredEnemy(
  world: EngineWorldState,
  mouseX: number,
  mouseY: number
): { enemy: EnemyUnit; dist: number; hoverRadius: number } | null {
  let bestEnemy: EnemyUnit | null = null;
  let bestDist = Infinity;
  let bestHoverRadius = 0;

  for (let i = 0; i < world.enemies.length; i += 1) {
    const e = world.enemies[i];
    if (e.hp <= 0 || (e.invulnTimer ?? 0) > 0) continue;
    const hoverRadius = e.radius + 14;
    const dist = Math.hypot(e.x - mouseX, e.y - mouseY);
    if (dist <= hoverRadius && dist < bestDist) {
      bestEnemy = e;
      bestDist = dist;
      bestHoverRadius = hoverRadius;
    }
  }

  return bestEnemy
    ? { enemy: bestEnemy, dist: bestDist, hoverRadius: bestHoverRadius }
    : null;
}

/**
 * Encapsulates keyboard, mouse, and multi-touch virtual joystick input handling
 * plus predictive velocity-leading auto-aim for touch/keyboard-only play.
 */
export class InputController {
  private canvas: HTMLCanvasElement;
  private getViewport: () => ViewportMetrics;
  private isActiveGameplay: () => boolean;
  private getPlayerAimAngle: () => number;
  private onCanvasWorldClick?: (worldX: number, worldY: number) => boolean;
  private getArenaBounds: () => ArenaBounds;

  private heldKeys = new Set<string>();
  private mouseWorldX = WORLD_W * 0.5;
  private mouseWorldY = WORLD_H * 0.25;
  private lastClientX: number | null = null;
  private lastClientY: number | null = null;
  private mouseHoverTargetId = -1;
  private hasMouseMoved = false;
  private autoAimEnabled = false;
  private autoFireEnabled = true;
  private usedTouchInput = false;
  private lastTouchTs = -Infinity;
  private moveTouch: MoveTouchState | null = null;
  private aimTouch: AimTouchState | null = null;
  private dashQueued = false;
  private dashDirX: number | undefined = undefined;
  private dashDirY: number | undefined = undefined;
  private touchDodge: TouchDodgeOptions = { doubleTap: true, swipe: false };
  private touchTracks = new Map<number, TouchGestureTrack>();
  private lastTapTs = -Infinity;
  private lastTapX = 0;
  private lastTapY = 0;
  private lastSwipeDashTs = -Infinity;

  private handleKeyDownBound: (e: KeyboardEvent) => void;
  private handleKeyUpBound: (e: KeyboardEvent) => void;
  private handleBlurBound: () => void;
  private handleMouseMoveBound: (e: MouseEvent) => void;
  private handlePointerDownBound: (e: PointerEvent) => void;
  private handlePointerMoveBound: (e: PointerEvent) => void;
  private handlePointerUpBound: (e: PointerEvent) => void;
  private handleTouchGuardBound: (e: TouchEvent) => void;

  constructor(
    canvas: HTMLCanvasElement,
    getViewport: () => ViewportMetrics,
    isActiveGameplay: () => boolean,
    getPlayerAimAngle: () => number,
    onCanvasWorldClick?: (worldX: number, worldY: number) => boolean,
    getArenaBounds?: () => ArenaBounds
  ) {
    this.canvas = canvas;
    this.getViewport = getViewport;
    this.isActiveGameplay = isActiveGameplay;
    this.getPlayerAimAngle = getPlayerAimAngle;
    this.onCanvasWorldClick = onCanvasWorldClick;
    this.getArenaBounds = getArenaBounds ?? (() => DEFAULT_ARENA_BOUNDS);

    // Prevent mobile Chrome/Safari from cancelling drags into page scroll or pull-to-refresh.
    if (this.canvas.style) {
      this.canvas.style.touchAction = 'none';
    }

    this.handleKeyDownBound = this.onKeyDown.bind(this);
    this.handleKeyUpBound = this.onKeyUp.bind(this);
    this.handleBlurBound = this.onWindowBlur.bind(this);
    this.handleMouseMoveBound = this.onMouseMove.bind(this);
    this.handlePointerDownBound = this.onPointerDown.bind(this);
    this.handlePointerMoveBound = this.onPointerMove.bind(this);
    this.handlePointerUpBound = this.onPointerUp.bind(this);
    this.handleTouchGuardBound = this.onTouchGuard.bind(this);

    window.addEventListener('keydown', this.handleKeyDownBound);
    window.addEventListener('keyup', this.handleKeyUpBound);
    window.addEventListener('blur', this.handleBlurBound);
    window.addEventListener('mousemove', this.handleMouseMoveBound);
    this.canvas.addEventListener('pointerdown', this.handlePointerDownBound, {
      passive: false,
    });
    this.canvas.addEventListener('touchstart', this.handleTouchGuardBound, {
      passive: false,
    });
    this.canvas.addEventListener('touchmove', this.handleTouchGuardBound, {
      passive: false,
    });
    window.addEventListener('pointermove', this.handlePointerMoveBound, {
      passive: false,
    });
    window.addEventListener('pointerup', this.handlePointerUpBound);
    window.addEventListener('pointercancel', this.handlePointerUpBound);
  }

  public destroy(): void {
    window.removeEventListener('keydown', this.handleKeyDownBound);
    window.removeEventListener('keyup', this.handleKeyUpBound);
    window.removeEventListener('blur', this.handleBlurBound);
    window.removeEventListener('mousemove', this.handleMouseMoveBound);
    this.canvas.removeEventListener('pointerdown', this.handlePointerDownBound);
    this.canvas.removeEventListener('touchstart', this.handleTouchGuardBound);
    this.canvas.removeEventListener('touchmove', this.handleTouchGuardBound);
    window.removeEventListener('pointermove', this.handlePointerMoveBound);
    window.removeEventListener('pointerup', this.handlePointerUpBound);
    window.removeEventListener('pointercancel', this.handlePointerUpBound);
  }

  public setAutoAimEnabled(enabled: boolean): void {
    this.autoAimEnabled = enabled;
    if (enabled) {
      this.mouseHoverTargetId = -1;
    }
  }

  public isAutoAimEnabled(): boolean {
    return this.autoAimEnabled;
  }

  public setAutoFireEnabled(enabled: boolean): void {
    this.autoFireEnabled = enabled;
  }

  public isAutoFireEnabled(): boolean {
    return this.autoFireEnabled;
  }

  public setTouchDodgeOptions(options: TouchDodgeOptions): void {
    this.touchDodge = { ...options };
    if (!options.doubleTap) {
      this.lastTapTs = -Infinity;
    }
  }

  public clearActiveInputs(): void {
    this.heldKeys.clear();
    this.moveTouch = null;
    this.aimTouch = null;
    this.touchTracks.clear();
    this.lastTapTs = -Infinity;
    this.dashQueued = false;
    this.dashDirX = undefined;
    this.dashDirY = undefined;
  }

  public triggerDash(dirX?: number, dirY?: number): void {
    this.dashQueued = true;
    this.dashDirX = dirX;
    this.dashDirY = dirY;
  }

  public consumeDashInput(): DashInput {
    if (!this.dashQueued) return { pressed: false };
    const result: DashInput = {
      pressed: true,
      dirX: this.dashDirX,
      dirY: this.dashDirY,
    };
    this.dashQueued = false;
    this.dashDirX = undefined;
    this.dashDirY = undefined;
    return result;
  }

  public consumeDashPressed(): boolean {
    return this.consumeDashInput().pressed;
  }

  public getView(): InputSnapshotView {
    return {
      autoAimEnabled: this.autoAimEnabled,
      hasMouseMoved: this.hasMouseMoved,
      usedTouchInput: this.usedTouchInput,
      mouseWorldX: this.mouseWorldX,
      mouseWorldY: this.mouseWorldY,
      mouseHoverTargetId: this.mouseHoverTargetId,
      moveTouch: this.moveTouch,
      aimTouch: this.aimTouch,
    };
  }

  /**
   * Projects the latest screen-space mouse coordinates into world space using
   * the current viewport scale/offset and active arena bounds (including zoomed High Altitude).
   */
  public refreshMouseWorldCoords(): void {
    if (this.lastClientX === null || this.lastClientY === null) return;
    const rect = this.canvas.getBoundingClientRect();
    const { viewOffsetX, viewOffsetY, viewScale } = this.getViewport();
    if (viewScale <= 0) return;
    const localX = this.lastClientX - rect.left;
    const localY = this.lastClientY - rect.top;
    const wx = (localX - viewOffsetX) / viewScale;
    const wy = (localY - viewOffsetY) / viewScale;
    const ab = this.getArenaBounds();
    this.mouseWorldX = Math.max(ab.minX, Math.min(ab.maxX, wx));
    this.mouseWorldY = Math.max(ab.minY, Math.min(ab.maxY, wy));
  }

  /**
   * Computes normalized keyboard or touch-stick movement vector for the current frame.
   */
  public computeMovement(): PlayerMoveOutput {
    let moveX = 0;
    let moveY = 0;
    if (this.heldKeys.has('KeyW') || this.heldKeys.has('ArrowUp')) moveY -= 1;
    if (this.heldKeys.has('KeyS') || this.heldKeys.has('ArrowDown')) moveY += 1;
    if (this.heldKeys.has('KeyA') || this.heldKeys.has('ArrowLeft')) moveX -= 1;
    if (this.heldKeys.has('KeyD') || this.heldKeys.has('ArrowRight')) moveX += 1;

    if (moveX !== 0 || moveY !== 0) {
      const len = Math.hypot(moveX, moveY);
      moveX /= len;
      moveY /= len;
    } else if (this.moveTouch) {
      // Analog left-thumb virtual stick vector (0..1 magnitude)
      moveX = this.moveTouch.dx;
      moveY = this.moveTouch.dy;
    }

    return { moveX, moveY };
  }

  /**
   * Updates `world.player.aimAngle` and `world.autoAimTargetId` from the player's
   * post-movement position so shots align identically with cursor and plane nose.
   */
  public updateAim(world: EngineWorldState, dt: number): PlayerAimOutput {
    const p = world.player;
    const ab = world.arenaBounds;
    let usingAutoAim = false;
    world.autoAimTargetId = -1;
    this.mouseHoverTargetId = -1;

    if (this.aimTouch && this.aimTouch.engaged) {
      p.aimAngle = this.aimTouch.angle;
      p.aimTargetX = Math.max(ab.minX + 32, Math.min(ab.maxX - 32, p.x + Math.cos(p.aimAngle) * 280));
      p.aimTargetY = Math.max(ab.minY + 32, Math.min(ab.maxY - 32, p.y + Math.sin(p.aimAngle) * 280));
    } else if (!this.autoAimEnabled && this.hasMouseMoved && !this.usedTouchInput) {
      this.refreshMouseWorldCoords();
      let aimX = this.mouseWorldX;
      let aimY = this.mouseWorldY;

      // Gentle precision lead assist when placing the crosshair directly on a moving enemy
      const hovered = findMouseHoveredEnemy(world, this.mouseWorldX, this.mouseWorldY);
      if (hovered) {
        const foe = hovered.enemy;
        this.mouseHoverTargetId = foe.id;
        const foeSpeed = Math.hypot(foe.vx, foe.vy);
        if (foeSpeed > 12) {
          const leadSpeed = Math.max(
            380,
            world.castPlan?.blocks[0]?.rootNodes[0]?.speed ?? 650
          );
          const distToPlayer = Math.hypot(foe.x - p.x, foe.y - p.y);
          const travelTime = Math.min(0.45, distToPlayer / leadSpeed);
          const hoverWeight = Math.max(
            0.25,
            1 - hovered.dist / Math.max(1, hovered.hoverRadius)
          );
          let leadX = foe.vx * travelTime * 0.55 * hoverWeight;
          let leadY = foe.vy * travelTime * 0.55 * hoverWeight;
          const maxLeadPx = Math.min(28, foe.radius + 10);
          const leadMag = Math.hypot(leadX, leadY);
          if (leadMag > maxLeadPx) {
            const scale = maxLeadPx / leadMag;
            leadX *= scale;
            leadY *= scale;
          }
          aimX += leadX;
          aimY += leadY;
        }
      }

      p.aimTargetX = Math.max(ab.minX + 32, Math.min(ab.maxX - 32, aimX));
      p.aimTargetY = Math.max(ab.minY + 32, Math.min(ab.maxY - 32, aimY));

      const dx = aimX - p.x;
      const dy = aimY - p.y;
      // Avoid erratic nose spin when the cursor rests dead-center on Barnaby's fuselage
      if (dx * dx + dy * dy >= 16) {
        p.aimAngle = Math.atan2(dy, dx);
      }
    } else {
      const nearest = findAutoAimTarget(world, p.x, p.y);
      if (nearest) {
        usingAutoAim = true;
        world.autoAimTargetId = nearest.id;
        // Predict target intercept using primary projectile velocity so moving cats get hit reliably
        const leadSpeed = Math.max(360, world.castPlan?.blocks[0]?.rootNodes[0]?.speed ?? 650);
        const dist = Math.hypot(nearest.x - p.x, nearest.y - p.y);
        const travelTime = Math.min(0.6, dist / leadSpeed);
        const predX = nearest.x + nearest.vx * travelTime * 0.92;
        const predY = nearest.y + nearest.vy * travelTime * 0.92;
        p.aimTargetX = Math.max(ab.minX + 32, Math.min(ab.maxX - 32, predX));
        p.aimTargetY = Math.max(ab.minY + 32, Math.min(ab.maxY - 32, predY));
        const desired = Math.atan2(predY - p.y, predX - p.x);

        let diff = desired - p.aimAngle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        p.aimAngle += diff * Math.min(1, 28 * dt);
      } else {
        // 360° arena: when the sky is clear, turn toward the next incoming edge warning (if any);
        // otherwise keep the last heading instead of snapping back to "up".
        let nextWarning: { x: number; y: number; timer: number } | undefined;
        for (const sw of world.spawnWarnings) {
          if (!nextWarning || sw.timer < nextWarning.timer) nextWarning = sw;
        }
        if (nextWarning) {
          const desired = Math.atan2(nextWarning.y - p.y, nextWarning.x - p.x);
          let diff = desired - p.aimAngle;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          p.aimAngle += diff * Math.min(1, 8 * dt);
        }
        p.aimTargetX = Math.max(ab.minX + 32, Math.min(ab.maxX - 32, p.x + Math.cos(p.aimAngle) * 280));
        p.aimTargetY = Math.max(ab.minY + 32, Math.min(ab.maxY - 32, p.y + Math.sin(p.aimAngle) * 280));
      }
    }

    return { usingAutoAim };
  }

  /**
   * Computes normalized movement vector and updates `world.player.aimAngle`
   * + `world.autoAimTargetId` (right touch stick -> mouse -> predictive velocity-lead auto-aim).
   */
  public computeMovementAndAim(
    world: EngineWorldState,
    dt: number
  ): PlayerControlOutput {
    const { moveX, moveY } = this.computeMovement();
    const { usingAutoAim } = this.updateAim(world, dt);
    return { moveX, moveY, usingAutoAim };
  }

  private onKeyDown(e: KeyboardEvent): void {
    const code = e.code;
    if (
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight' ||
      code === 'Space'
    ) {
      if (this.isActiveGameplay()) {
        e.preventDefault();
      }
    }
    if (
      (code === 'Space' || code === 'ShiftLeft' || code === 'ShiftRight') &&
      !e.repeat &&
      this.isActiveGameplay()
    ) {
      this.dashQueued = true;
    }
    this.heldKeys.add(code);
  }

  private onKeyUp(e: KeyboardEvent): void {
    this.heldKeys.delete(e.code);
  }

  private onWindowBlur(): void {
    this.clearActiveInputs();
  }

  private onMouseMove(e: MouseEvent): void {
    if (this.usedTouchInput) {
      // Ignore synthetic browser mousemove events immediately following touch input,
      // but recover cleanly if a hybrid laptop user switches back to a real mouse.
      if (performance.now() - this.lastTouchTs < TOUCH_MOUSE_SUPPRESS_MS) {
        return;
      }
      this.usedTouchInput = false;
    }
    this.lastClientX = e.clientX;
    this.lastClientY = e.clientY;
    this.refreshMouseWorldCoords();
    this.hasMouseMoved = true;
  }

  private onTouchGuard(e: TouchEvent): void {
    if (!this.isActiveGameplay()) return;
    if (e.cancelable) {
      e.preventDefault();
    }
  }

  private onPointerDown(e: PointerEvent): void {
    if (!this.isActiveGameplay()) return;

    const rect = this.canvas.getBoundingClientRect();
    const localX = e.clientX - rect.left;
    const localY = e.clientY - rect.top;
    const { viewOffsetX, viewOffsetY, viewScale } = this.getViewport();
    const worldX = (localX - viewOffsetX) / viewScale;
    const worldY = (localY - viewOffsetY) / viewScale;

    if (e.pointerType === 'mouse') {
      this.usedTouchInput = false;
      this.lastClientX = e.clientX;
      this.lastClientY = e.clientY;
      this.refreshMouseWorldCoords();
      this.hasMouseMoved = true;
    }

    if (this.onCanvasWorldClick?.(worldX, worldY)) {
      e.preventDefault();
      return;
    }

    if (e.pointerType !== 'touch' && e.pointerType !== 'pen') return;

    e.preventDefault();
    try {
      this.canvas.setPointerCapture?.(e.pointerId);
    } catch {
      // Ignore synthetic PointerEvents without active pointer capture.
    }
    this.usedTouchInput = true;
    const now =
      typeof e.timeStamp === 'number' && e.timeStamp > 0 ? e.timeStamp : performance.now();
    this.lastTouchTs = performance.now();
    this.hasMouseMoved = false;
    this.mouseHoverTargetId = -1;

    let consumedTap = false;
    if (
      this.touchDodge.doubleTap &&
      now - this.lastTapTs <= DOUBLE_TAP_WINDOW_MS &&
      Math.hypot(localX - this.lastTapX, localY - this.lastTapY) <= DOUBLE_TAP_MAX_DIST_PX
    ) {
      this.triggerDash();
      this.lastTapTs = -Infinity;
      consumedTap = true;
    }

    this.touchTracks.set(e.pointerId, {
      startX: localX,
      startY: localY,
      startTs: now,
      maxTravel: 0,
      swiped: false,
      consumedTap,
    });

    // First active finger anywhere on the arena ALWAYS drives movement so one-handed
    // left- or right-thumb play works immediately; a second simultaneous finger aims manually.
    if (!this.moveTouch) {
      this.moveTouch = {
        id: e.pointerId,
        originX: localX,
        originY: localY,
        currX: localX,
        currY: localY,
        dx: 0,
        dy: 0,
      };
    } else if (!this.aimTouch) {
      this.aimTouch = {
        id: e.pointerId,
        originX: localX,
        originY: localY,
        currX: localX,
        currY: localY,
        angle: this.getPlayerAimAngle(),
        engaged: false,
      };
    }
  }

  private onPointerMove(e: PointerEvent): void {
    if (e.pointerType !== 'touch' && e.pointerType !== 'pen') return;
    const now =
      typeof e.timeStamp === 'number' && e.timeStamp > 0 ? e.timeStamp : performance.now();
    this.lastTouchTs = performance.now();

    const rect = this.canvas.getBoundingClientRect();
    const localX = e.clientX - rect.left;
    const localY = e.clientY - rect.top;

    const track = this.touchTracks.get(e.pointerId);
    if (track) {
      const gestureDx = localX - track.startX;
      const gestureDy = localY - track.startY;
      const gestureDist = Math.hypot(gestureDx, gestureDy);
      if (gestureDist > track.maxTravel) {
        track.maxTravel = gestureDist;
      }

      if (
        this.touchDodge.swipe &&
        !track.swiped &&
        this.isActiveGameplay() &&
        gestureDist >= SWIPE_MIN_DIST_PX
      ) {
        const elapsed = Math.max(1, now - track.startTs);
        const speedPxPerSec = (gestureDist / elapsed) * 1000;
        if (
          elapsed <= SWIPE_MAX_DURATION_MS &&
          speedPxPerSec >= SWIPE_MIN_SPEED_PX_PER_SEC &&
          now - this.lastSwipeDashTs >= SWIPE_COOLDOWN_MS
        ) {
          track.swiped = true;
          this.lastSwipeDashTs = now;
          this.lastTapTs = -Infinity;
          this.triggerDash(gestureDx / gestureDist, gestureDy / gestureDist);
        }
      }
    }

    const maxRadius = TOUCH_STICK_MAX_RADIUS;
    const leashRadius = TOUCH_STICK_LEASH_RADIUS;

    if (this.moveTouch && e.pointerId === this.moveTouch.id) {
      e.preventDefault();
      let rawDx = localX - this.moveTouch.originX;
      let rawDy = localY - this.moveTouch.originY;
      let dist = Math.hypot(rawDx, rawDy);

      // Keep the touch stick anchored during normal steering; only follow on very far drags so 180-degree dodges stay responsive.
      if (dist > leashRadius) {
        const pull = (dist - leashRadius) / dist;
        this.moveTouch.originX += rawDx * pull;
        this.moveTouch.originY += rawDy * pull;
        rawDx = localX - this.moveTouch.originX;
        rawDy = localY - this.moveTouch.originY;
        dist = Math.hypot(rawDx, rawDy);
      }

      const clampedDist = Math.min(maxRadius, dist);
      const scale = dist > 0.001 ? clampedDist / dist : 0;

      this.moveTouch.currX = this.moveTouch.originX + rawDx * scale;
      this.moveTouch.currY = this.moveTouch.originY + rawDy * scale;

      // Subtle 4px deadzone for crisp micro-dodging on phones
      if (dist > 4) {
        const mag = Math.min(1, (dist - 4) / (maxRadius - 4));
        this.moveTouch.dx = (rawDx / dist) * mag;
        this.moveTouch.dy = (rawDy / dist) * mag;
      } else {
        this.moveTouch.dx = 0;
        this.moveTouch.dy = 0;
      }
      return;
    }

    if (this.aimTouch && e.pointerId === this.aimTouch.id) {
      e.preventDefault();
      const rawDx = localX - this.aimTouch.originX;
      const rawDy = localY - this.aimTouch.originY;
      const dist = Math.hypot(rawDx, rawDy);
      const clampedDist = Math.min(maxRadius, dist);
      const scale = dist > 0.001 ? clampedDist / dist : 0;

      this.aimTouch.currX = this.aimTouch.originX + rawDx * scale;
      this.aimTouch.currY = this.aimTouch.originY + rawDy * scale;

      if (dist > 10) {
        this.aimTouch.angle = Math.atan2(rawDy, rawDx);
        this.aimTouch.engaged = true;
      }
    }
  }

  private onPointerUp(e: PointerEvent): void {
    try {
      if (this.canvas.hasPointerCapture?.(e.pointerId)) {
        this.canvas.releasePointerCapture?.(e.pointerId);
      }
    } catch {
      // Ignore synthetic events.
    }

    const track = this.touchTracks.get(e.pointerId);
    this.touchTracks.delete(e.pointerId);
    if (
      track &&
      e.type !== 'pointercancel' &&
      !track.swiped &&
      !track.consumedTap &&
      this.touchDodge.doubleTap &&
      this.isActiveGameplay()
    ) {
      const now =
        typeof e.timeStamp === 'number' && e.timeStamp > 0 ? e.timeStamp : performance.now();
      if (now - track.startTs <= TAP_MAX_DURATION_MS && track.maxTravel <= TAP_MAX_TRAVEL_PX) {
        this.lastTapTs = now;
        this.lastTapX = track.startX;
        this.lastTapY = track.startY;
      }
    }

    if (this.moveTouch && e.pointerId === this.moveTouch.id) {
      this.moveTouch = null;
    }
    if (this.aimTouch && e.pointerId === this.aimTouch.id) {
      this.aimTouch = null;
    }
  }
}
