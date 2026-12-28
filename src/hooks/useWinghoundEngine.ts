import { useCallback, useEffect, useRef, useState } from 'react';
import { WinghoundEngine, type StartEncounterOptions } from '../game/engine';
import type { EngineActBossKind } from '../game/engineState';
import type { TouchDodgeOptions } from '../game/inputController';
import type {
  CastPlan,
  FlatDefenseProfile,
  HudSnapshot,
  RelicId,
  RunStats,
  VisualSettings,
} from '../game/types';

export interface UseWinghoundEngineParams {
  visualSettings: VisualSettings;
  autoAimEnabled: boolean;
  autoFireEnabled: boolean;
  touchDodge: TouchDodgeOptions;
  onEncounterClear: (stats: RunStats) => void;
  onEncounterDefeat: (stats: RunStats) => void;
  onBossSpawned?: (bossKind: EngineActBossKind) => void;
  onBossPhaseShift?: (bossKind: EngineActBossKind, phase: 2 | 3) => void;
  onBossSpecialChatter?: (
    bossKind: EngineActBossKind,
    attackId: string,
    castIndex: number
  ) => void;
  onBossDefeated?: (bossKind: EngineActBossKind) => void;
}

const INITIAL_HUD: HudSnapshot = {
  hp: 100,
  maxHp: 100,
  shield: 0,
  maxShield: 0,
  dashCharges: 1,
  maxDashCharges: 1,
  dashCooldownProgress: 1,
  isDashing: false,
  overchargeCellTimer: 0,
  brassScripRun: 0,
  wave: 1,
  totalWaves: 3,
  enemiesRemaining: 0,
  kills: 0,
  score: 0,
  fps: 60,
  activeBullets: 0,
  overchargeEvents: 0,
  waveBannerText: null,
  boss: null,
  waveModifier: null,
  encounterTitle: 'Sortie',
  act: 1,
  nodeType: 'skirmish',
  combatElapsedSec: 0,
  planeId: 'terrier',
  castBlockCursor: 0,
  castBlockCount: 1,
  volleyCount: 0,
};

export function useWinghoundEngine(params: UseWinghoundEngineParams) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<WinghoundEngine | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);

  const callbacksRef = useRef(params);
  callbacksRef.current = params;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const engine = new WinghoundEngine(canvas, {
      onHudUpdate: (snapshot) => setHud(snapshot),
      onVictoryReady: (stats) => callbacksRef.current.onEncounterClear(stats),
      onGameOver: (stats) => callbacksRef.current.onEncounterDefeat(stats),
      onBossSpawned: ({ bossKind }) =>
        callbacksRef.current.onBossSpawned?.(bossKind),
      onBossPhaseShift: ({ bossKind, phase }) =>
        callbacksRef.current.onBossPhaseShift?.(bossKind, phase),
      onBossSpecialChatter: ({ bossKind, attackId, castIndex }) =>
        callbacksRef.current.onBossSpecialChatter?.(
          bossKind,
          attackId,
          castIndex
        ),
      onBossDefeated: ({ bossKind }) =>
        callbacksRef.current.onBossDefeated?.(bossKind),
    });

    engine.setVisualSettings(callbacksRef.current.visualSettings);
    engine.setAutoAimEnabled(callbacksRef.current.autoAimEnabled);
    engine.setAutoFireEnabled(callbacksRef.current.autoFireEnabled);
    engine.setTouchDodgeOptions(callbacksRef.current.touchDodge);

    engineRef.current = engine;
    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  useEffect(() => {
    engineRef.current?.setVisualSettings(params.visualSettings);
  }, [params.visualSettings]);

  useEffect(() => {
    engineRef.current?.setAutoAimEnabled(params.autoAimEnabled);
  }, [params.autoAimEnabled]);

  useEffect(() => {
    engineRef.current?.setAutoFireEnabled(params.autoFireEnabled);
  }, [params.autoFireEnabled]);

  useEffect(() => {
    engineRef.current?.setTouchDodgeOptions(params.touchDodge);
  }, [params.touchDodge]);

  const startEncounter = useCallback((opts: StartEncounterOptions) => {
    engineRef.current?.startEncounter(opts);
  }, []);

  const updateLoadout = useCallback(
    (
      castPlan: CastPlan,
      defenseProfile: FlatDefenseProfile,
      relicIds: readonly RelicId[]
    ) => {
      engineRef.current?.updateLoadout(castPlan, defenseProfile, relicIds);
    },
    []
  );

  const setPaused = useCallback((paused: boolean) => {
    engineRef.current?.setPaused(paused);
  }, []);

  const setDialogueHold = useCallback((held: boolean, glideEntry = true) => {
    engineRef.current?.setDialogueHold(held, glideEntry);
  }, []);

  const stop = useCallback(() => {
    engineRef.current?.stop();
  }, []);

  const triggerDash = useCallback(() => {
    engineRef.current?.triggerDash();
  }, []);

  const getRunStats = useCallback((): RunStats | null => {
    return engineRef.current ? engineRef.current.getRunStats() : null;
  }, []);

  return {
    canvasRef,
    hud,
    startEncounter,
    updateLoadout,
    setPaused,
    setDialogueHold,
    stop,
    triggerDash,
    getRunStats,
  };
}
