import { useCallback, useEffect, useMemo, useState } from 'react';
import { soundEngine } from '../game/audio';
import { musicEngine } from '../game/musicEngine';
import { STORAGE_KEYS } from '../game/persistence/storageKeys';
import type { VisualSettings } from '../game/types';

export type TouchDodgeButtonMode = 'auto' | 'right' | 'left' | 'off';

const VALID_TOUCH_DODGE_BUTTON_MODES = new Set<TouchDodgeButtonMode>([
  'auto',
  'right',
  'left',
  'off',
]);

export interface SavedUserSettings {
  muted: boolean;
  musicMuted: boolean;
  autoAimEnabled: boolean;
  autoFireEnabled: boolean;
  radioChatterEnabled: boolean;
  projectileOutlines: boolean;
  showHitboxCore: boolean;
  playerProjectileOpacity: number;
  screenShake: boolean;
  reducedFlash: boolean;
  /** Ask before a tune-up replaces the one already on that chamber. */
  confirmTuneUpOverwrite: boolean;
  /** Show the Recommended label on rerolled cards. Display only: the odds never change. */
  recommendedCards: boolean;
  /** On-screen touch dodge button placement: auto (touch devices, right), right, left, or off. */
  touchDodgeButton: TouchDodgeButtonMode;
  /** Double-tap anywhere on the arena to trigger a Barrel-Roll dodge. */
  touchDoubleTapDodge: boolean;
  /** Quick swipe/flick on touchscreens to trigger a Barrel-Roll dodge in that direction. */
  touchSwipeDodge: boolean;
  /** Skip one-time Biome Arrival Dispatch cards before entering a new biome. */
  skipBriefings: boolean;
}

const DEFAULT_SETTINGS: SavedUserSettings = {
  muted: false,
  musicMuted: false,
  autoAimEnabled: false,
  autoFireEnabled: true,
  radioChatterEnabled: true,
  projectileOutlines: false,
  showHitboxCore: false,
  playerProjectileOpacity: 0.9,
  screenShake: true,
  reducedFlash: false,
  confirmTuneUpOverwrite: true,
  recommendedCards: true,
  touchDodgeButton: 'auto',
  touchDoubleTapDodge: true,
  touchSwipeDodge: false,
  skipBriefings: false,
};

function loadSettings(): SavedUserSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.SETTINGS);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<SavedUserSettings>;
    const rawButtonMode = parsed.touchDodgeButton;
    const touchDodgeButton: TouchDodgeButtonMode =
      rawButtonMode && VALID_TOUCH_DODGE_BUTTON_MODES.has(rawButtonMode)
        ? rawButtonMode
        : DEFAULT_SETTINGS.touchDodgeButton;
    return {
      muted: Boolean(parsed.muted ?? DEFAULT_SETTINGS.muted),
      musicMuted: Boolean(parsed.musicMuted ?? DEFAULT_SETTINGS.musicMuted),
      autoAimEnabled: Boolean(parsed.autoAimEnabled ?? DEFAULT_SETTINGS.autoAimEnabled),
      autoFireEnabled: parsed.autoFireEnabled ?? DEFAULT_SETTINGS.autoFireEnabled,
      radioChatterEnabled:
        parsed.radioChatterEnabled ?? DEFAULT_SETTINGS.radioChatterEnabled,
      projectileOutlines: Boolean(
        parsed.projectileOutlines ?? DEFAULT_SETTINGS.projectileOutlines
      ),
      showHitboxCore: Boolean(parsed.showHitboxCore ?? DEFAULT_SETTINGS.showHitboxCore),
      playerProjectileOpacity: Math.max(
        0.3,
        Math.min(
          1,
          Number(parsed.playerProjectileOpacity ?? DEFAULT_SETTINGS.playerProjectileOpacity)
        )
      ),
      screenShake: parsed.screenShake ?? DEFAULT_SETTINGS.screenShake,
      reducedFlash: Boolean(parsed.reducedFlash ?? DEFAULT_SETTINGS.reducedFlash),
      confirmTuneUpOverwrite:
        parsed.confirmTuneUpOverwrite ?? DEFAULT_SETTINGS.confirmTuneUpOverwrite,
      recommendedCards: parsed.recommendedCards ?? DEFAULT_SETTINGS.recommendedCards,
      touchDodgeButton,
      touchDoubleTapDodge:
        parsed.touchDoubleTapDodge ?? DEFAULT_SETTINGS.touchDoubleTapDodge,
      touchSwipeDodge: Boolean(
        parsed.touchSwipeDodge ?? DEFAULT_SETTINGS.touchSwipeDodge
      ),
      skipBriefings: Boolean(
        parsed.skipBriefings ?? DEFAULT_SETTINGS.skipBriefings
      ),
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export interface SavedProgressState {
  saved: SavedUserSettings;
  visualSettings: VisualSettings;
  toggleMute: () => void;
  toggleMusicMute: () => void;
  toggleAutoAim: () => void;
  toggleAutoFire: () => void;
  toggleRadioChatter: () => void;
  toggleProjectileOutlines: () => void;
  toggleShowHitboxCore: () => void;
  changePlayerOpacity: (opacity: number) => void;
  toggleScreenShake: () => void;
  toggleReducedFlash: () => void;
  toggleConfirmTuneUpOverwrite: () => void;
  toggleRecommendedCards: () => void;
  setTouchDodgeButton: (mode: TouchDodgeButtonMode) => void;
  toggleTouchDoubleTapDodge: () => void;
  toggleTouchSwipeDodge: () => void;
  toggleSkipBriefings: () => void;
}

export function useSavedProgress(): SavedProgressState {
  const [saved, setSaved] = useState<SavedUserSettings>(() => loadSettings());

  useEffect(() => {
    soundEngine.setMuted(saved.muted);
    musicEngine.setMuted(saved.muted || saved.musicMuted);
    try {
      localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(saved));
    } catch {
      // Ignore storage quota errors
    }
  }, [saved]);

  const visualSettings = useMemo<VisualSettings>(
    () => ({
      projectileOutlines: saved.projectileOutlines,
      showHitboxCore: saved.showHitboxCore,
      playerProjectileOpacity: saved.playerProjectileOpacity,
      screenShake: saved.screenShake,
      reducedFlash: saved.reducedFlash,
    }),
    [
      saved.projectileOutlines,
      saved.showHitboxCore,
      saved.playerProjectileOpacity,
      saved.screenShake,
      saved.reducedFlash,
    ]
  );

  const toggleMute = useCallback(
    () => setSaved((prev) => ({ ...prev, muted: !prev.muted })),
    []
  );
  const toggleMusicMute = useCallback(
    () => setSaved((prev) => ({ ...prev, musicMuted: !prev.musicMuted })),
    []
  );
  const toggleAutoAim = useCallback(
    () => setSaved((prev) => ({ ...prev, autoAimEnabled: !prev.autoAimEnabled })),
    []
  );
  const toggleAutoFire = useCallback(
    () => setSaved((prev) => ({ ...prev, autoFireEnabled: !prev.autoFireEnabled })),
    []
  );
  const toggleRadioChatter = useCallback(
    () =>
      setSaved((prev) => ({
        ...prev,
        radioChatterEnabled: !prev.radioChatterEnabled,
      })),
    []
  );
  const toggleProjectileOutlines = useCallback(
    () =>
      setSaved((prev) => ({
        ...prev,
        projectileOutlines: !prev.projectileOutlines,
      })),
    []
  );
  const toggleShowHitboxCore = useCallback(
    () =>
      setSaved((prev) => ({ ...prev, showHitboxCore: !prev.showHitboxCore })),
    []
  );
  const changePlayerOpacity = useCallback(
    (opacity: number) =>
      setSaved((prev) => ({
        ...prev,
        playerProjectileOpacity: Math.max(0.3, Math.min(1, opacity)),
      })),
    []
  );
  const toggleScreenShake = useCallback(
    () => setSaved((prev) => ({ ...prev, screenShake: !prev.screenShake })),
    []
  );
  const toggleReducedFlash = useCallback(
    () => setSaved((prev) => ({ ...prev, reducedFlash: !prev.reducedFlash })),
    []
  );

  const toggleConfirmTuneUpOverwrite = useCallback(
    () =>
      setSaved((prev) => ({
        ...prev,
        confirmTuneUpOverwrite: !prev.confirmTuneUpOverwrite,
      })),
    []
  );

  const toggleRecommendedCards = useCallback(
    () => setSaved((prev) => ({ ...prev, recommendedCards: !prev.recommendedCards })),
    []
  );

  const setTouchDodgeButton = useCallback(
    (mode: TouchDodgeButtonMode) =>
      setSaved((prev) => ({
        ...prev,
        touchDodgeButton: mode,
      })),
    []
  );

  const toggleTouchDoubleTapDodge = useCallback(
    () =>
      setSaved((prev) => ({
        ...prev,
        touchDoubleTapDodge: !prev.touchDoubleTapDodge,
      })),
    []
  );

  const toggleTouchSwipeDodge = useCallback(
    () =>
      setSaved((prev) => ({
        ...prev,
        touchSwipeDodge: !prev.touchSwipeDodge,
      })),
    []
  );

  const toggleSkipBriefings = useCallback(
    () =>
      setSaved((prev) => ({
        ...prev,
        skipBriefings: !prev.skipBriefings,
      })),
    []
  );

  return {
    saved,
    visualSettings,
    toggleMute,
    toggleMusicMute,
    toggleAutoAim,
    toggleAutoFire,
    toggleRadioChatter,
    toggleProjectileOutlines,
    toggleShowHitboxCore,
    changePlayerOpacity,
    toggleScreenShake,
    toggleReducedFlash,
    toggleConfirmTuneUpOverwrite,
    toggleRecommendedCards,
    setTouchDodgeButton,
    toggleTouchDoubleTapDodge,
    toggleTouchSwipeDodge,
    toggleSkipBriefings,
  };
}
