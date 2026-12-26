import { useCallback, useEffect, useMemo, useState } from 'react';
import { BossRewardModal } from './components/BossRewardModal';
import { EndModal, PauseMenu } from './components/EndModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FieldHangarModal } from './components/FieldHangarModal';
import { FlightLogScreen } from './components/FlightLogScreen';
import { HudOverlay } from './components/HudOverlay';
import { NodeRewardModal } from './components/NodeRewardModal';
import { PlaneSelectScreen } from './components/PlaneSelectScreen';
import { PostScreen } from './components/PostScreen';
import { RelicCabinetModal } from './components/RelicCabinetModal';
import { RunBazaarModal } from './components/RunBazaarModal';
import { RunMapScreen } from './components/RunMapScreen';
import { SceneWipe } from './components/SceneShell';
import { SettingsModal } from './components/SettingsModal';
import { TitleScreen } from './components/TitleScreen';
import { SettingsProvider } from './contexts/SettingsContext';
import { soundEngine } from './game/audio';
import { getStarterPlane } from './game/airframes/starterPlanes';
import { compileBarrelPlan } from './game/chainCompiler';
import { findTriggerLink } from './game/chainReadout';
import { compileFlightPlan, getFight, getLog } from './game/challenges/flight';
import { getFiringBarrel } from './game/challenges/sorting';
import type { StartEncounterOptions } from './game/engine';
import { compileRunDefense } from './game/flight/defense';
import { musicEngine } from './game/musicEngine';
import { recordEncounterTelemetry } from './game/persistence/telemetryLog';
import { buildFirstLinkChatter, seenByPilot, seenIdForPilot, voiceForPilot } from './game/pilotRadio';
import {
  getBossDefeatChatter,
  getBossIntroChatter,
  getBossPhaseChatter,
  getBossSpecialAttackChatter,
} from './game/radioChatter';
import type { AscensionLevel, RunStats, StarterPlaneId } from './game/types';
import { holdsFirstMeeting, voiceForStory } from './game/story/bossStoryLines';
import { useAutoPauseOnBlur } from './hooks/useAutoPauseOnBlur';
import { useFlightLog } from './hooks/useFlightLog';
import { useMenuNavigation } from './hooks/useMenuNavigation';
import {
  clearSeenChatter,
  loadSeenChatterIds,
  markChatterSeen,
} from './game/persistence/seenChatter';
import { useRadioChatter } from './hooks/useRadioChatter';
import { useRoguelikeRun } from './hooks/useRoguelikeRun';
import { useSavedProgress } from './hooks/useSavedProgress';
import { useUiSounds } from './hooks/useUiSounds';
import { useWinghoundEngine } from './hooks/useWinghoundEngine';

type AppScreen = 'title' | 'plane_select' | 'map' | 'combat' | 'victory' | 'defeat' | 'post' | 'flight_log';

export function App() {
  const settings = useSavedProgress();
  const runCtrl = useRoguelikeRun();
  const [screen, setScreen] = useState<AppScreen>('title');
  const [paused, setPaused] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showRelicCabinet, setShowRelicCabinet] = useState(
    () =>
      typeof window !== 'undefined' &&
      new URLSearchParams(window.location.search).get('relics') === '1'
  );
  const [isTouchDevice, setIsTouchDevice] = useState<boolean>(
    () =>
      typeof window !== 'undefined' &&
      ('ontouchstart' in window || navigator.maxTouchPoints > 0)
  );

  // Catch iPads / hybrid tablets whose initial feature-detection missed touch capability.
  useEffect(() => {
    if (isTouchDevice) return;
    const onFirstTouch = (e: PointerEvent) => {
      if (e.pointerType === 'touch' || e.pointerType === 'pen') {
        setIsTouchDevice(true);
      }
    };
    window.addEventListener('pointerdown', onFirstTouch, { passive: true });
    return () => window.removeEventListener('pointerdown', onFirstTouch);
  }, [isTouchDevice]);

  const isCombatActive = screen === 'combat' && !paused;
  useUiSounds();
  useMenuNavigation(!isCombatActive || showSettings || showRelicCabinet);

  const radio = useRadioChatter({
    enabled: settings.saved.radioChatterEnabled,
    isTicking: isCombatActive,
  });

  const launchFlight = (encounter: StartEncounterOptions) => {
    soundEngine.unlock();
    radio.clearChatter();
    setPaused(false);
    setScreen('combat');
    engine.startEncounter(encounter);
  };
  const flightLog = useFlightLog({ onLand: runCtrl.landFlight, onLaunch: launchFlight });
  const { flight } = flightLog;

  const endFlightFight = useCallback(
    (stats: RunStats) => {
      flightLog.finish(stats);
      setPaused(false);
      setScreen('flight_log');
    },
    [flightLog]
  );

  const handleEncounterClear = useCallback(
    (stats: RunStats) => {
      if (flight) {
        endFlightFight(stats);
        return;
      }
      recordEncounterTelemetry(runCtrl.run, stats);
      const res = runCtrl.resolveCombatOutcome(stats);
      if (res.outcome === 'victory') {
        setScreen('victory');
      } else {
        setScreen('map');
      }
      setPaused(false);
    },
    [runCtrl, flight, endFlightFight]
  );

  const handleEncounterDefeat = useCallback(
    (stats: RunStats) => {
      if (flight) {
        endFlightFight(stats);
        return;
      }
      recordEncounterTelemetry(runCtrl.run, stats);
      runCtrl.resolveCombatOutcome(stats);
      setPaused(false);
      setScreen('defeat');
    },
    [runCtrl, flight, endFlightFight]
  );

  const pilotPlane = runCtrl.run?.planeId ?? 'terrier';
  const story = {
    playedBeats: runCtrl.meta.playedBeats,
    totalWins: runCtrl.meta.totalWins,
    planeId: pilotPlane,
  };
  const touchDodge = useMemo(
    () => ({
      doubleTap: settings.saved.touchDoubleTapDodge,
      swipe: settings.saved.touchSwipeDodge,
    }),
    [settings.saved.touchDoubleTapDodge, settings.saved.touchSwipeDodge]
  );
  const engine = useWinghoundEngine({
    visualSettings: settings.visualSettings,
    autoAimEnabled: settings.saved.autoAimEnabled,
    autoFireEnabled: settings.saved.autoFireEnabled,
    touchDodge,
    onEncounterClear: handleEncounterClear,
    onEncounterDefeat: handleEncounterDefeat,
    onBossSpawned: (bossKind) => {
      musicEngine.setScene('boss', flight ? 1 : (runCtrl.run?.act ?? 1));
      // First meetings belong to the run. A flight log only replays an old page.
      if (flight || !settings.saved.radioChatterEnabled) return;
      const intro = getBossIntroChatter(bossKind, seenByPilot(loadSeenChatterIds(), pilotPlane));
      const markSeenId = holdsFirstMeeting(bossKind, story) ? undefined : intro.markSeenId;
      const moment = markSeenId ? 'intro' : 'intro_again';
      const transmission = voiceForStory(
        voiceForPilot(intro.transmission, bossKind, moment, pilotPlane),
        bossKind,
        moment,
        story
      );
      if (markSeenId) {
        // First meeting: stop the fight until the conversation is over.
        markChatterSeen(seenIdForPilot(markSeenId, pilotPlane));
        engine.setDialogueHold(true);
        radio.interruptChatter({ ...transmission, blocking: true });
      } else {
        radio.enqueueChatter(transmission);
      }
    },
    onBossPhaseShift: (bossKind, phase) => {
      if (flight) return;
      const tx = getBossPhaseChatter(bossKind, phase);
      if (tx) radio.enqueueChatter(voiceForPilot(tx, bossKind, 'phase', pilotPlane));
    },
    onBossSpecialChatter: (bossKind, attackId, castIndex) => {
      if (flight) return;
      const tx = getBossSpecialAttackChatter(bossKind, attackId, castIndex);
      if (tx) {
        radio.enqueueChatter(voiceForPilot(tx, bossKind, 'special', pilotPlane), {
          skipIfBusy: true,
        });
      }
    },
    onBossDefeated: (bossKind) => {
      if (flight || !settings.saved.radioChatterEnabled) return;
      const defeat = getBossDefeatChatter(
        bossKind,
        seenByPilot(loadSeenChatterIds(), pilotPlane)
      );
      const markSeenId = holdsFirstMeeting(bossKind, story) ? undefined : defeat.markSeenId;
      const moment = markSeenId ? 'defeat' : 'defeat_again';
      if (markSeenId) markChatterSeen(seenIdForPilot(markSeenId, pilotPlane));
      radio.enqueueChatter(
        voiceForStory(
          voiceForPilot(defeat.transmission, bossKind, moment, pilotPlane),
          bossKind,
          moment,
          story
        )
      );
    },
  });

  const talkBlocksFight = Boolean(radio.activeChatter?.blocking);
  const { setDialogueHold, setPaused: setEnginePaused } = engine;
  useEffect(() => {
    setDialogueHold(talkBlocksFight);
  }, [setDialogueHold, talkBlocksFight]);

  const pauseCombat = useCallback(() => {
    setPaused(true);
    setEnginePaused(true);
  }, [setEnginePaused]);

  useAutoPauseOnBlur(
    {
      inCombat: screen === 'combat',
      paused,
      dialogueBlocked: talkBlocksFight,
    },
    pauseCombat
  );

  // Sync adaptive WebAudio biome soundtrack with screen & Act
  useEffect(() => {
    const act = flight ? 1 : (runCtrl.run?.act ?? 1);
    if (screen === 'title' || screen === 'plane_select') {
      musicEngine.setScene('title', 1);
    } else if (screen === 'map') {
      if (runCtrl.run?.activeBazaar) {
        musicEngine.setScene('bazaar', act);
      } else {
        musicEngine.setScene('map', act);
      }
    } else if (screen === 'combat') {
      musicEngine.setScene(engine.hud.boss ? 'boss' : 'combat', act);
    } else {
      musicEngine.setScene('title', act);
    }
  }, [screen, runCtrl.run?.act, runCtrl.run?.activeBazaar, flight, engine.hud.boss]);

  // Global keyboard shortcuts during flight
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'KeyM' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        settings.toggleMute();
        return;
      }
      if (screen !== 'combat') return;

      if (talkBlocksFight && !paused && (e.code === 'Space' || e.code === 'Enter')) {
        e.preventDefault();
        if (!e.repeat) radio.dismissChatter();
        return;
      }

      if (e.code === 'Escape') {
        if (showSettings) return;
        e.preventDefault();
        setPaused((prev) => {
          const next = !prev;
          engine.setPaused(next);
          return next;
        });
      } else if (e.code === 'KeyQ') {
        settings.toggleAutoAim();
      } else if (e.code === 'KeyX') {
        radio.dismissChatter();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [screen, showSettings, engine, settings, radio, talkBlocksFight, paused]);

  const handleLaunchNewRun = useCallback(
    (planeId: StarterPlaneId, ascension: AscensionLevel) => {
      soundEngine.unlock();
      runCtrl.startNewRun(planeId, ascension);
      setPaused(false);
      setScreen('map');
    },
    [runCtrl]
  );

  const handleSelectMapNode = useCallback(
    (nodeId: string) => {
      soundEngine.unlock();
      const result = runCtrl.enterMapNode(nodeId);
      if (!result) return;

      if (result.kind === 'combat') {
        const nextRun = result.nextRun;
        const def = compileRunDefense(nextRun);
        const plan = compileBarrelPlan(
          nextRun.barrel,
          nextRun.relicIds,
          def.spreadReductionMult
        );
        radio.clearChatter();
        const link = runCtrl.meta.triggerLinked ? null : findTriggerLink(plan, nextRun.barrel);
        if (link) radio.enqueueChatter(buildFirstLinkChatter(link, nextRun.planeId));
        setPaused(false);
        setScreen('combat');
        engine.startEncounter({
          encounter: result.encounter,
          planeId: nextRun.planeId,
          currentHull: nextRun.hull,
          castPlan: plan,
          defenseProfile: def,
          relicIds: nextRun.relicIds,
          safeReturn: nextRun.safeReturnLeft,
          scrip: nextRun.brassScrip,
        });
      }
    },
    [runCtrl, engine, radio]
  );

  const handleReturnTitle = useCallback(() => {
    engine.stop();
    setPaused(false);
    setScreen('title');
  }, [engine]);

  const handleAbandonRun = useCallback(() => {
    engine.stop();
    const landed = runCtrl.abandonRun();
    setPaused(false);
    setScreen(landed ? 'post' : 'title');
  }, [engine, runCtrl]);

  const activeRun = runCtrl.run;
  // A stop is a place layered over the chart: rewards, the Bazaar or the Hangar.
  const activeStop =
    screen !== 'map' || !activeRun
      ? null
      : activeRun.pendingReward
        ? 'spoils'
        : activeRun.activeBazaar
          ? 'bazaar'
          : activeRun.activeHangarNodeId
            ? 'hangar'
            : null;

  const flightBarrel = flight && getFiringBarrel(flight.barrel, getFight(flight).sorting ?? 'free');
  const hudLoadout = flightBarrel
    ? { runBrassScrip: null, barrelSlots: flightBarrel.slots, castPlan: compileFlightPlan(flight) }
    : activeRun
      ? { runBrassScrip: activeRun.brassScrip, barrelSlots: activeRun.barrel.slots, castPlan: runCtrl.castPlan }
      : null;

  return (
    <ErrorBoundary>
      <SettingsProvider value={settings}>
        <div className="relative w-full h-full overflow-hidden bg-[#0B111E]">
          {/* Always-mounted Winghound 2D Canvas */}
          <canvas
            ref={engine.canvasRef}
            className={`block w-full h-full touch-none ${
              screen === 'combat' ? 'opacity-100' : 'opacity-0 pointer-events-none'
            }`}
          />

          {/* Title Screen */}
          {screen === 'title' && (
            <div className="absolute inset-0 z-20">
              <TitleScreen
                meta={runCtrl.meta}
                activeRun={
                  activeRun && activeRun.status === 'active' ? activeRun : null
                }
                onContinueRun={() => {
                  soundEngine.unlock();
                  setScreen('map');
                }}
                onNewSortie={() => {
                  soundEngine.unlock();
                  setScreen('plane_select');
                }}
                onVisitPost={() => {
                  soundEngine.unlock();
                  setScreen('post');
                }}
                onOpenRelicCabinet={() => setShowRelicCabinet(true)}
                onOpenSettings={() => setShowSettings(true)}
                isTouchDevice={isTouchDevice}
              />
            </div>
          )}

          {/* Starter Plane & Ascension Selection */}
          {screen === 'plane_select' && (
            <div className="absolute inset-0 z-20">
              <PlaneSelectScreen
                meta={runCtrl.meta}
                onLaunchRun={handleLaunchNewRun}
                onBack={() => setScreen(runCtrl.meta.totalRuns > 0 ? 'post' : 'title')}
                onOpenSettings={() => setShowSettings(true)}
              />
            </div>
          )}

          {/* Winghound Post: Buster's Chart and the story, between runs */}
          {screen === 'post' && (
            <div className="absolute inset-0 z-20">
              <PostScreen
                meta={runCtrl.meta}
                onRestorePage={runCtrl.restoreChartPage}
                onSceneDone={runCtrl.finishScene}
                onToggleStrength={runCtrl.toggleStrength}
                onChooseRoute={runCtrl.chooseRoute}
                onSeePages={runCtrl.seePages}
                onFlyLog={(id) => {
                  soundEngine.unlock();
                  flightLog.open(id, false, runCtrl.meta.flightLogs[id]?.attempts ?? 0);
                  setScreen('flight_log');
                }}
                onFly={handleLaunchNewRun}
                onChangePlane={() => setScreen('plane_select')}
                onReturnTitle={() => setScreen('title')}
              />
            </div>
          )}

          {/* A flight log: briefing, breaks between its fights, and the stamp */}
          {screen === 'flight_log' && flight && (
            <div className="absolute inset-0 z-20">
              <FlightLogScreen
                flight={flight}
                reward={flightLog.reward}
                meta={runCtrl.meta}
                onChange={flightLog.setFlight}
                onSecondClass={(on) => flightLog.open(flight.logId, on, flight.swapped ? 1 : 0)}
                onTakeOff={() => flightLog.launch(flight)}
                onRestart={flightLog.restart}
                onLeave={() => {
                  flightLog.leave();
                  setScreen('post');
                }}
              />
            </div>
          )}

          {/* 3-Act Branching Sky Chart */}
          {screen === 'map' &&
            activeRun &&
            runCtrl.castPlan &&
            runCtrl.defenseProfile &&
            runCtrl.chainReadout && (
              <div className="absolute inset-0 z-20">
                <div inert={activeStop !== null} className="w-full h-full">
                <RunMapScreen
                  run={activeRun}
                  castPlan={runCtrl.castPlan}
                  defenseProfile={runCtrl.defenseProfile}
                  chainReadout={runCtrl.chainReadout}
                  reachableNodeIds={runCtrl.reachableNodeIds}
                  active={activeStop === null && !showSettings}
                  onSelectNode={handleSelectMapNode}
                  onOpenSettings={() => setShowSettings(true)}
                  onAbandonRun={handleAbandonRun}
                  onSwapSlots={runCtrl.swapBarrelSlots}
                  onMoveSlotToReserve={runCtrl.moveSlotToReserve}
                  onSwapSlotWithReserve={runCtrl.swapSlotWithReserve}
                  onDiscardReserve={runCtrl.discardReserveModule}
                  onDiscardSlot={runCtrl.discardSlotModule}
                />
                </div>

                {/* Post-Combat Node Reward / Draft Modal */}
                {activeRun.pendingReward &&
                  activeRun.pendingReward.nodeType !== 'boss' && (
                    <NodeRewardModal
                      run={activeRun}
                      reward={activeRun.pendingReward}
                      castPlan={runCtrl.castPlan}
                      chainReadout={runCtrl.chainReadout}
                      onDraftModule={runCtrl.draftRewardModule}
                      onSkipModule={runCtrl.skipRewardModule}
                    onRerollModules={runCtrl.rerollRewardModules}
                      onClaimRelic={runCtrl.claimRewardRelic}
                      onPickTuneUp={runCtrl.pickRewardTuneUp}
                      onContinue={runCtrl.finishRewardAndContinue}
                      onSwapSlots={runCtrl.swapBarrelSlots}
                      onMoveSlotToReserve={runCtrl.moveSlotToReserve}
                      onSwapSlotWithReserve={runCtrl.swapSlotWithReserve}
                      onDiscardReserve={runCtrl.discardReserveModule}
                      onDiscardSlot={runCtrl.discardSlotModule}
                    />
                  )}

                {/* Act 1 & Act 2 Boss Expansion + Airframe Retrofit Modal */}
                {activeRun.pendingReward &&
                  activeRun.pendingReward.nodeType === 'boss' && (
                    <BossRewardModal
                      run={activeRun}
                      reward={activeRun.pendingReward}
                      castPlan={runCtrl.castPlan}
                      chainReadout={runCtrl.chainReadout}
                      onPickRetrofit={runCtrl.pickBossRetrofit}
                      onAdvanceAct={runCtrl.finishRewardAndContinue}
                      onSwapSlots={runCtrl.swapBarrelSlots}
                      onMoveSlotToReserve={runCtrl.moveSlotToReserve}
                      onSwapSlotWithReserve={runCtrl.swapSlotWithReserve}
                      onDiscardReserve={runCtrl.discardReserveModule}
                      onDiscardSlot={runCtrl.discardSlotModule}
                    />
                  )}

                {/* Sky Bazaar Modal */}
                {activeRun.activeBazaar && (
                  <RunBazaarModal
                    run={activeRun}
                    stock={activeRun.activeBazaar}
                    castPlan={runCtrl.castPlan}
                    defenseProfile={runCtrl.defenseProfile}
                    chainReadout={runCtrl.chainReadout}
                    onBuyModule={runCtrl.buyBazaarModule}
                    onBuyRelic={runCtrl.buyBazaarRelic}
                    onBuyRepair={runCtrl.buyBazaarRepair}
                    onLeave={runCtrl.leaveBazaar}
                    onSwapSlots={runCtrl.swapBarrelSlots}
                    onMoveSlotToReserve={runCtrl.moveSlotToReserve}
                    onSwapSlotWithReserve={runCtrl.swapSlotWithReserve}
                    onDiscardReserve={runCtrl.discardReserveModule}
                    onDiscardSlot={runCtrl.discardSlotModule}
                  />
                )}

                {/* Field Hangar Rest Node Modal */}
                {activeRun.activeHangarNodeId && (
                  <FieldHangarModal
                    run={activeRun}
                    castPlan={runCtrl.castPlan}
                    defenseProfile={runCtrl.defenseProfile}
                    chainReadout={runCtrl.chainReadout}
                    onRepairHull={runCtrl.hangarRepairHull}
                    onUpgradeModule={runCtrl.hangarUpgradeModule}
                    onApplyTuneUp={runCtrl.hangarApplyTuneUp}
                    onTradeIn={runCtrl.hangarTradeIn}
                    onMoveTuneUp={runCtrl.hangarMoveTuneUp}
                    onLeave={runCtrl.leaveHangar}
                    onSwapSlots={runCtrl.swapBarrelSlots}
                    onMoveSlotToReserve={runCtrl.moveSlotToReserve}
                    onSwapSlotWithReserve={runCtrl.swapSlotWithReserve}
                    onDiscardReserve={runCtrl.discardReserveModule}
                    onDiscardSlot={runCtrl.discardSlotModule}
                  />
                )}
              </div>
            )}

          {/* Active Combat HUD */}
          {screen === 'combat' && hudLoadout && (
            <HudOverlay
              hud={engine.hud}
              {...hudLoadout}
              muted={settings.saved.muted}
              autoAimEnabled={settings.saved.autoAimEnabled}
              isTouchDevice={isTouchDevice}
              activeChatter={radio.activeChatter}
              onDismissChatter={radio.dismissChatter}
              onToggleMute={settings.toggleMute}
              onTogglePause={() => {
                setPaused((prev) => {
                  const next = !prev;
                  engine.setPaused(next);
                  return next;
                });
              }}
              onTriggerDash={engine.triggerDash}
            />
          )}

          {/* Pause Overlay */}
          {screen === 'combat' && paused && (flight || activeRun) && (
            <PauseMenu
              subtitle={
                flight
                  ? `${getLog(flight).title}: ${getFight(flight).name}`
                  : `Act ${activeRun!.act} in ${getStarterPlane(activeRun!.planeId).name}`
              }
              onResume={() => {
                setPaused(false);
                engine.setPaused(false);
              }}
              onOpenSettings={() => setShowSettings(true)}
              onRestart={
                flight
                  ? () => {
                      engine.stop();
                      setPaused(false);
                      if (!flightLog.restart()) setScreen('flight_log');
                    }
                  : undefined
              }
              quit={
                flight
                  ? {
                      label: 'Back to the Post',
                      detail: 'This attempt counts as failed',
                      onSelect: () => {
                        engine.stop();
                        flightLog.leave();
                        setPaused(false);
                        setScreen('post');
                      },
                    }
                  : {
                      label: 'Quit to title',
                      detail: 'You will start this fight again',
                      onSelect: handleReturnTitle,
                    }
              }
            />
          )}

          {/* Victory / Defeat Debrief */}
          {(screen === 'victory' || screen === 'defeat') && activeRun && (
            <EndModal
              mode={screen}
              run={activeRun}
              chainReadout={runCtrl.chainReadout}
              newlyUnlocked={runCtrl.lastRunUnlocks}
              landing={runCtrl.meta.lastLanding}
              onNewSortie={() => {
                runCtrl.abandonRun();
                setScreen('post');
              }}
              onReturnTitle={() => {
                runCtrl.abandonRun();
                setScreen('title');
              }}
            />
          )}

          <SceneWipe
            sceneKey={`${screen}:${activeStop ?? ''}:${flight ? 'log' : (activeRun?.act ?? 0)}`}
            tone={screen === 'combat' ? 'iris' : 'cloud'}
          />

          {/* Global Flight Settings Modal */}
          {showSettings && (
            <SettingsModal
              onClose={() => setShowSettings(false)}
              onResetMeta={() => {
                engine.stop();
                runCtrl.resetMetaProgress();
                clearSeenChatter();
                setScreen('title');
              }}
            />
          )}

          {/* Relic Cabinet Compendium Modal */}
          {showRelicCabinet && (
            <RelicCabinetModal
              showsLore={runCtrl.meta.playedBeats.includes('S7')}
              onClose={() => setShowRelicCabinet(false)} />
          )}
        </div>
      </SettingsProvider>
    </ErrorBoundary>
  );
}

export default App;
