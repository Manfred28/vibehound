import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getStarterPlane } from '../game/airframes/starterPlanes';
import { compileBarrelPlan } from '../game/chainCompiler';
import type { FlightState } from '../game/challenges/flight';
import { recordFlight, saveCheckpoint, type FlightReward } from '../game/challenges/flightRecords';
import {
  buildPlainLanguageChainReadout,
  type ChainReadoutSummary,
  findTriggerLink,
} from '../game/chainReadout';
import { getBossRecovery, getHangarSupply } from '../game/ascension';
import { compileRunDefense } from '../game/flight/defense';
import {
  type ChartPageId,
  getBossHullMult,
  getBeatenBosses,
  getBossPools,
  getModulePool,
  getRelicPool,
  getRunStrength,
  restorePage,
  type StrengthUpgradeId,
} from '../game/meta/chartPages';
import { createDefaultMetaSave, landRun, type RunUnlockAward } from '../game/meta/metaProgression';
import {
  addOrFuseModuleInBarrel,
  createStarterBarrel,
  expandBarrelSlots,
  rollModuleDraftChoices,
  rollRareModuleOffer,
} from '../game/ordnance/draftPool';
import { createModuleItem, upgradeModuleItem } from '../game/ordnance/moduleCatalog';
import { recordRunStep } from '../game/persistence/choiceLog';
import {
  loadActiveRun,
  loadMetaSave,
  saveActiveRun,
  saveMetaSave,
} from '../game/persistence/saveMigration';
import { rollEliteRelics } from '../game/relics/relicOffers';
import {
  getRelicEncounterClearHullHeal,
  getRelicHangarRepairFraction,
  getRelicNodeClearScripBonus,
  getRelicSkipDraftScripBonus,
} from '../game/relics/relicHooks';
import { markScenePlayed, type PostScene } from '../game/story/postStory';
import { generateBazaarStock } from '../game/runMap/bazaarStock';
import { payForDraftReroll } from '../game/runMap/draftReroll';
import { getClearScrip, sellModule } from '../game/runMap/scripPay';
import {
  getTradeInOffers,
  type ModuleLocation,
  moveTuneUp,
  NO_HANGAR_VISIT,
  rollHangarVisit,
  tradeInModule,
} from '../game/runMap/hangar';
import {
  ACT_BOSS_POOLS,
  generateRunMap,
  getActMap,
  getReachableNodeIds,
} from '../game/runMap/mapGenerator';
import { buildCombatEncounter } from '../game/runMap/nodeEncounters';
import {
  AIRSPACE_FRONT_SPECS,
} from '../game/runMap/routeFeatures';
import { isDevSandboxEnabled } from '../game/version';
import type {
  AscensionLevel,
  BazaarStock,
  BossKindId,
  BarrelState,
  CastPlan,
  CombatEncounterConfig,
  FieldTuneUp,
  FlatDefenseProfile,
  MetaSaveState,
  ModuleArchetypeId,
  NodeRewardState,
  RelicId,
  RetrofitId,
  RunMapNode,
  RunState,
  RunStats,
  StarterPlaneId,
} from '../game/types';
import {
  fitRetrofit,
  pickDefaultRetrofitSlot,
  rollAirframeRetrofitChoices,
} from '../game/upgrades/airframeRetrofits';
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
  lastRunUnlockAwards: RunUnlockAward[];
  castPlan: CastPlan | null;
  defenseProfile: FlatDefenseProfile | null;
  chainReadout: ChainReadoutSummary | null;
  reachableNodeIds: Set<string>;
  startNewRun: (planeId: StarterPlaneId, ascension: AscensionLevel, chillMode?: boolean) => RunState;
  /** Ends the run. An unfinished run is landed first; returns whether it earned a landing. */
  abandonRun: () => boolean;
  // Winghound Post
  restoreChartPage: (id: ChartPageId) => void;
  finishScene: (scene: PostScene) => void;
  /** Writes a finished flight log attempt to the save and says what it earned. */
  landFlight: (flight: FlightState) => FlightReward;
  keepFlight: (flight: FlightState) => void;
  toggleStrength: (id: StrengthUpgradeId) => void;
  chooseRoute: (boss: BossKindId | null) => void;
  seePages: (ids: ChartPageId[]) => void;
  markColdOpenPlayed: () => void;
  markBiomeSeen: (biomeKey: string) => void;
  markBanterSeen: (banterId: string) => void;
  markRelicLoreSeen: () => void;
  markWorldChatterSeen: (id: string) => void;
  rerollRewardModules: () => void;
  resetMetaProgress: () => void;
  enterMapNode: (
    nodeId: string
  ) =>
    | { kind: 'combat'; encounter: CombatEncounterConfig; nextRun: RunState }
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
  sellModule: (location: ModuleLocation, index: number) => void;
  // Reward actions
  draftRewardModule: (moduleUid: string) => 'fused' | 'slotted' | 'reserved' | 'full';
  skipRewardModule: () => void;
  claimRewardRelic: (id: RelicId) => void;
  pickRewardTuneUp: (tuneUp: FieldTuneUp, targetSlotIndex?: number) => void;
  /** `slotIdx` is the chamber for a slot-based retrofit. */
  pickBossRetrofit: (retrofitId: RetrofitId, slotIdx?: number) => void;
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
  hangarTradeIn: (
    location: ModuleLocation,
    index: number,
    archetypeId: ModuleArchetypeId
  ) => void;
  hangarMoveTuneUp: (from: number, to: number) => void;
  leaveHangar: () => void;
}

function rollBazaarStock(run: RunState, nodeId: string): BazaarStock {
  return generateBazaarStock({
    nodeId,
    barrel: run.barrel,
    relicIds: run.relicIds,
    maxHull: compileRunDefense(run).maxHull,
    modulePool: run.modulePool,
    relicPool: run.relicPool,
    ascension: run.ascension,
  });
}

/** Local testing only: roughly what a run carries by Act 2 or 3. */
function getSandboxSlots(act: 2 | 3): Pick<BarrelState, 'slotCount' | 'slots'> {
  const slotCount = act === 3 ? 8 : 6;
  const ids: ModuleArchetypeId[] = [
    'twin_barrel', 'deadeye_lens', 'rivet_bolt', 'on_crit_trigger', 'heavy_brass', 'rail_slug',
  ];
  return { slotCount, slots: Array.from({ length: slotCount }, (_, i) => (ids[i] ? createModuleItem(ids[i], true) : null)) };
}

export function useRoguelikeRun(): RoguelikeRunController {
  const [meta, setMeta] = useState<MetaSaveState>(() => loadMetaSave());
  const [run, setRun] = useState<RunState | null>(() => loadActiveRun());
  const [lastRunUnlocks, setLastRunUnlocks] = useState<string[]>([]);
  const [lastRunUnlockAwards, setLastRunUnlockAwards] = useState<RunUnlockAward[]>([]);

  useEffect(() => {
    saveMetaSave(meta);
  }, [meta]);

  useEffect(() => {
    saveActiveRun(run && run.status === 'active' ? run : null);
  }, [run]);

  const loggedRun = useRef(run);
  useEffect(() => {
    recordRunStep(loggedRun.current, run);
    loggedRun.current = run;
  }, [run]);

  const defenseProfile = useMemo<FlatDefenseProfile | null>(() => {
    if (!run) return null;
    return compileRunDefense(run);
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
    (planeId: StarterPlaneId, ascension: AscensionLevel, chillMode = false): RunState => {
      // Starting over an unfinished run still pays for what that run did.
      const landed =
        run?.status === 'active' ? landRun(meta, run, { outcome: 'quit' }).nextMeta : meta;
      const plane = getStarterPlane(planeId);
      const { bonusScrip, bonusReserve, ...strength } = getRunStrength(landed);
      const barrel = createStarterBarrel(planeId);
      const effectiveAscension: AscensionLevel = chillMode ? 0 : ascension;
      const seed = Math.floor(Date.now() % 2147483647) || 1337;
      const bossPools = { ...getBossPools(landed) };
      let firstAct: 1 | 2 | 3 = 1;
      if (isDevSandboxEnabled() && typeof window !== 'undefined') {
        const params = new URLSearchParams(window.location.search);
        const forcedBoss = params.get('boss');
        if (forcedBoss) {
          for (const actNum of [1, 2, 3] as const) {
            if (ACT_BOSS_POOLS[actNum].some((b) => b.kind === forcedBoss)) {
              bossPools[actNum] = [forcedBoss as BossKindId];
              // `&skip` starts in that boss's act, with a barrel to match.
              if (params.has('skip')) firstAct = actNum;
            }
          }
        }
      }
      const map = generateRunMap(seed, bossPools, effectiveAscension, getBeatenBosses(landed));
      const draft: RunState = {
        runId: `run_${seed}_${Math.floor(Math.random() * 9999)}`,
        seed,
        planeId,
        ascension: effectiveAscension,
        ...(chillMode ? { chillMode: true } : {}),
        act: firstAct,
        map,
        currentNodeId: null,
        hull: 0,
        brassScrip: 30 + bonusScrip,
        barrel: {
          ...barrel,
          ...(firstAct !== 1 ? getSandboxSlots(firstAct) : {}),
          reserveCapacity: barrel.reserveCapacity + bonusReserve,
        },
        relicIds: [plane.starterRelicId],
        airframeTweaks: [],
        elitesSlain: 0,
        bossesSlain: 0,
        nodesCleared: 0,
        score: 0,
        totalKills: 0,
        pendingReward: null,
        activeBazaar: null,
        activeHangarNodeId: null,
        ...NO_HANGAR_VISIT,
        status: 'active',
        modulePool: getModulePool(landed, planeId),
        relicPool: getRelicPool(landed),
        ...strength,
        bossesBeaten: [],
        elapsedCombatSec: 0,
      };
      const nextRun = { ...draft, hull: compileRunDefense(draft).maxHull };
      setMeta({
        ...landed,
        lastPlaneId: planeId,
        // The chosen altitude, also when Chill Mode flies this run at 0.
        ascensionByPlane: { ...landed.ascensionByPlane, [planeId]: ascension },
        chillMode: Boolean(chillMode),
      });
      setLastRunUnlocks([]);
      setLastRunUnlockAwards([]);
      setRun(nextRun);
      return nextRun;
    },
    [run, meta]
  );

  const abandonRun = useCallback((): boolean => {
    let landed = false;
    if (run?.status === 'active') {
      const { nextMeta } = landRun(meta, run, { outcome: 'quit' });
      landed = nextMeta !== meta;
      setMeta(nextMeta);
      setLastRunUnlocks([]);
      setLastRunUnlockAwards([]);
    }
    setRun(null);
    saveActiveRun(null);
    return landed;
  }, [run, meta]);

  const restoreChartPage = useCallback((id: ChartPageId) => {
    setMeta((prev) => restorePage(prev, id));
  }, []);

  const finishScene = useCallback((scene: PostScene) => {
    setMeta((prev) => markScenePlayed(prev, scene));
  }, []);

  const landFlight = useCallback(
    (flight: FlightState): FlightReward => {
      const { nextMeta, reward } = recordFlight(meta, flight);
      setMeta(nextMeta);
      return reward;
    },
    [meta]
  );

  const keepFlight = useCallback((flight: FlightState) => {
    setMeta((prev) => saveCheckpoint(prev, flight));
  }, []);

  const toggleStrength = useCallback((id: StrengthUpgradeId) => {
    setMeta((prev) => ({
      ...prev,
      disabledUpgrades: prev.disabledUpgrades.includes(id)
        ? prev.disabledUpgrades.filter((u) => u !== id)
        : [...prev.disabledUpgrades, id],
    }));
  }, []);

  const chooseRoute = useCallback((boss: BossKindId | null) => {
    setMeta((prev) => ({ ...prev, knownRoute: boss }));
  }, []);

  const seePages = useCallback((ids: ChartPageId[]) => {
    setMeta((prev) => ({ ...prev, seenPages: [...new Set([...prev.seenPages, ...ids])] }));
  }, []);

  const markColdOpenPlayed = useCallback(() => {
    setMeta((prev) =>
      prev.playedBeats.includes('S0')
        ? prev
        : { ...prev, playedBeats: [...prev.playedBeats, 'S0'] }
    );
  }, []);

  const markBiomeSeen = useCallback((biomeKey: string) => {
    setMeta((prev) =>
      prev.seenBiomes.includes(biomeKey)
        ? prev
        : { ...prev, seenBiomes: [...prev.seenBiomes, biomeKey] }
    );
  }, []);

  const markBanterSeen = useCallback((banterId: string) => {
    setMeta((prev) =>
      prev.seenBanterIds.includes(banterId)
        ? prev
        : { ...prev, seenBanterIds: [...prev.seenBanterIds, banterId] }
    );
  }, []);

  const markRelicLoreSeen = useCallback(() => {
    setMeta((prev) =>
      prev.seenRelicLoreBadge ? prev : { ...prev, seenRelicLoreBadge: true }
    );
  }, []);

  const markWorldChatterSeen = useCallback((id: string) => {
    setMeta((prev) =>
      prev.seenWorldChatter.includes(id)
        ? prev
        : { ...prev, seenWorldChatter: [...prev.seenWorldChatter, id] }
    );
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

      if (node.type === 'hangar') {
        let updated = markNodeState(run, node.id, { visited: true });
        updated = {
          ...updated,
          currentNodeId: node.id,
          activeHangarNodeId: node.id,
          ...rollHangarVisit(run),
          activeBazaar: null,
          pendingReward: null,
        };
        setRun(updated);
        return { kind: 'hangar' as const, nextRun: updated };
      }

      const encounter = buildCombatEncounter(
        actMap,
        node,
        run.chillMode ? 0 : run.ascension,
        getBossHullMult(meta, actMap.bossKind, run.act),
        Boolean(run.chillMode)
      );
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
      if (!meta.triggerLinked && castPlan && findTriggerLink(castPlan, run.barrel)) {
        setMeta((prev) => ({ ...prev, triggerLinked: true }));
      }
      return { kind: 'combat' as const, encounter, nextRun: updated };
    },
    [run, meta, castPlan]
  );

  const resolveCombatOutcome = useCallback(
    (
      stats: RunStats
    ): {
      outcome: 'reward' | 'boss_reward' | 'victory' | 'defeat';
      newlyUnlocked: string[];
    } => {
      if (!run) return { outcome: 'defeat', newlyUnlocked: [] };

      const nextElapsedCombatSec = Number(
        ((run.elapsedCombatSec ?? 0) + (stats.durationSec ?? 0)).toFixed(1)
      );

      if (stats.outcome === 'death') {
        const lostRun: RunState = {
          ...run,
          hull: 0,
          score: run.score + stats.kills * 15,
          totalKills: run.totalKills + stats.kills,
          elapsedCombatSec: nextElapsedCombatSec,
          status: 'defeat',
        };
        const { nextMeta, newlyUnlocked, unlockAwards } = landRun(meta, lostRun, {
          outcome: 'lost',
          lostTo: stats.nodeType === 'boss' ? getActMap(run.map, run.act).bossKind : null,
          bossLowestHpPct: stats.nodeType === 'boss' ? stats.bossLowestHpPct : undefined,
        });
        setMeta(nextMeta);
        setLastRunUnlocks(newlyUnlocked);
        setLastRunUnlockAwards(unlockAwards);
        setRun(lostRun);
        return { outcome: 'defeat', newlyUnlocked };
      }

      const isElite = stats.nodeType === 'elite';
      const isBoss = stats.nodeType === 'boss';
      const isSkyEvent = stats.nodeType === 'sky_event';

      const nextElitesSlain = run.elitesSlain + (isElite ? 1 : 0);
      const nextBossesSlain = run.bossesSlain + (isBoss ? 1 : 0);
      const nextBossesBeaten = isBoss
        ? [...run.bossesBeaten, getActMap(run.map, run.act).bossKind]
        : run.bossesBeaten;
      const nextNodesCleared = run.nodesCleared + 1;
      const nextScore =
        run.score +
        stats.kills * 25 +
        (isBoss ? 1200 : isElite ? 400 : 150) * run.act;

      const actMap = getActMap(run.map, run.act);
      const clearedNode = actMap.nodes.find((n) => n.id === stats.nodeId);
      const frontSpec = clearedNode?.airspaceFront
        ? AIRSPACE_FRONT_SPECS[clearedNode.airspaceFront]
        : null;

      const eventPay = stats.skyEventCompleted ? 'event' : 'eventMissed';
      const paidStop = isBoss ? 'boss' : isElite ? 'elite' : isSkyEvent ? eventPay : 'skirmish';
      const clearScrip = getClearScrip(paidStop, clearedNode);
      const relicBonusScrip = getRelicNodeClearScripBonus(run.relicIds, isElite);
      const scripEarned = stats.scripCollected + clearScrip + relicBonusScrip;

      const def = compileRunDefense({ ...run, elitesSlain: nextElitesSlain });

      // Post-combat relic & airspace front healing (e.g. Lucky Aviator Scarf, Calm Skies)
      const clearHeal = getRelicEncounterClearHullHeal(run.relicIds);
      const frontHeal =
        !isBoss && frontSpec && frontSpec.clearHullHealFrac > 0
          ? Math.round(def.maxHull * frontSpec.clearHullHealFrac)
          : 0;
      const bossHealFrac = getBossRecovery(run.ascension) + (run.bossRecoveryBonus ?? 0);
      const bossHeal = isBoss ? Math.round(def.maxHull * bossHealFrac) : 0;
      const totalHeal = clearHeal + frontHeal + bossHeal;
      const nextHull = Math.min(
        def.maxHull,
        Math.max(1, stats.remainingHull) + totalHeal
      );

      const nextFlawlessBossKind =
        isBoss && stats.damageTakenHull === 0
          ? actMap.bossKind
          : (run.flawlessBossKind ?? null);
      const nextBaronCracked = Boolean(run.baronCracked || stats.baronDefeated);

      // Act 3 Boss Victory!
      if (isBoss && run.act === 3) {
        let clearedRun = markNodeState(run, stats.nodeId, { cleared: true });
        clearedRun = {
          ...clearedRun,
          hull: nextHull,
          brassScrip: run.brassScrip + scripEarned,
          elitesSlain: nextElitesSlain,
          bossesSlain: nextBossesSlain,
          bossesBeaten: nextBossesBeaten,
          nodesCleared: nextNodesCleared,
          score: nextScore,
          totalKills: run.totalKills + stats.kills,
          elapsedCombatSec: nextElapsedCombatSec,
          flawlessBossKind: nextFlawlessBossKind,
          baronCracked: nextBaronCracked,
          status: 'victory',
          pendingReward: null,
        };
        const { nextMeta, newlyUnlocked, unlockAwards } = landRun(meta, clearedRun, {
          outcome: 'won',
          hullShare: Math.max(0, stats.remainingHull) / def.maxHull,
        });
        setMeta(nextMeta);
        setLastRunUnlocks(newlyUnlocked);
        setLastRunUnlockAwards(unlockAwards);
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

      const rawModuleChoices = isBoss
        ? []
        : rollModuleDraftChoices({
            barrel: nextBarrel,
            relicIds: run.relicIds,
            pool: run.modulePool,
            isFirstDraft: run.nodesCleared === 0,
            teachTriggers: !meta.triggerLinked,
            skirmishIntel: clearedNode?.skirmishIntel,
            guaranteeUpgraded: frontSpec?.upgradesDraftCard,
          });
      const prevOfferedRares = run.offeredRareIds ?? [];
      const rareOffer =
        isElite || (isBoss && run.act < 3)
          ? rollRareModuleOffer(prevOfferedRares, run.modulePool)
          : null;
      const nextOfferedRareIds = rareOffer
        ? [...prevOfferedRares, rareOffer.archetypeId]
        : prevOfferedRares;
      const moduleChoices = rareOffer
        ? isElite && rawModuleChoices.length > 0
          ? [...rawModuleChoices.slice(0, -1), rareOffer]
          : [...rawModuleChoices, rareOffer]
        : rawModuleChoices;

      const [relicChoice = null, otherRelicChoice = null] = isElite
        ? rollEliteRelics({
            ownedRelicIds: run.relicIds,
            barrel: nextBarrel,
            pool: run.relicPool,
            modulePool: run.modulePool,
          })
        : [];
      // The Gilded Baron pays with his Bazaar, not with a tune-up; soft-failed sky events omit the bonus tune-up.
      const tuneUpChoices =
        isSkyEvent && clearedNode?.type !== 'bazaar' && stats.skyEventCompleted
          ? rollFieldTuneUpChoices(3, run.airframeTweaks)
          : [];
      const retrofitChoices = isBoss
        ? rollAirframeRetrofitChoices(nextBarrel.retrofits, undefined, undefined, nextBarrel)
        : [];

      const reward: NodeRewardState = {
        nodeId: stats.nodeId,
        nodeType: stats.nodeType,
        scripEarned,
        skipScripBonus: getRelicSkipDraftScripBonus(run.relicIds),
        moduleChoices,
        modulePicked: moduleChoices.length === 0,
        relicChoice,
        otherRelicChoice,
        relicClaimed: relicChoice === null,
        tuneUpChoices,
        tuneUpPicked: tuneUpChoices.length === 0,
        retrofitChoices,
        retrofitPicked: retrofitChoices.length === 0,
        slotsGranted,
        hullRecovered: totalHeal,
        opensBazaar: stats.baronDefeated,
      };

      let clearedRun = markNodeState(run, stats.nodeId, { cleared: true });
      clearedRun = {
        ...clearedRun,
        hull: nextHull,
        offeredRareIds: nextOfferedRareIds,
        brassScrip: run.brassScrip + scripEarned,
        barrel: nextBarrel,
        elitesSlain: nextElitesSlain,
        bossesSlain: nextBossesSlain,
        bossesBeaten: nextBossesBeaten,
        nodesCleared: nextNodesCleared,
        score: nextScore,
        totalKills: run.totalKills + stats.kills,
        elapsedCombatSec: nextElapsedCombatSec,
        flawlessBossKind: nextFlawlessBossKind,
        baronCracked: nextBaronCracked,
        safeReturnLeft: Boolean(run.safeReturnLeft) && !stats.safeReturnUsed,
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

  const sellModuleAt = useCallback((location: ModuleLocation, index: number) => {
    setRun((prev) => prev && sellModule(prev, location, index));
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

  const rerollRewardModules = useCallback(() => {
    if (!run) return;
    const paid = payForDraftReroll(run);
    if (!paid?.pendingReward) return;
    const { pendingReward } = paid;
    const rewardNode = getActMap(run.map, run.act).nodes.find((n) => n.id === pendingReward.nodeId);
    const front = rewardNode?.airspaceFront;
    setRun({
      ...paid,
      pendingReward: {
        ...pendingReward,
        moduleChoices: rollModuleDraftChoices({
          barrel: run.barrel,
          relicIds: run.relicIds,
          pool: run.modulePool,
          isFirstDraft: run.nodesCleared === 1,
          teachTriggers: !meta.triggerLinked,
          skirmishIntel: rewardNode?.skirmishIntel,
          guaranteeUpgraded: front && AIRSPACE_FRONT_SPECS[front].upgradesDraftCard,
          recommendFit: true,
          excludeIds: pendingReward.moduleChoices.map((m) => m.archetypeId),
          count: pendingReward.moduleChoices.length,
        }),
      },
    });
  }, [run, meta.triggerLinked]);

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

  const claimRewardRelic = useCallback((relicId: RelicId) => {
    setRun((prev) => {
      if (
        !prev?.pendingReward ||
        prev.pendingReward.relicClaimed ||
        ![prev.pendingReward.relicChoice, prev.pendingReward.otherRelicChoice].some(
          (r) => r?.id === relicId
        )
      ) {
        return prev;
      }
      const nextRelics = prev.relicIds.includes(relicId)
        ? prev.relicIds
        : [...prev.relicIds, relicId];
      const nextDef = compileRunDefense({ ...prev, relicIds: nextRelics });
      const prevDef = compileRunDefense(prev);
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
        ? { ...prev.barrel, reserveCapacity: Math.min(4, prev.barrel.reserveCapacity + 1) }
        : prev.barrel;
    const nextDef = compileRunDefense({ ...prev, airframeTweaks: nextTweaks, barrel: nextBarrel });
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

  const pickBossRetrofit = useCallback((retrofitId: RetrofitId, slotIdx?: number) => {
    setRun((prev) => {
      if (!prev?.pendingReward || prev.pendingReward.retrofitPicked) return prev;
      const nextBarrel = fitRetrofit(
        prev.barrel,
        retrofitId,
        slotIdx ?? pickDefaultRetrofitSlot(retrofitId, prev.barrel)
      );
      const nextDef = compileRunDefense({ ...prev, barrel: nextBarrel });
      return {
        ...prev,
        hull: Math.min(nextDef.maxHull, prev.hull),
        barrel: nextBarrel,
        pendingReward: {
          ...prev.pendingReward,
          retrofitPicked: true,
        },
      };
    });
  }, []);

  const finishRewardAndContinue = useCallback(() => {
    if (run?.pendingReward?.opensBazaar) {
      // Stocked now, so it knows about the module just drafted.
      const activeBazaar = rollBazaarStock(run, run.pendingReward.nodeId);
      setRun({ ...run, pendingReward: null, activeBazaar });
      return;
    }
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
  }, [run]);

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
    const prevDef = compileRunDefense(run);
    const nextDef = compileRunDefense({ ...run, relicIds: nextRelics });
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
    const def = compileRunDefense(run);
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
      const def = compileRunDefense(prev);
      const heal = Math.round(
        def.maxHull * getRelicHangarRepairFraction(prev.relicIds) * getHangarSupply(prev.ascension)
      );
      const cleared = markNodeState(prev, prev.activeHangarNodeId, { cleared: true });
      return {
        ...cleared,
        hull: Math.min(def.maxHull, prev.hull + heal),
        activeHangarNodeId: null,
        ...NO_HANGAR_VISIT,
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

        const def = compileRunDefense({ ...prev, barrel: nextBarrel });
        const aceMechanicHeal = prev.relicIds.includes('ace_mechanic') ? 15 : 0;
        const cleared = markNodeState(prev, prev.activeHangarNodeId, { cleared: true });
        return {
          ...cleared,
          barrel: nextBarrel,
          hull: Math.min(def.maxHull, prev.hull + aceMechanicHeal),
          activeHangarNodeId: null,
          ...NO_HANGAR_VISIT,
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
          ...NO_HANGAR_VISIT,
        };
      });
    },
    []
  );

  const finishHangarJob = (prev: RunState, barrel: BarrelState): RunState => {
    if (barrel === prev.barrel || !prev.activeHangarNodeId) return prev;
    const cleared = markNodeState(prev, prev.activeHangarNodeId, { cleared: true });
    return { ...cleared, barrel, activeHangarNodeId: null, ...NO_HANGAR_VISIT };
  };

  const hangarTradeIn = useCallback(
    (location: ModuleLocation, index: number, archetypeId: ModuleArchetypeId) => {
      setRun((prev) => {
        if (!prev?.hangarStations.includes('trade_in')) return prev;
        const offers = getTradeInOffers(prev, prev.hangarTradeOrder, location, index);
        if (!offers.includes(archetypeId)) return prev;
        return finishHangarJob(prev, tradeInModule(prev.barrel, location, index, archetypeId));
      });
    },
    []
  );

  const hangarMoveTuneUp = useCallback((from: number, to: number) => {
    setRun((prev) => {
      if (!prev?.hangarStations.includes('move_tune_up')) return prev;
      return finishHangarJob(prev, moveTuneUp(prev.barrel, from, to));
    });
  }, []);

  const leaveHangar = useCallback(() => {
    setRun((prev) => {
      if (!prev?.activeHangarNodeId) return prev;
      const cleared = markNodeState(prev, prev.activeHangarNodeId, { cleared: true });
      return { ...cleared, activeHangarNodeId: null, ...NO_HANGAR_VISIT };
    });
  }, []);

  return {
    meta,
    run,
    lastRunUnlocks,
    lastRunUnlockAwards,
    castPlan,
    defenseProfile,
    chainReadout,
    reachableNodeIds,
    startNewRun,
    abandonRun,
    restoreChartPage,
    finishScene,
    landFlight,
    keepFlight,
    toggleStrength,
    chooseRoute,
    seePages,
    markColdOpenPlayed,
    markBiomeSeen,
    markBanterSeen,
    markRelicLoreSeen,
    markWorldChatterSeen,
    rerollRewardModules,
    resetMetaProgress,
    enterMapNode,
    resolveCombatOutcome,
    swapBarrelSlots,
    moveSlotToReserve,
    swapSlotWithReserve,
    sellModule: sellModuleAt,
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
    hangarTradeIn,
    hangarMoveTuneUp,
    leaveHangar,
  };
}
