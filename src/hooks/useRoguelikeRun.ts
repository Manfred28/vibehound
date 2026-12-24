import { useCallback, useEffect, useMemo, useState } from 'react';
import { getStarterPlane } from '../game/airframes/starterPlanes';
import { compileBarrelPlan } from '../game/chainCompiler';
import {
  buildPlainLanguageChainReadout,
  type ChainReadoutSummary,
} from '../game/chainReadout';
import { compileFlatDefenseProfile } from '../game/flight/defense';
import {
  createDefaultMetaSave,
  recordRunCompletionInMeta,
} from '../game/meta/metaProgression';
import {
  addOrFuseModuleInBarrel,
  createStarterBarrel,
  expandBarrelSlots,
  rollModuleDraftChoices,
} from '../game/ordnance/draftPool';
import { upgradeModuleItem } from '../game/ordnance/moduleCatalog';
import {
  loadActiveRun,
  loadMetaSave,
  saveActiveRun,
  saveMetaSave,
} from '../game/persistence/saveMigration';
import { rollRelicOffer } from '../game/relics/relicCatalog';
import {
  getRelicEncounterClearHullHeal,
  getRelicHangarRepairFraction,
  getRelicNodeClearScripBonus,
  getRelicSkipDraftScripBonus,
} from '../game/relics/relicHooks';
import { generateBazaarStock } from '../game/runMap/bazaarStock';
import {
  generateRunMap,
  getActMap,
  getReachableNodeIds,
} from '../game/runMap/mapGenerator';
import { buildCombatEncounter } from '../game/runMap/nodeEncounters';
import type {
  AscensionLevel,
  BarrelState,
  CastPlan,
  CombatEncounterConfig,
  FieldTuneUp,
  FlatDefenseProfile,
  MetaSaveState,
  ModuleItem,
  NodeRewardState,
  RetrofitId,
  RunMapNode,
  RunState,
  RunStats,
  StarterPlaneId,
} from '../game/types';
import { rollAirframeRetrofitChoices } from '../game/upgrades/airframeRetrofits';
import { rollFieldTuneUpChoices } from '../game/upgrades/fieldTuneUps';

function markNodeState(
  run: RunState,
  nodeId: string,
  patch: Partial<Pick<RunMapNode, 'visited' | 'cleared'>>
): RunState {
  const actIdx = run.act - 1;
  const acts = [...run.map.acts] as RunState['map']['acts'];
  const actMap = acts[actIdx];
  acts[actIdx] = {
    ...actMap,
    nodes: actMap.nodes.map((n) => (n.id === nodeId ? { ...n, ...patch } : n)),
  };
  return {
    ...run,
    map: { ...run.map, acts },
  };
}

export interface RoguelikeRunController {
  meta: MetaSaveState;
  run: RunState | null;
  lastRunUnlocks: string[];
  castPlan: CastPlan | null;
  defenseProfile: FlatDefenseProfile | null;
  chainReadout: ChainReadoutSummary | null;
  reachableNodeIds: Set<string>;
  startNewRun: (planeId: StarterPlaneId, ascension: AscensionLevel) => RunState;
  abandonRun: () => void;
  resetMetaProgress: () => void;
  enterMapNode: (
    nodeId: string
  ) =>
    | { kind: 'combat'; encounter: CombatEncounterConfig; nextRun: RunState }
    | { kind: 'bazaar'; nextRun: RunState }
    | { kind: 'hangar'; nextRun: RunState }
    | null;
  resolveCombatOutcome: (stats: RunStats) => {
    outcome: 'reward' | 'boss_reward' | 'victory' | 'defeat';
    newlyUnlocked: string[];
  };
  // Barrel editing
  swapBarrelSlots: (idxA: number, idxB: number) => void;
  moveSlotToReserve: (slotIdx: number) => void;
  swapSlotWithReserve: (slotIdx: number, reserveIdx: number) => void;
  discardReserveModule: (reserveIdx: number) => void;
  discardSlotModule: (slotIdx: number) => void;
  // Reward actions
  draftRewardModule: (moduleUid: string) => 'fused' | 'slotted' | 'reserved' | 'full';
  skipRewardModule: () => void;
  claimRewardRelic: () => void;
  pickRewardTuneUp: (tuneUp: FieldTuneUp, targetSlotIndex?: number) => void;
  pickBossRetrofit: (retrofitId: RetrofitId) => void;
  finishRewardAndContinue: () => void;
  // Bazaar actions
  buyBazaarModule: (offerId: string) => 'fused' | 'slotted' | 'reserved' | 'full' | 'cant_afford';
  buyBazaarRelic: () => boolean;
  buyBazaarRepair: () => boolean;
  leaveBazaar: () => void;
  // Hangar actions
  hangarRepairHull: () => void;
  hangarUpgradeModule: (location: 'slot' | 'reserve', index: number) => void;
  hangarApplyTuneUp: (tuneUp: FieldTuneUp, targetSlotIndex?: number) => void;
  leaveHangar: () => void;
}

export function useRoguelikeRun(): RoguelikeRunController {
  const [meta, setMeta] = useState<MetaSaveState>(() => loadMetaSave());
  const [run, setRun] = useState<RunState | null>(() => loadActiveRun());
  const [lastRunUnlocks, setLastRunUnlocks] = useState<string[]>([]);

  useEffect(() => {
    saveMetaSave(meta);
  }, [meta]);

  useEffect(() => {
    saveActiveRun(run && run.status === 'active' ? run : null);
  }, [run]);

  const defenseProfile = useMemo<FlatDefenseProfile | null>(() => {
    if (!run) return null;
    return compileFlatDefenseProfile(
      run.planeId,
      run.relicIds,
      run.airframeTweaks,
      run.barrel.retrofits,
      run.elitesSlain
    );
  }, [run]);

  const castPlan = useMemo<CastPlan | null>(() => {
    if (!run || !defenseProfile) return null;
    return compileBarrelPlan(
      run.barrel,
      run.relicIds,
      defenseProfile.spreadReductionMult
    );
  }, [run, defenseProfile]);

  const chainReadout = useMemo<ChainReadoutSummary | null>(() => {
    if (!run || !castPlan) return null;
    return buildPlainLanguageChainReadout(castPlan, run.barrel);
  }, [run, castPlan]);

  const reachableNodeIds = useMemo<Set<string>>(() => {
    if (!run) return new Set();
    const actMap = getActMap(run.map, run.act);
    return getReachableNodeIds(actMap, run.currentNodeId);
  }, [run]);

  const startNewRun = useCallback(
    (planeId: StarterPlaneId, ascension: AscensionLevel): RunState => {
      const plane = getStarterPlane(planeId);
      const seed = Math.floor(Date.now() % 2147483647) || 1337;
      const barrel = createStarterBarrel(planeId);
      const relicIds = [plane.starterRelicId];
      const def = compileFlatDefenseProfile(planeId, relicIds, [], [], 0);
      const nextRun: RunState = {
        runId: `run_${seed}_${Math.floor(Math.random() * 9999)}`,
        seed,
        planeId,
        ascension,
        act: 1,
        map: generateRunMap(seed),
        currentNodeId: null,
        hull: def.maxHull,
        brassScrip: 30,
        barrel,
        relicIds,
        airframeTweaks: [],
        elitesSlain: 0,
        bossesSlain: 0,
        nodesCleared: 0,
        score: 0,
        totalKills: 0,
        pendingReward: null,
        activeBazaar: null,
        activeHangarNodeId: null,
        hangarTuneUpChoices: [],
        status: 'active',
      };
      setLastRunUnlocks([]);
      setRun(nextRun);
      return nextRun;
    },
    []
  );

  const abandonRun = useCallback(() => {
    setRun(null);
    saveActiveRun(null);
  }, []);

  const resetMetaProgress = useCallback(() => {
    const fresh = createDefaultMetaSave();
    setMeta(fresh);
    setRun(null);
    saveMetaSave(fresh);
    saveActiveRun(null);
  }, []);

  const enterMapNode = useCallback(
    (nodeId: string) => {
      if (!run || run.status !== 'active') return null;
      const actMap = getActMap(run.map, run.act);
      const reachable = getReachableNodeIds(actMap, run.currentNodeId);
      if (!reachable.has(nodeId)) return null;
      const node = actMap.nodes.find((n) => n.id === nodeId);
      if (!node) return null;

      if (node.type === 'bazaar') {
        const def = compileFlatDefenseProfile(
          run.planeId,
          run.relicIds,
          run.airframeTweaks,
          run.barrel.retrofits,
          run.elitesSlain
        );
        const stock = generateBazaarStock({
          nodeId: node.id,
          barrel: run.barrel,
          relicIds: run.relicIds,
          maxHull: def.maxHull,
          includePack1: meta.pack1Unlocked,
          ascension: run.ascension,
        });
        let updated = markNodeState(run, node.id, { visited: true });
        updated = {
          ...updated,
          currentNodeId: node.id,
          activeBazaar: stock,
          activeHangarNodeId: null,
          pendingReward: null,
        };
        setRun(updated);
        return { kind: 'bazaar' as const, nextRun: updated };
      }

      if (node.type === 'hangar') {
        const tuneUps = rollFieldTuneUpChoices(3, run.airframeTweaks);
        let updated = markNodeState(run, node.id, { visited: true });
        updated = {
          ...updated,
          currentNodeId: node.id,
          activeHangarNodeId: node.id,
          hangarTuneUpChoices: tuneUps,
          activeBazaar: null,
          pendingReward: null,
        };
        setRun(updated);
        return { kind: 'hangar' as const, nextRun: updated };
      }

      const encounter = buildCombatEncounter(actMap, node, run.ascension);
      const updated = markNodeState(
        {
          ...run,
          currentNodeId: node.id,
          activeBazaar: null,
          activeHangarNodeId: null,
          pendingReward: null,
        },
        node.id,
        { visited: true }
      );
      setRun(updated);
      return { kind: 'combat' as const, encounter, nextRun: updated };
    },
    [run, meta.pack1Unlocked]
  );

  const resolveCombatOutcome = useCallback(
    (
      stats: RunStats
    ): {
      outcome: 'reward' | 'boss_reward' | 'victory' | 'defeat';
      newlyUnlocked: string[];
    } => {
      if (!run) return { outcome: 'defeat', newlyUnlocked: [] };

      if (stats.outcome === 'death') {
        const finalScore = run.score + stats.kills * 15;
        const { nextMeta, newlyUnlocked } = recordRunCompletionInMeta(meta, {
          won: false,
          ascension: run.ascension,
          bossesDefeatedInRun: run.bossesSlain,
          score: finalScore,
        });
        setMeta(nextMeta);
        setLastRunUnlocks(newlyUnlocked);
        setRun({
          ...run,
          hull: 0,
          score: finalScore,
          totalKills: run.totalKills + stats.kills,
          status: 'defeat',
        });
        return { outcome: 'defeat', newlyUnlocked };
      }

      const isElite = stats.nodeType === 'elite';
      const isBoss = stats.nodeType === 'boss';
      const isSkyEvent = stats.nodeType === 'sky_event';

      const nextElitesSlain = run.elitesSlain + (isElite ? 1 : 0);
      const nextBossesSlain = run.bossesSlain + (isBoss ? 1 : 0);
      const nextNodesCleared = run.nodesCleared + 1;
      const nextScore =
        run.score +
        stats.kills * 25 +
        (isBoss ? 1200 : isElite ? 400 : 150) * run.act;

      const baseNodeScrip = isBoss ? 65 : isElite ? 45 : isSkyEvent ? 30 : 22;
      const relicBonusScrip = getRelicNodeClearScripBonus(run.relicIds, isElite);
      const scripEarned = stats.scripCollected + baseNodeScrip + relicBonusScrip;

      const def = compileFlatDefenseProfile(
        run.planeId,
        run.relicIds,
        run.airframeTweaks,
        run.barrel.retrofits,
        nextElitesSlain
      );

      // Post-combat relic healing (e.g. Lucky Aviator Scarf +10 Hull)
      const clearHeal = getRelicEncounterClearHullHeal(run.relicIds);
      const bossHealFrac = run.ascension >= 2 ? 0.25 : 0.4;
      const bossHeal = isBoss ? Math.round(def.maxHull * bossHealFrac) : 0;
      const totalHeal = clearHeal + bossHeal;
      const nextHull = Math.min(
        def.maxHull,
        Math.max(1, stats.remainingHull) + totalHeal
      );

      // Act 3 Boss Victory!
      if (isBoss && run.act === 3) {
        const { nextMeta, newlyUnlocked } = recordRunCompletionInMeta(meta, {
          won: true,
          ascension: run.ascension,
          bossesDefeatedInRun: nextBossesSlain,
          score: nextScore,
        });
        setMeta(nextMeta);
        setLastRunUnlocks(newlyUnlocked);
        let clearedRun = markNodeState(run, stats.nodeId, { cleared: true });
        clearedRun = {
          ...clearedRun,
          hull: nextHull,
          brassScrip: run.brassScrip + scripEarned,
          elitesSlain: nextElitesSlain,
          bossesSlain: nextBossesSlain,
          nodesCleared: nextNodesCleared,
          score: nextScore,
          totalKills: run.totalKills + stats.kills,
          status: 'victory',
          pendingReward: null,
        };
        setRun(clearedRun);
        return { outcome: 'victory', newlyUnlocked };
      }

      // Generate node rewards
      let nextBarrel = run.barrel;
      let slotsGranted = 0;
      if (isBoss) {
        const expanded = expandBarrelSlots(run.barrel, 2);
        slotsGranted = expanded.slotCount - run.barrel.slotCount;
        nextBarrel = expanded;
      }

      const moduleChoices = isBoss
        ? []
        : rollModuleDraftChoices({
            barrel: nextBarrel,
            relicIds: run.relicIds,
            includePack1: meta.pack1Unlocked,
            isFirstDraft: run.nodesCleared === 0,
            count: 3,
          });

      const relicChoice = isElite ? rollRelicOffer(run.relicIds) : null;
      const tuneUpChoices = isSkyEvent
        ? rollFieldTuneUpChoices(3, run.airframeTweaks)
        : [];
      const retrofitChoices = isBoss
        ? rollAirframeRetrofitChoices(nextBarrel.retrofits, 3)
        : [];

      const reward: NodeRewardState = {
        nodeId: stats.nodeId,
        nodeType: stats.nodeType,
        scripEarned,
        skipScripBonus: getRelicSkipDraftScripBonus(run.relicIds),
        moduleChoices,
        modulePicked: moduleChoices.length === 0,
        relicChoice,
        relicClaimed: relicChoice === null,
        tuneUpChoices,
        tuneUpPicked: tuneUpChoices.length === 0,
        retrofitChoices,
        retrofitPicked: retrofitChoices.length === 0,
        slotsGranted,
        hullRecovered: totalHeal,
      };

      let clearedRun = markNodeState(run, stats.nodeId, { cleared: true });
      clearedRun = {
        ...clearedRun,
        hull: nextHull,
        brassScrip: run.brassScrip + scripEarned,
        barrel: nextBarrel,
        elitesSlain: nextElitesSlain,
        bossesSlain: nextBossesSlain,
        nodesCleared: nextNodesCleared,
        score: nextScore,
        totalKills: run.totalKills + stats.kills,
        pendingReward: reward,
      };
      setRun(clearedRun);

      return {
        outcome: isBoss ? 'boss_reward' : 'reward',
        newlyUnlocked: [],
      };
    },
    [run, meta]
  );

  // --- Barrel Manipulation ---
  const swapBarrelSlots = useCallback((idxA: number, idxB: number) => {
    setRun((prev) => {
      if (!prev || idxA === idxB) return prev;
      if (
        idxA < 0 ||
        idxB < 0 ||
        idxA >= prev.barrel.slotCount ||
        idxB >= prev.barrel.slotCount
      ) {
        return prev;
      }
      const nextSlots = [...prev.barrel.slots];
      const tmp = nextSlots[idxA];
      nextSlots[idxA] = nextSlots[idxB];
      nextSlots[idxB] = tmp;
      return { ...prev, barrel: { ...prev.barrel, slots: nextSlots } };
    });
  }, []);

  const moveSlotToReserve = useCallback((slotIdx: number) => {
    setRun((prev) => {
      if (!prev) return prev;
      const mod = prev.barrel.slots[slotIdx];
      if (!mod) return prev;
      if (prev.barrel.reserve.length >= prev.barrel.reserveCapacity) return prev;
      const nextSlots = [...prev.barrel.slots];
      nextSlots[slotIdx] = null;
      return {
        ...prev,
        barrel: {
          ...prev.barrel,
          slots: nextSlots,
          reserve: [...prev.barrel.reserve, mod],
        },
      };
    });
  }, []);

  const swapSlotWithReserve = useCallback((slotIdx: number, reserveIdx: number) => {
    setRun((prev) => {
      if (!prev) return prev;
      if (slotIdx < 0 || slotIdx >= prev.barrel.slotCount) return prev;
      const resMod = prev.barrel.reserve[reserveIdx];
      if (!resMod) return prev;
      const nextSlots = [...prev.barrel.slots];
      const nextReserve = [...prev.barrel.reserve];
      const displaced = nextSlots[slotIdx];
      nextSlots[slotIdx] = resMod;
      if (displaced) {
        nextReserve[reserveIdx] = displaced;
      } else {
        nextReserve.splice(reserveIdx, 1);
      }
      return {
        ...prev,
        barrel: { ...prev.barrel, slots: nextSlots, reserve: nextReserve },
      };
    });
  }, []);

  const discardReserveModule = useCallback((reserveIdx: number) => {
    setRun((prev) => {
      if (!prev || !prev.barrel.reserve[reserveIdx]) return prev;
      const nextReserve = prev.barrel.reserve.filter((_, i) => i !== reserveIdx);
      return { ...prev, barrel: { ...prev.barrel, reserve: nextReserve } };
    });
  }, []);

  const discardSlotModule = useCallback((slotIdx: number) => {
    setRun((prev) => {
      if (!prev || !prev.barrel.slots[slotIdx]) return prev;
      const nextSlots = [...prev.barrel.slots];
      nextSlots[slotIdx] = null;
      return { ...prev, barrel: { ...prev.barrel, slots: nextSlots } };
    });
  }, []);

  // --- Reward Actions ---
  const draftRewardModule = useCallback(
    (moduleUid: string): 'fused' | 'slotted' | 'reserved' | 'full' => {
      if (!run?.pendingReward || run.pendingReward.modulePicked) return 'full';
      const picked = run.pendingReward.moduleChoices.find((m) => m.uid === moduleUid);
      if (!picked) return 'full';
      const res = addOrFuseModuleInBarrel(run.barrel, picked);
      if (res.result === 'full') return 'full';
      setRun({
        ...run,
        barrel: res.barrel,
        pendingReward: {
          ...run.pendingReward,
          modulePicked: true,
        },
      });
      return res.result;
    },
    [run]
  );

  const skipRewardModule = useCallback(() => {
    setRun((prev) => {
      if (!prev?.pendingReward || prev.pendingReward.modulePicked) return prev;
      return {
        ...prev,
        brassScrip: prev.brassScrip + prev.pendingReward.skipScripBonus,
        pendingReward: {
          ...prev.pendingReward,
          modulePicked: true,
        },
      };
    });
  }, []);

  const claimRewardRelic = useCallback(() => {
    setRun((prev) => {
      if (
        !prev?.pendingReward ||
        prev.pendingReward.relicClaimed ||
        !prev.pendingReward.relicChoice
      ) {
        return prev;
      }
      const relicId = prev.pendingReward.relicChoice.id;
      const nextRelics = prev.relicIds.includes(relicId)
        ? prev.relicIds
        : [...prev.relicIds, relicId];
      const nextDef = compileFlatDefenseProfile(
        prev.planeId,
        nextRelics,
        prev.airframeTweaks,
        prev.barrel.retrofits,
        prev.elitesSlain
      );
      const prevDef = compileFlatDefenseProfile(
        prev.planeId,
        prev.relicIds,
        prev.airframeTweaks,
        prev.barrel.retrofits,
        prev.elitesSlain
      );
      const hullDelta = Math.max(0, nextDef.maxHull - prevDef.maxHull);
      return {
        ...prev,
        relicIds: nextRelics,
        hull: Math.min(nextDef.maxHull, prev.hull + hullDelta),
        pendingReward: {
          ...prev.pendingReward,
          relicClaimed: true,
        },
      };
    });
  }, []);

  const applyTuneUpToRun = (
    prev: RunState,
    tuneUp: FieldTuneUp,
    targetSlotIndex?: number
  ): RunState => {
    if (tuneUp.kind === 'slot_enchant') {
      const slotIdx = Math.max(
        0,
        Math.min(prev.barrel.slotCount - 1, targetSlotIndex ?? 0)
      );
      return {
        ...prev,
        barrel: {
          ...prev.barrel,
          enchantments: {
            ...prev.barrel.enchantments,
            [slotIdx]: {
              id: tuneUp.id,
              name: tuneUp.name,
              shortTag: tuneUp.shortTag,
              description: tuneUp.description,
              accentColor: tuneUp.accentColor,
            },
          },
        },
      };
    }

    const nextTweaks = [...prev.airframeTweaks, tuneUp.id];
    const nextBarrel: BarrelState =
      tuneUp.id === 'extra_wing_clamp'
        ? { ...prev.barrel, reserveCapacity: Math.min(3, prev.barrel.reserveCapacity + 1) }
        : prev.barrel;
    const nextDef = compileFlatDefenseProfile(
      prev.planeId,
      prev.relicIds,
      nextTweaks,
      nextBarrel.retrofits,
      prev.elitesSlain
    );
    const hullBonus = tuneUp.id === 'reinforced_bulkhead' ? 15 : 0;
    return {
      ...prev,
      airframeTweaks: nextTweaks,
      barrel: nextBarrel,
      hull: Math.min(nextDef.maxHull, prev.hull + hullBonus),
    };
  };

  const pickRewardTuneUp = useCallback(
    (tuneUp: FieldTuneUp, targetSlotIndex?: number) => {
      setRun((prev) => {
        if (!prev?.pendingReward || prev.pendingReward.tuneUpPicked) return prev;
        const next = applyTuneUpToRun(prev, tuneUp, targetSlotIndex);
        return {
          ...next,
          pendingReward: {
            ...prev.pendingReward,
            tuneUpPicked: true,
          },
        };
      });
    },
    []
  );

  const pickBossRetrofit = useCallback((retrofitId: RetrofitId) => {
    setRun((prev) => {
      if (!prev?.pendingReward || prev.pendingReward.retrofitPicked) return prev;
      const nextRetrofits = prev.barrel.retrofits.includes(retrofitId)
        ? prev.barrel.retrofits
        : [...prev.barrel.retrofits, retrofitId];
      const nextDef = compileFlatDefenseProfile(
        prev.planeId,
        prev.relicIds,
        prev.airframeTweaks,
        nextRetrofits,
        prev.elitesSlain
      );
      return {
        ...prev,
        hull: Math.min(nextDef.maxHull, prev.hull),
        barrel: {
          ...prev.barrel,
          retrofits: nextRetrofits,
        },
        pendingReward: {
          ...prev.pendingReward,
          retrofitPicked: true,
        },
      };
    });
  }, []);

  const finishRewardAndContinue = useCallback(() => {
    setRun((prev) => {
      if (!prev) return prev;
      const wasBoss = prev.pendingReward?.nodeType === 'boss';
      if (wasBoss && prev.act < 3) {
        return {
          ...prev,
          act: (prev.act + 1) as 1 | 2 | 3,
          currentNodeId: null,
          pendingReward: null,
        };
      }
      return {
        ...prev,
        pendingReward: null,
      };
    });
  }, []);

  // --- Bazaar Actions ---
  const buyBazaarModule = useCallback(
    (offerId: string): 'fused' | 'slotted' | 'reserved' | 'full' | 'cant_afford' => {
      if (!run?.activeBazaar) return 'cant_afford';
      const offer = run.activeBazaar.modules.find((m) => m.offerId === offerId);
      if (!offer || offer.purchased) return 'cant_afford';
      if (run.brassScrip < offer.price) return 'cant_afford';

      const res = addOrFuseModuleInBarrel(run.barrel, offer.module);
      if (res.result === 'full') return 'full';

      setRun({
        ...run,
        brassScrip: run.brassScrip - offer.price,
        barrel: res.barrel,
        activeBazaar: {
          ...run.activeBazaar,
          modules: run.activeBazaar.modules.map((m) =>
            m.offerId === offerId ? { ...m, purchased: true } : m
          ),
        },
      });
      return res.result;
    },
    [run]
  );

  const buyBazaarRelic = useCallback((): boolean => {
    if (!run?.activeBazaar?.relic || run.activeBazaar.relic.purchased) return false;
    const offer = run.activeBazaar.relic;
    if (run.brassScrip < offer.price) return false;

    const nextRelics = run.relicIds.includes(offer.relic.id)
      ? run.relicIds
      : [...run.relicIds, offer.relic.id];
    const prevDef = compileFlatDefenseProfile(
      run.planeId,
      run.relicIds,
      run.airframeTweaks,
      run.barrel.retrofits,
      run.elitesSlain
    );
    const nextDef = compileFlatDefenseProfile(
      run.planeId,
      nextRelics,
      run.airframeTweaks,
      run.barrel.retrofits,
      run.elitesSlain
    );
    const hullDelta = Math.max(0, nextDef.maxHull - prevDef.maxHull);

    setRun({
      ...run,
      brassScrip: run.brassScrip - offer.price,
      relicIds: nextRelics,
      hull: Math.min(nextDef.maxHull, run.hull + hullDelta),
      activeBazaar: {
        ...run.activeBazaar,
        relic: { ...offer, purchased: true },
      },
    });
    return true;
  }, [run]);

  const buyBazaarRepair = useCallback((): boolean => {
    if (!run?.activeBazaar || run.activeBazaar.repairPurchased) return false;
    if (run.brassScrip < run.activeBazaar.repairCost) return false;
    const def = compileFlatDefenseProfile(
      run.planeId,
      run.relicIds,
      run.airframeTweaks,
      run.barrel.retrofits,
      run.elitesSlain
    );
    setRun({
      ...run,
      brassScrip: run.brassScrip - run.activeBazaar.repairCost,
      hull: Math.min(def.maxHull, run.hull + run.activeBazaar.repairAmount),
      activeBazaar: {
        ...run.activeBazaar,
        repairPurchased: true,
      },
    });
    return true;
  }, [run]);

  const leaveBazaar = useCallback(() => {
    setRun((prev) => {
      if (!prev?.activeBazaar) return prev;
      const cleared = markNodeState(prev, prev.activeBazaar.nodeId, { cleared: true });
      return { ...cleared, activeBazaar: null };
    });
  }, []);

  // --- Field Hangar Actions (1 choice per visit) ---
  const hangarRepairHull = useCallback(() => {
    setRun((prev) => {
      if (!prev?.activeHangarNodeId) return prev;
      const def = compileFlatDefenseProfile(
        prev.planeId,
        prev.relicIds,
        prev.airframeTweaks,
        prev.barrel.retrofits,
        prev.elitesSlain
      );
      const heal = Math.round(
        def.maxHull * getRelicHangarRepairFraction(prev.relicIds)
      );
      const cleared = markNodeState(prev, prev.activeHangarNodeId, { cleared: true });
      return {
        ...cleared,
        hull: Math.min(def.maxHull, prev.hull + heal),
        activeHangarNodeId: null,
        hangarTuneUpChoices: [],
      };
    });
  }, []);

  const hangarUpgradeModule = useCallback(
    (location: 'slot' | 'reserve', index: number) => {
      setRun((prev) => {
        if (!prev?.activeHangarNodeId) return prev;
        let nextBarrel = prev.barrel;
        if (location === 'slot') {
          const item = prev.barrel.slots[index];
          if (!item || item.upgraded) return prev;
          const nextSlots = [...prev.barrel.slots];
          nextSlots[index] = upgradeModuleItem(item);
          nextBarrel = { ...prev.barrel, slots: nextSlots };
        } else {
          const item = prev.barrel.reserve[index];
          if (!item || item.upgraded) return prev;
          const nextReserve = [...prev.barrel.reserve];
          nextReserve[index] = upgradeModuleItem(item);
          nextBarrel = { ...prev.barrel, reserve: nextReserve };
        }

        const def = compileFlatDefenseProfile(
          prev.planeId,
          prev.relicIds,
          prev.airframeTweaks,
          nextBarrel.retrofits,
          prev.elitesSlain
        );
        const aceMechanicHeal = prev.relicIds.includes('ace_mechanic') ? 15 : 0;
        const cleared = markNodeState(prev, prev.activeHangarNodeId, { cleared: true });
        return {
          ...cleared,
          barrel: nextBarrel,
          hull: Math.min(def.maxHull, prev.hull + aceMechanicHeal),
          activeHangarNodeId: null,
          hangarTuneUpChoices: [],
        };
      });
    },
    []
  );

  const hangarApplyTuneUp = useCallback(
    (tuneUp: FieldTuneUp, targetSlotIndex?: number) => {
      setRun((prev) => {
        if (!prev?.activeHangarNodeId) return prev;
        const applied = applyTuneUpToRun(prev, tuneUp, targetSlotIndex);
        const cleared = markNodeState(applied, prev.activeHangarNodeId, {
          cleared: true,
        });
        return {
          ...cleared,
          activeHangarNodeId: null,
          hangarTuneUpChoices: [],
        };
      });
    },
    []
  );

  const leaveHangar = useCallback(() => {
    setRun((prev) => {
      if (!prev?.activeHangarNodeId) return prev;
      const cleared = markNodeState(prev, prev.activeHangarNodeId, { cleared: true });
      return { ...cleared, activeHangarNodeId: null, hangarTuneUpChoices: [] };
    });
  }, []);

  return {
    meta,
    run,
    lastRunUnlocks,
    castPlan,
    defenseProfile,
    chainReadout,
    reachableNodeIds,
    startNewRun,
    abandonRun,
    resetMetaProgress,
    enterMapNode,
    resolveCombatOutcome,
    swapBarrelSlots,
    moveSlotToReserve,
    swapSlotWithReserve,
    discardReserveModule,
    discardSlotModule,
    draftRewardModule,
    skipRewardModule,
    claimRewardRelic,
    pickRewardTuneUp,
    pickBossRetrofit,
    finishRewardAndContinue,
    buyBazaarModule,
    buyBazaarRelic,
    buyBazaarRepair,
    leaveBazaar,
    hangarRepairHull,
    hangarUpgradeModule,
    hangarApplyTuneUp,
    leaveHangar,
  };
}
