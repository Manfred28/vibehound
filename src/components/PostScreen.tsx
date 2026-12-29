import { Archive, BookOpen, Check, Lock, Plane, ScrollText, Wind } from 'lucide-react';
import { Fragment, useEffect, useState } from 'react';
import chartCloudlineUrl from '../assets/images/chart_sheet_cloudline_1798544004850.jpg';
import chartLedgerUrl from '../assets/images/chart_sheet_flight_ledger_1798544010106.jpg';
import chartFoundryUrl from '../assets/images/chart_sheet_foundry_sanctum_1798544007933.jpg';
import chartSilkShaftsUrl from '../assets/images/chart_sheet_silk_shafts_1798544004966.jpg';
import chartCrownUrl from '../assets/images/chart_sheet_the_crown_1798544008533.jpg';
import chartDeepUrl from '../assets/images/chart_sheet_the_deep_1798544007526.jpg';
import chartRollUrl from '../assets/images/post_chart_unrolling_1798241410396.jpg';
import deskUrl from '../assets/images/post_desk_backdrop_1798241410391.jpg';
import { FLIGHT_LOGS, getFlightLog, type FlightLogId } from '../game/challenges/flightLogs';
import { bringsOwnCats } from '../game/runMap/nodeEncounters';
import { getClearReward, getFlightRecord, GOLD_POSTMARKS } from '../game/challenges/flightRecords';
import { STARTER_PLANES } from '../game/airframes/starterPlanes';
import {
  CHART_PAGES,
  CHART_SHEETS,
  type ChartPage,
  type ChartPageId,
  type ChartPageStatus,
  type ChartSheetId,
  type ChartTab,
  getBossAct,
  getBossName,
  getChartPage,
  getNewcomer,
  getNewPages,
  getOpeningTab,
  getPageTab,
  getNyxTalk,
  getRouteChoices,
  getPageStatus,
  getSuggestion,
  isPilotUnlocked,
  isTabComplete,
  type StrengthUpgradeId,
} from '../game/meta/chartPages';
import { MODULE_BLUEPRINTS } from '../game/ordnance/moduleCatalog';
import { PILOT_SPEAKER } from '../game/pilotRadio';
import { getBossSpeakerId, type RadioSpeakerId } from '../game/radioChatter';
import { getRelicDef } from '../game/relics/relicCatalog';
import { loadSeenChatterIds } from '../game/persistence/seenChatter';
import { getSeenBossWireEntries } from '../game/story/bossWireArchive';
import { ODILE_SOLD_STRENGTH, ODILE_WAKES_BOSS } from '../game/story/odileLines';
import {
  getAmbientDeskRemark,
  getPresentPostCast,
  getSeenBanterScenes,
  type PostCastMemberId,
} from '../game/story/postBanter';
import { getDueScene, getLogbook, getPageScene, type PostScene as Scene } from '../game/story/postStory';
import type { AscensionLevel, BossKindId, MetaSaveState, StarterPlaneId } from '../game/types';
import { LEVEL_NAME } from './FlightLogScreen';
import { ModuleIcon, RelicCharm } from './ModuleIcon';
import { PostScene } from './PostScene';
import { SpeakerPortrait } from './RadioChatterOverlay';
import { RunHistoryList } from './RunHistoryLedger';
import { BrassCornerRivets, PilotPortraitMedallion } from './TactileChrome';

interface PostScreenProps {
  meta: MetaSaveState;
  onRestorePage: (id: ChartPageId) => void;
  onSceneDone: (scene: Scene) => void;
  onBanterSeen: (banterId: string) => void;
  onToggleStrength: (id: StrengthUpgradeId) => void;
  onChooseRoute: (boss: BossKindId | null) => void;
  onSeePages: (ids: ChartPageId[]) => void;
  onOpenRelicCabinet: () => void;
  onFlyLog: (id: FlightLogId) => void;
  onFly: (planeId: StarterPlaneId, ascension: AscensionLevel, chillMode: boolean) => void;
  onChangePlane: () => void;
  onReturnTitle: () => void;
}

const ROMAN = ['I', 'II', 'III', 'IV', 'V'] as const;
const LEDGER_SHEET: ChartSheetId = 6;

const LEVELS = ['easy', 'medium', 'hard'] as const;

const CHART_SHEET_BG: Record<ChartTab, string> = {
  1: chartCloudlineUrl,
  2: chartSilkShaftsUrl,
  3: chartFoundryUrl,
  4: chartDeepUrl,
  5: chartCrownUrl,
  6: chartLedgerUrl,
  logs: chartLedgerUrl,
};

const isVisible = (page: ChartPage, meta: MetaSaveState): boolean =>
  getPageStatus(page, meta).state !== 'torn';

export function PostScreen({
  meta,
  onRestorePage,
  onSceneDone,
  onBanterSeen,
  onToggleStrength,
  onChooseRoute,
  onSeePages,
  onOpenRelicCabinet,
  onFlyLog,
  onFly,
  onChangePlane,
  onReturnTitle,
}: PostScreenProps) {
  const [tab, setTab] = useState<ChartTab>(() => getOpeningTab(meta));
  const [selectedId, setSelectedId] = useState<ChartPageId | null>(() => getSuggestion(meta).pageId);
  // Cards keep their "New" mark for this whole visit; tabs lose theirs once turned to.
  const [seenBefore] = useState(meta.seenPages);
  const [odileSays, setOdileSays] = useState<string | null>(null);
  const [pageScene, setPageScene] = useState<Scene | null>(null);
  const [banterScene, setBanterScene] = useState<Scene | null>(null);
  const [deskRemark, setDeskRemark] = useState<string | null>(null);
  const [remarkClicks, setRemarkClicks] = useState<Partial<Record<PostCastMemberId, number>>>({});
  const [logbookOpen, setLogbookOpen] = useState(false);
  const [chartScrollsOpen, setChartScrollsOpen] = useState(false);
  const [chillMode, setChillMode] = useState<boolean>(Boolean(meta.chillMode));

  const dueScene = getDueScene(meta);
  const scene = dueScene ?? pageScene ?? banterScene;
  const landing = meta.lastLanding;
  const suggestion = getSuggestion(meta);
  const sheet = tab === 'logs' ? null : CHART_SHEETS[tab - 1];
  const pages = CHART_PAGES.filter((p) => getPageTab(p) === tab);
  const newPages = getNewPages(meta);
  const selected = pages.find((p) => p.id === selectedId && isVisible(p, meta)) ?? null;
  const presentCast = getPresentPostCast(meta);
  const unreadBanterCount = presentCast.filter((m) => m.unreadBanter !== null).length;
  const hasNewRelicLore = meta.playedBeats.includes('S7') && !meta.seenRelicLoreBadge;

  const tabs: ChartTab[] = [1, 2, 3, 4, 5, 'logs', ...(meta.maxUnlockedAscension > 0 ? [LEDGER_SHEET] : [])];

  const planeId = isPilotUnlocked(meta, meta.lastPlaneId) ? meta.lastPlaneId : 'terrier';
  // Climbing slows the story, so a waiting newcomer is always met at Ascension 0.
  const rank = getNewcomer(meta) ? 0 : (meta.ascensionByPlane[planeId] ?? 0);
  const effectiveRank: AscensionLevel = chillMode ? 0 : rank;

  const showTab = (next: ChartTab) => {
    setTab(next);
    const pick = CHART_PAGES.find((p) => p.id === suggestion.pageId);
    setSelectedId(pick && getPageTab(pick) === next ? pick.id : null);
  };

  const covered = scene !== null;
  const justSeen = covered ? '' : newPages.filter((p) => getPageTab(p) === tab).map((p) => p.id).join();
  useEffect(() => {
    if (justSeen) onSeePages(justSeen.split(',') as ChartPageId[]);
  }, [justSeen, onSeePages]);

  const card = (p: ChartPage) => (
    <PageCard
      key={p.id}
      page={p}
      status={getPageStatus(p, meta)}
      gold={meta.flightLogs[p.id]?.gold ?? false}
      isNew={!seenBefore.includes(p.id) && getPageStatus(p, meta).state === 'open'}
      selected={p.id === selected?.id}
      onSelect={() => setSelectedId(p.id)}
    />
  );

  const restore = (page: ChartPage) => {
    onRestorePage(page.id);
    if (page.wakes) setOdileSays(ODILE_WAKES_BOSS);
    else if (page.strength) setOdileSays(ODILE_SOLD_STRENGTH);
    setPageScene(getPageScene(page.id, meta));
  };

  const finishScene = (done: Scene) => {
    if (banterScene && done.id === banterScene.id) {
      onBanterSeen(done.id);
      setBanterScene(null);
      return;
    }
    onSceneDone(done);
    setPageScene(null);
  };

  const handleCastClick = (member: (typeof presentCast)[number]) => {
    if (member.unreadBanter) {
      setBanterScene(member.unreadBanter.scene);
      return;
    }
    const nextCount = (remarkClicks[member.speakerId] ?? 0) + 1;
    setRemarkClicks((prev) => ({ ...prev, [member.speakerId]: nextCount }));
    setDeskRemark(getAmbientDeskRemark(member.speakerId, nextCount - 1));
  };

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#160E08] text-[#FAF2E2] select-none">
      <img src={deskUrl} alt="" decoding="sync" referrerPolicy="no-referrer" className="absolute inset-0 w-full h-full object-cover" />
      <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(14,8,4,0.45)_0%,rgba(14,8,4,0.12)_45%,rgba(14,8,4,0.6)_100%)]" />

      <div inert={scene !== null || logbookOpen || chartScrollsOpen} className="relative h-full flex flex-col">
        <header className="shrink-0 px-3 sm:px-8 wh-safe-top pb-1 flex items-center justify-between gap-3">
          <h1 className="font-display text-xl sm:text-4xl short:text-xl font-bold text-[#FFF1CE] drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)]">
            Winghound Post
            {meta.flightLogs.C12?.delivered && (
              <span className="block text-sm sm:text-base font-semibold text-[#FFD873]">
                On the Lullaby watch
              </span>
            )}
          </h1>
          <div className="flex items-center gap-2 shrink-0">
            <span className="wh-walnut-panel rounded-lg px-3 min-h-[44px] short:min-h-[40px] inline-flex items-center gap-2 font-bold">
              <PostmarkIcon className="w-6 h-6" />
              <span className="font-display text-xl">{meta.postmarks}</span>
              <span className="hidden sm:inline text-sm">{meta.postmarks === 1 ? 'Postmark' : 'Postmarks'}</span>
            </span>
            <button
              type="button"
              onClick={onOpenRelicCabinet}
              aria-label={hasNewRelicLore ? 'Relic Cabinet, new lore notes' : 'Relic Cabinet'}
              className="relative wh-btn-steel min-h-[44px] short:min-h-[40px] px-3 rounded-lg text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
            >
              <Archive className="w-4 h-4" />
              <span className="hidden md:inline">Relic Cabinet</span>
              {hasNewRelicLore && <NewMark />}
            </button>
            <button
              type="button"
              onClick={() => setLogbookOpen(true)}
              aria-label="Logbook"
              className="wh-btn-steel min-h-[44px] short:min-h-[40px] px-3 rounded-lg text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
            >
              <BookOpen className="w-4 h-4" />
              <span className="hidden sm:inline">Logbook</span>
            </button>
            <button
              type="button"
              onClick={onReturnTitle}
              className="wh-btn-steel min-h-[44px] short:min-h-[40px] px-4 rounded-lg text-sm font-bold cursor-pointer"
            >
              Title
            </button>
          </div>
        </header>

        <main className="flex-1 min-h-0 overflow-y-auto hangar-scroll px-3 sm:px-8 py-2">
          <div className="max-w-[1280px] mx-auto flex flex-col lg:grid lg:grid-cols-[320px_minmax(0,1fr)] gap-3 sm:gap-5 short:gap-2">
            <aside className="space-y-3 short:space-y-2">
              <section aria-label="Odile" className="wh-walnut-panel rounded-xl p-3 sm:p-4 short:py-1.5 flex short:items-center lg:flex-col gap-3">
                <SpeakerPortrait
                  speakerId="odile_fairweather"
                  sizeClass="w-20 h-20 lg:w-full lg:h-auto lg:aspect-[4/3] short:w-11 short:h-11"
                />
                <div className="min-w-0 short:flex short:flex-wrap short:items-baseline short:gap-x-3">
                  <p className="font-display font-bold text-[#FDBA9F]">Odile</p>
                  <p aria-live="polite" className="text-[15px] short:text-sm leading-snug">
                    {odileSays ?? landing?.odileLine ?? 'There you are.'}
                  </p>
                  <p className="mt-2 short:mt-0 text-sm text-[#FFD873]">{suggestion.text}</p>
                </div>
              </section>

              <section
                aria-label="At the Post"
                className="wh-walnut-panel rounded-xl p-3 space-y-2.5"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <h2 className="font-display text-sm font-bold text-[#FDBA9F]">
                    At the Post
                  </h2>
                  <span className="text-xs text-[#C7B492]">
                    {unreadBanterCount > 0
                      ? `${unreadBanterCount} waiting to talk`
                      : `${presentCast.length} on deck`}
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {presentCast.map((member) => {
                    const hasUnread = member.unreadBanter !== null;
                    return (
                      <button
                        key={member.speakerId}
                        type="button"
                        onClick={() => handleCastClick(member)}
                        aria-label={
                          hasUnread
                            ? `Talk with ${member.shortLabel} — ${member.unreadBanter!.scene.title}`
                            : `Check in with ${member.shortLabel}`
                        }
                        className={`relative min-w-[54px] min-h-[54px] px-1.5 py-1 rounded-lg border flex flex-col items-center justify-center gap-1 cursor-pointer transition-transform hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-[#FFD873] ${
                          hasUnread
                            ? 'bg-[#2E1C0D] border-[#E0A94F]'
                            : 'bg-[#1D1209]/85 border-[#9B6E2A]/45 hover:border-[#C99A49]'
                        }`}
                      >
                        <SpeakerPortrait
                          speakerId={member.speakerId}
                          sizeClass="w-10 h-10"
                        />
                        <span className="text-[11px] font-semibold leading-none text-[#F4E3BC]">
                          {member.shortLabel}
                        </span>
                        {hasUnread && (
                          <span
                            aria-hidden="true"
                            className="absolute -top-1 -right-1 w-3 h-3 rounded-full bg-[#B3202F] border border-[#FFF1CE]"
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
                {deskRemark && (
                  <p
                    aria-live="polite"
                    className="pt-2 border-t border-[#9B6E2A]/35 text-xs italic leading-snug text-[#EAD7B2]"
                  >
                    {deskRemark}
                  </p>
                )}
              </section>

              {landing && landing.payout.length > 0 && (
                <section
                  aria-label="Last run"
                  className="wh-parchment-card rounded-xl px-4 py-3 text-[#2B180A] hidden lg:block"
                >
                  <h2 className="font-display text-lg font-bold">Last run</h2>
                  <ul className="mt-1 space-y-1 text-sm">
                    {landing.payout.map((p, i) => (
                      <li key={`${p.label}-${i}`} className="flex items-center justify-between gap-2">
                        <span>{p.label}</span>
                        <span
                          className="stamp-hit font-display font-bold text-[#8E1724]"
                          style={{ animationDelay: `${240 + i * 140}ms` }}
                        >
                          +{p.amount}
                        </span>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </aside>

            <section
              aria-label="Buster's chart"
              className="relative flex flex-col text-[#2B180A]"
            >
              <ChartScrollRoller />
              <div className="relative flex-1 mx-2 sm:mx-4 rounded-b-lg overflow-hidden bg-[#F1E2BE] border-2 border-t-0 border-[#2D1A0B] shadow-2xl shadow-black/75">
                <img
                  key={tab}
                  src={CHART_SHEET_BG[tab]}
                  alt=""
                  decoding="sync"
                  referrerPolicy="no-referrer"
                  className={`absolute inset-0 w-full h-full object-cover object-center scale-[1.06] transition-opacity duration-200 pointer-events-none ${
                    sheet && !sheet.isOpen(meta) ? 'opacity-80 sepia-[0.28]' : 'opacity-100'
                  }`}
                />
                {/* Soft center parchment veil keeps dark ink text & cards crisp while margin illustrations shine */}
                <div
                  aria-hidden="true"
                  className="absolute inset-0 pointer-events-none bg-[radial-gradient(ellipse_at_50%_46%,rgba(252,243,218,0.48)_0%,rgba(247,232,196,0.22)_60%,rgba(232,208,158,0.08)_100%)]"
                />
                {/* Cast shadow from the rolled parchment top cylinder */}
                <div
                  aria-hidden="true"
                  className="absolute inset-x-0 top-0 h-4 pointer-events-none bg-[linear-gradient(180deg,rgba(45,26,11,0.34)_0%,rgba(45,26,11,0)_100%)]"
                />
                {/* Crisp hand-inked double cartography frame matching Buster's rolled chart */}
                <div
                  aria-hidden="true"
                  className="absolute inset-1.5 sm:inset-2.5 rounded-sm border border-[#3A220E]/65 pointer-events-none"
                />
                <ChartBrassWeight className="hidden sm:block short:hidden absolute bottom-2.5 left-2.5 z-10" />
                <ChartBrassWeight className="hidden sm:block short:hidden absolute bottom-2.5 right-2.5 z-10" />
                <div className="relative px-4 sm:px-10 pt-4 sm:pt-6 pb-6 sm:pb-12 short:px-6 short:py-3">
                <div role="tablist" aria-label="Chart sheets" className="flex flex-wrap gap-1.5 sm:gap-2">
                  {tabs.map((t) => {
                    const count = newPages.filter((p) => getPageTab(p) === t).length;
                    const complete = isTabComplete(t, meta);
                    const isOpen = t === 'logs' || CHART_SHEETS[t - 1].isOpen(meta) || count > 0;
                    return (
                      <button
                        key={t}
                        type="button"
                        role="tab"
                        aria-selected={t === tab}
                        aria-label={`${t === 'logs' ? 'Flight Logs' : CHART_SHEETS[t - 1].title}${complete ? ', all restored' : ''}${count > 0 ? ', new pages' : ''}`}
                        onClick={() => showTab(t)}
                        className={`relative min-h-[44px] min-w-[44px] px-3 rounded-md border-2 font-display text-sm font-bold inline-flex items-center justify-center gap-1 cursor-pointer ${
                          t === tab
                            ? 'bg-[#6B3A12] border-[#3A1D07] text-[#FFF1CE]'
                            : complete
                              ? 'bg-[#DDE5C4]/90 border-[#4F6B2C]/80 text-[#2B3F14] hover:bg-[#E7EED2]'
                              : 'bg-[#F4E3BC]/80 border-[#8A5E22]/60 hover:bg-[#FBF0D3]'
                        } ${isOpen ? '' : 'opacity-60'} ${t === 'logs' ? 'sm:ml-auto' : ''}`}
                      >
                        {complete && (
                          <Check
                            aria-hidden="true"
                            className={`w-3.5 h-3.5 shrink-0 ${
                              t === tab ? 'text-[#C5E08F]' : 'text-[#35501A]'
                            }`}
                          />
                        )}
                        {t === 'logs' ? (
                          'Flight Logs'
                        ) : t === LEDGER_SHEET ? (
                          CHART_SHEETS[t - 1].title
                        ) : (
                          <span>
                            {ROMAN[t - 1]}
                            {t === tab && <span className="hidden xl:inline">. {CHART_SHEETS[t - 1].title}</span>}
                          </span>
                        )}
                        {count > 0 && t !== tab && <NewMark />}
                      </button>
                    );
                  })}
                </div>

                <div key={tab} className="page-turn mt-3 sm:mt-4 short:mt-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                      <h2 className="font-display text-xl sm:text-3xl short:text-lg font-bold">
                        {sheet?.title ?? 'Flight Logs'}
                      </h2>
                      {isTabComplete(tab, meta) && (
                        <span className="inline-flex items-center gap-1 text-xs sm:text-sm font-bold text-[#35501A]">
                          <Check className="w-3.5 h-3.5" aria-hidden="true" />
                          All restored
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => setChartScrollsOpen(true)}
                      className="min-h-[38px] px-3 rounded-md border-2 border-[#8A5E22]/70 bg-[#FFF8E4]/90 hover:bg-white text-xs sm:text-sm font-display font-bold text-[#3A1D07] inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <ScrollText className="w-4 h-4 text-[#8A5E22]" aria-hidden="true" />
                      Inspect Full Chart
                    </button>
                  </div>
                  {tab === 'logs' && (
                    <p className="text-sm sm:text-base">
                      {pages.some((p) => isVisible(p, meta))
                        ? 'Old flights, flown again in the plane that flew them. Clear one and its page is yours for good.'
                        : 'No logs yet. They turn up as you fly.'}
                    </p>
                  )}
                  {sheet && !sheet.isOpen(meta) && (
                    <p className="text-sm sm:text-base">
                      <em className="font-display">“{sheet.tornLine}”</em>{' '}
                      <span className="font-semibold">Torn. Opens when {sheet.opensWhen}.</span>
                    </p>
                  )}
                  <div className="mt-3 short:mt-1.5 grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,290px)]">
                    <div className="grid grid-cols-2 xl:grid-cols-3 gap-2 sm:gap-3 content-start">
                      {tab === 'logs'
                        ? LEVELS.map((level) => {
                            const logs = pages.filter((p) => getFlightLog(p.id)?.level === level && isVisible(p, meta));
                            return (
                              logs.length > 0 && (
                                <Fragment key={level}>
                                  <h3 className="col-span-full font-display text-base font-bold leading-none">
                                    {LEVEL_NAME[level]}
                                  </h3>
                                  {logs.map(card)}
                                </Fragment>
                              )
                            );
                          })
                        : pages.map(card)}
                    </div>
                    <PageDetail
                      page={selected}
                      meta={meta}
                      onRestore={restore}
                      onToggleStrength={onToggleStrength}
                      onChooseRoute={onChooseRoute}
                      onFlyLog={onFlyLog}
                    />
                  </div>
                </div>
              </div>
              </div>
            </section>
          </div>
        </main>

        <footer className="shrink-0 px-3 sm:px-8 pt-2 pb-3 short:pb-2 wh-safe-bottom flex items-center justify-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={onChangePlane}
            className="wh-btn-steel min-h-[52px] short:min-h-[44px] pl-2 pr-3 sm:pr-4 rounded-xl text-sm font-bold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
          >
            <PilotPortraitMedallion planeId={planeId} sizeClass="w-10 h-10 short:w-8 short:h-8" />
            Change
          </button>
          <button
            type="button"
            role="switch"
            aria-checked={chillMode}
            title="Flies at Altitude 0 with calmer enemy fire, fewer bullets on screen, and slightly easier bosses. Does not unlock higher Altitudes."
            onClick={() => setChillMode((v) => !v)}
            className={`min-h-[52px] short:min-h-[44px] px-3 sm:px-4 rounded-xl text-sm font-bold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0 border-2 transition-colors ${
              chillMode
                ? 'bg-[#17354D] border-[#7CD4FF] text-[#E6F7FF] shadow-[0_3px_0_#0A1C2B,0_6px_14px_rgba(0,0,0,0.45)]'
                : 'wh-btn-steel border-transparent'
            }`}
          >
            <Wind className={`w-4 h-4 shrink-0 ${chillMode ? 'text-[#7CD4FF]' : 'text-[#CDB994]'}`} aria-hidden="true" />
            <span>Chill{chillMode ? ': On' : ''}</span>
          </button>
          <button
            type="button"
            onClick={() => onFly(planeId, effectiveRank, chillMode)}
            className="wh-ignition-btn w-full max-w-[420px] min-h-[56px] short:min-h-[44px] px-5 rounded-xl font-display font-bold text-xl short:text-base leading-tight cursor-pointer"
          >
            Fly {STARTER_PLANES[planeId].pilotName}
            {effectiveRank > 0 && `, Altitude ${effectiveRank}`}
            {chillMode && ' · Chill'}
          </button>
        </footer>
      </div>

      {scene && <PostScene key={scene.id} scene={scene} onDone={() => finishScene(scene)} />}
      {logbookOpen && <Logbook meta={meta} onClose={() => setLogbookOpen(false)} />}
      {chartScrollsOpen && (
        <ChartScrollsModal
          meta={meta}
          activeTab={tab}
          onSelectSheet={(sheetId) => {
            showTab(sheetId);
            setChartScrollsOpen(false);
          }}
          onClose={() => setChartScrollsOpen(false)}
        />
      )}
    </div>
  );
}

function ChartScrollRoller() {
  return (
    <div aria-hidden="true" className="relative z-10 flex items-center select-none pointer-events-none">
      {/* Left turned wooden scroll knob */}
      <div className="w-3 sm:w-4 h-4 sm:h-5 short:h-3.5 shrink-0 rounded-l-full border-2 border-r-0 border-[#261408] bg-[linear-gradient(180deg,#A6763E_0%,#6D461E_55%,#3F250E_100%)] shadow-md" />
      <div className="w-1.5 sm:w-2 h-5 sm:h-7 short:h-4 shrink-0 rounded-sm border-2 border-[#261408] bg-[linear-gradient(180deg,#C99850_0%,#855823_55%,#4B2E0F_100%)]" />
      {/* Rolled cream parchment cylinder */}
      <div className="relative flex-1 h-5 sm:h-7 short:h-4 rounded-sm border-y-2 border-[#261408] bg-[linear-gradient(180deg,#D8BA84_0%,#FAF0D3_28%,#EED7A6_62%,#B4894D_100%)] shadow-[0_5px_10px_rgba(0,0,0,0.5)]">
        <div className="absolute inset-x-3 top-1 h-px bg-[#FFFDF5]/75" />
        <div className="absolute inset-x-2 bottom-1 h-px bg-[#5C3A16]/45" />
      </div>
      {/* Right turned wooden scroll knob */}
      <div className="w-1.5 sm:w-2 h-5 sm:h-7 short:h-4 shrink-0 rounded-sm border-2 border-[#261408] bg-[linear-gradient(180deg,#C99850_0%,#855823_55%,#4B2E0F_100%)]" />
      <div className="w-3 sm:w-4 h-4 sm:h-5 short:h-3.5 shrink-0 rounded-r-full border-2 border-l-0 border-[#261408] bg-[linear-gradient(180deg,#A6763E_0%,#6D461E_55%,#3F250E_100%)] shadow-md" />
    </div>
  );
}

function ChartBrassWeight({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 44 44"
      aria-hidden="true"
      className={`w-8 h-8 pointer-events-none drop-shadow-[0_3px_4px_rgba(28,15,5,0.5)] ${className}`}
    >
      <circle cx="22" cy="22" r="19" fill="#9E722B" stroke="#241308" strokeWidth="2.5" />
      <circle cx="22" cy="22" r="14.5" fill="#C69745" stroke="#3D240E" strokeWidth="1.4" />
      <circle cx="22" cy="22" r="8.5" fill="#DFB562" stroke="#3D240E" strokeWidth="1.4" />
      <path d="M13 13a13 13 0 0 1 14-3" fill="none" stroke="#FFF4D2" strokeWidth="1.8" strokeLinecap="round" opacity="0.65" />
    </svg>
  );
}

function PostmarkIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className={className}>
      <path d="M4 5h24v3a2 2 0 0 0 0 4v2a2 2 0 0 0 0 4v2a2 2 0 0 0 0 4v3H4v-3a2 2 0 0 0 0-4v-2a2 2 0 0 0 0-4v-2a2 2 0 0 0 0-4z" fill="#F4E3BC" stroke="#8A5E22" strokeWidth="1.5" />
      <circle cx="16" cy="16" r="7.5" fill="none" stroke="#A11C2B" strokeWidth="2" />
      <path d="M8 13q4-2.5 8 0t8 0M8 19q4-2.5 8 0t8 0" fill="none" stroke="#A11C2B" strokeWidth="1.6" />
    </svg>
  );
}

function NewMark() {
  return (
    <span className="absolute -top-2 -right-1.5 rounded-full bg-[#B3202F] px-2 text-[11px] font-sans font-bold leading-5 text-white">
      New
    </span>
  );
}

function PageCard({
  page,
  status,
  gold,
  isNew,
  selected,
  onSelect,
}: {
  page: ChartPage;
  status: ChartPageStatus;
  /** Its flight log has the gold stamp. */
  gold: boolean;
  isNew: boolean;
  selected: boolean;
  onSelect: () => void;
}) {
  if (status.state === 'torn') {
    return (
      <div
        aria-label="A torn page"
        className="min-h-[76px] short:min-h-[60px] rounded-md border-2 border-dashed border-[#8A5E22]/45 [clip-path:polygon(0_6%,12%_0,30%_7%,52%_1%,74%_6%,100%_0,97%_52%,100%_96%,70%_100%,44%_94%,20%_100%,0_95%)] bg-[#8A5E22]/10"
      />
    );
  }
  const restored = status.state === 'restored';
  const canFly = Boolean(page.flight) && status.state === 'open';
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onSelect}
      className={`relative min-h-[76px] short:min-h-[60px] p-2 rounded-md border-2 text-left flex flex-col justify-between gap-1 cursor-pointer transition-transform hover:-translate-y-0.5 ${
        restored
          ? 'bg-[#DDE5C4] border-[#4F6B2C]'
          : status.affordable || canFly
            ? 'page-glow bg-[#FFF6DC] border-[#B8811F]'
            : 'bg-[#EAD6A8] border-[#8A5E22]/60'
      } ${selected ? 'ring-4 ring-[#8E1724]' : ''}`}
    >
      <span className="font-display font-bold leading-tight text-[15px] short:text-sm">{page.title}</span>
      {isNew && <NewMark />}
      <span className="flex items-center justify-between gap-1 text-[13px] font-bold">
        {restored ? (
          <span className="inline-flex items-center gap-0.5 text-xs text-[#35501A]">
            <Check className="w-4 h-4" /> Restored
          </span>
        ) : status.state === 'sealed' ? (
          <span className="inline-flex items-center gap-1">
            <Lock className="w-3.5 h-3.5" /> Sealed
          </span>
        ) : canFly ? (
          <span className="inline-flex items-center gap-1 text-[#1D4E7A]">
            <Plane className="w-4 h-4" /> Fly it
          </span>
        ) : (
          <span className="inline-flex items-center gap-1">
            <PostmarkIcon className="w-5 h-5" /> {page.cost}
          </span>
        )}
        {gold && <span className="text-[#8A5A00]">Gold</span>}
        {page.wakes && !restored && <span className="text-[#8E1724]">Wakes a boss</span>}
        {page.pilot && !restored && <span className="text-[#1D4E7A]">Pilot</span>}
      </span>
    </button>
  );
}

function PageDetail({
  page,
  meta,
  onRestore,
  onToggleStrength,
  onChooseRoute,
  onFlyLog,
}: {
  page: ChartPage | null;
  meta: MetaSaveState;
  onRestore: (page: ChartPage) => void;
  onToggleStrength: (id: StrengthUpgradeId) => void;
  onChooseRoute: (boss: BossKindId | null) => void;
  onFlyLog: (id: FlightLogId) => void;
}) {
  if (!page) {
    return (
      <p className="self-start rounded-lg border-2 border-dashed border-[#8A5E22]/50 p-4 text-sm">
        Pick a page to see what is on it.
      </p>
    );
  }
  const status = getPageStatus(page, meta);
  const log = page.flight ? getFlightLog(page.id) : undefined;
  const hasUnlock = Boolean(page.modules || page.relics || page.pilot || page.strength);
  const strengthOn = page.strength && !meta.disabledUpgrades.includes(page.strength.id);
  return (
    <article key={page.id} className="self-start relative rounded-lg bg-[#FFF8E4] border-2 border-[#8A5E22] p-4 short:p-3 space-y-2.5 shadow-lg shadow-black/25">
      <BrassCornerRivets inset="inset-1" />
      <h3 className="font-display text-xl font-bold leading-tight">{page.title}</h3>
      {log && (
        <p className="text-sm leading-snug">
          <strong>{LEVEL_NAME[log.level]} flight log.</strong> {log.twist}
        </p>
      )}
      {hasUnlock && (
        <p className="mb-1! text-[13px] font-semibold text-[#6B4A1F]">
          {status.state === 'restored' ? 'Unlocked:' : 'Unlocks:'}
        </p>
      )}
      <ul className="space-y-2 text-sm leading-snug">
        {page.pilot && (
          <PersonRow
            speakerId={PILOT_SPEAKER[page.pilot]}
            title={`${STARTER_PLANES[page.pilot].pilotName} joins`}
            text={STARTER_PLANES[page.pilot].tagline}
          />
        )}
        {page.modules?.map((id) => (
          <li key={id} className="flex items-start gap-2">
            <span className="wh-chamber-bore w-8 h-8 shrink-0 rounded-md border border-[#B88735] flex items-center justify-center">
              <ModuleIcon id={id} className="w-5 h-5" />
            </span>
            <span>
              <strong>{MODULE_BLUEPRINTS[id].name}.</strong> {MODULE_BLUEPRINTS[id].baseSummary}
            </span>
          </li>
        ))}
        {page.relics?.map((id) => (
          <li key={id} className="flex items-start gap-2">
            <RelicCharm id={id} className="w-8 h-8 shrink-0" />
            <span>
              <strong>{getRelicDef(id).name}.</strong> {getRelicDef(id).summary}
            </span>
          </li>
        ))}
        {page.strength && (
          <li className="text-lg font-bold leading-tight text-[#35501A]">{page.strength.summary}</li>
        )}
        {page.gives && <li>{page.gives}</li>}
      </ul>
      {(page.modules || page.relics) && (
        <p className="text-[13px] leading-snug">
          {(page.modules?.length ?? 0) + (page.relics?.length ?? 0) > 1 ? 'They' : 'It'} can then turn up in any run.
        </p>
      )}
      {page.wakes && (
        <ul className="pt-2 border-t border-[#8A5E22]/40 text-[13px] leading-snug">
          <PersonRow
            speakerId={getBossSpeakerId(page.wakes)}
            title={`Also wakes ${getBossName(page.wakes)}`}
            text={`The boss of Act ${getBossAct(page.wakes)} until you win. After that, one of its bosses.${bringsOwnCats(page.wakes) ? ' Brings their own cats.' : ''}`}
          />
        </ul>
      )}
      {page.note && (
        <figure className="flex items-start gap-2.5 pt-1 border-t border-[#8A5E22]/40">
          <SpeakerPortrait speakerId="buster_hound" sizeClass="w-12 h-12 -rotate-3" />
          <blockquote className="font-display italic text-sm leading-snug text-[#5E3A12]">
            “{page.note}”
            <figcaption className="not-italic text-xs">On the back, in Buster's pencil</figcaption>
          </blockquote>
        </figure>
      )}
      {!page.note && page.odileNote && (
        <figure className="flex items-start gap-2.5 pt-1 border-t border-[#8A5E22]/40">
          <SpeakerPortrait speakerId="odile_fairweather" sizeClass="w-12 h-12" />
          <blockquote className="font-display italic text-sm leading-snug text-[#5E3A12]">
            “{page.odileNote}”
            <figcaption className="not-italic text-xs">In Odile's ink</figcaption>
          </blockquote>
        </figure>
      )}
      {status.reason && <p className="text-sm font-semibold text-[#8E1724]">{status.reason}</p>}
      {log && status.state !== 'sealed' && (
        <FlightLogOffer id={log.id} meta={meta} onFly={() => onFlyLog(log.id)} />
      )}
      {status.state === 'open' && !log && (
        <button
          type="button"
          disabled={!status.affordable}
          onClick={() => onRestore(page)}
          className="wh-btn-brass w-full min-h-[44px] rounded-lg font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-default"
        >
          Restore for <PostmarkIcon className="w-5 h-5" /> {page.cost}
        </button>
      )}
      {status.state === 'restored' && page.strength && (
        <button
          type="button"
          aria-pressed={strengthOn}
          onClick={() => page.strength && onToggleStrength(page.strength.id)}
          className="wh-btn-steel w-full min-h-[44px] rounded-lg text-sm font-bold cursor-pointer"
        >
          {strengthOn ? 'On. Switch off' : 'Off. Switch on'}
        </button>
      )}
      {status.state === 'restored' && page.strength?.id === 'known_route' && strengthOn && (
        <RouteChoice meta={meta} onChoose={onChooseRoute} />
      )}
    </article>
  );
}

function RouteChoice({ meta, onChoose }: { meta: MetaSaveState; onChoose: (boss: BossKindId | null) => void }) {
  const choices = getRouteChoices(meta);
  const chosen = meta.knownRoute && choices.includes(meta.knownRoute) ? meta.knownRoute : null;
  return (
    <div role="radiogroup" aria-label="Boss to meet" className="space-y-1.5">
      {[null, ...choices].map((boss) => (
        <button
          key={boss ?? 'chance'}
          type="button"
          role="radio"
          aria-checked={boss === chosen}
          onClick={() => onChoose(boss)}
          className={`w-full min-h-[44px] px-3 rounded-lg border-2 text-left text-sm font-bold cursor-pointer ${
            boss === chosen
              ? 'bg-[#6B3A12] border-[#3A1D07] text-[#FFF1CE]'
              : 'bg-[#FFF8E4] border-[#8A5E22]/60 hover:bg-white'
          }`}
        >
          {boss ? `Act ${getBossAct(boss)}: ${getBossName(boss)}` : 'Leave it to chance'}
        </button>
      ))}
      {(getNewcomer(meta) || getNyxTalk(meta)) && (
        <p className="text-[13px]">Somebody else is waiting for you first, and holds their act until you have met.</p>
      )}
    </div>
  );
}

function FlightLogOffer({ id, meta, onFly }: { id: FlightLogId; meta: MetaSaveState; onFly: () => void }) {
  const record = getFlightRecord(meta, id);
  const { checkpoint } = record;
  return (
    <div className="space-y-2 text-sm leading-snug">
      {!record.delivered && (
        <p>
          The first clear also pays <strong>{getClearReward(id)} Postmarks</strong>.
        </p>
      )}
      <p>
        <strong className="text-[#8A5A00]">{record.gold ? 'Gold stamp earned.' : `Gold, +${GOLD_POSTMARKS} Postmarks:`}</strong>{' '}
        {!record.gold && FLIGHT_LOGS[id].goldGoal}
      </p>
      <button
        type="button"
        onClick={onFly}
        className="wh-btn-brass w-full min-h-[44px] rounded-lg font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
      >
        <Plane className="w-4 h-4" />
        {checkpoint
          ? `Go on from stage ${checkpoint.fight + 1}`
          : record.delivered
            ? 'Fly it again'
            : 'Open the log'}
      </button>
    </div>
  );
}

function PersonRow({
  speakerId,
  title,
  text,
}: {
  speakerId: RadioSpeakerId;
  title: string;
  text: string;
}) {
  return (
    <li className="flex items-center gap-2.5">
      <SpeakerPortrait speakerId={speakerId} sizeClass="w-14 h-14" />
      <span>
        <strong className="block font-display text-base leading-tight">{title}</strong>
        {text}
      </span>
    </li>
  );
}

function Logbook({ meta, onClose }: { meta: MetaSaveState; onClose: () => void }) {
  const [reading, setReading] = useState<Scene | null>(null);
  const [bookTab, setBookTab] = useState<'story' | 'banter' | 'wires' | 'ledger'>('story');
  const scenes = getLogbook(meta);
  const banterScenes = getSeenBanterScenes(meta);
  const bossWires = getSeenBossWireEntries(loadSeenChatterIds());
  if (reading) return <PostScene scene={reading} onDone={() => setReading(null)} />;
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Logbook"
      className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-black/65"
    >
      <div className="wh-parchment-card relative w-full max-w-[600px] max-h-[88vh] flex flex-col rounded-xl p-6 short:p-4 space-y-3 text-[#2B180A]">
        <BrassCornerRivets inset="inset-1.5" />
        <div className="flex flex-wrap items-center justify-between gap-2 shrink-0">
          <h2 className="font-display text-2xl font-bold">Logbook</h2>
          <div className="inline-flex flex-wrap rounded-lg border-2 border-[#8A5E22]/55 bg-[#EFE1BD] p-0.5">
            <button
              type="button"
              onClick={() => setBookTab('story')}
              aria-pressed={bookTab === 'story'}
              className={`px-2.5 py-1 rounded-md text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                bookTab === 'story'
                  ? 'bg-[#2B180A] text-[#FFF1CE]'
                  : 'text-[#5E3A12] hover:bg-[#FFF8E4]/70'
              }`}
            >
              Story ({scenes.length})
            </button>
            <button
              type="button"
              onClick={() => setBookTab('banter')}
              aria-pressed={bookTab === 'banter'}
              className={`px-2.5 py-1 rounded-md text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                bookTab === 'banter'
                  ? 'bg-[#2B180A] text-[#FFF1CE]'
                  : 'text-[#5E3A12] hover:bg-[#FFF8E4]/70'
              }`}
            >
              Post Banter ({banterScenes.length})
            </button>
            <button
              type="button"
              onClick={() => setBookTab('wires')}
              aria-pressed={bookTab === 'wires'}
              className={`px-2.5 py-1 rounded-md text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                bookTab === 'wires'
                  ? 'bg-[#2B180A] text-[#FFF1CE]'
                  : 'text-[#5E3A12] hover:bg-[#FFF8E4]/70'
              }`}
            >
              Boss Wires ({bossWires.length})
            </button>
            <button
              type="button"
              onClick={() => setBookTab('ledger')}
              aria-pressed={bookTab === 'ledger'}
              className={`px-2.5 py-1 rounded-md text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                bookTab === 'ledger'
                  ? 'bg-[#2B180A] text-[#FFF1CE]'
                  : 'text-[#5E3A12] hover:bg-[#FFF8E4]/70'
              }`}
            >
              Run Ledger ({meta.runHistory.length})
            </button>
          </div>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto hangar-scroll pr-1 space-y-2">
          {bookTab === 'story' ? (
            <>
              {scenes.length === 0 && <p className="text-sm">Nothing written down yet.</p>}
              {scenes.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setReading(s)}
                  className="block w-full min-h-[44px] px-3 rounded-lg border-2 border-[#8A5E22]/60 bg-[#FFF8E4] text-left font-display font-bold cursor-pointer hover:bg-white"
                >
                  {s.title}
                </button>
              ))}
            </>
          ) : bookTab === 'banter' ? (
            <>
              {banterScenes.length === 0 && (
                <p className="text-sm">Talk with the crew at the Post to record their chatter here.</p>
              )}
              {banterScenes.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setReading(s)}
                  className="block w-full min-h-[44px] px-3 rounded-lg border-2 border-[#8A5E22]/60 bg-[#FFF8E4] text-left font-display font-bold cursor-pointer hover:bg-white"
                >
                  {s.title}
                </button>
              ))}
            </>
          ) : bookTab === 'wires' ? (
            <>
              {bossWires.length === 0 && (
                <p className="text-sm">First meetings with bosses over the radio are filed here for every pilot.</p>
              )}
              {bossWires.map((w) => (
                <button
                  key={w.id}
                  type="button"
                  onClick={() => setReading(w.scene)}
                  className="flex w-full min-h-[44px] items-center justify-between gap-3 px-3 rounded-lg border-2 border-[#8A5E22]/60 bg-[#FFF8E4] text-left cursor-pointer hover:bg-white"
                >
                  <span className="font-display font-bold">{w.bossName}</span>
                  <span className="text-xs font-semibold text-[#6B461B] whitespace-nowrap shrink-0">
                    {w.pilotName}
                    <span className="mx-1" aria-hidden="true">·</span>
                    {w.hasDefeat ? 'Meeting & Defeat' : 'First Meeting'}
                  </span>
                </button>
              ))}
            </>
          ) : (
            <RunHistoryList history={meta.runHistory} />
          )}
        </div>

        <button
          type="button"
          autoFocus
          onClick={onClose}
          className="wh-btn-steel w-full min-h-[44px] rounded-lg text-sm font-bold cursor-pointer shrink-0"
        >
          Close
        </button>
      </div>
    </div>
  );
}

/** Full unobstructed view of Buster's five unrolled chart scrolls, mapped directly to Sheets I–V. */
function ChartScrollsModal({
  meta,
  activeTab,
  onSelectSheet,
  onClose,
}: {
  meta: MetaSaveState;
  activeTab: ChartTab;
  onSelectSheet: (sheetId: ChartSheetId) => void;
  onClose: () => void;
}) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const fiveSheets = CHART_SHEETS.slice(0, 5);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Buster's Five-Sheet Sky Chart"
      onClick={onClose}
      className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-6 bg-black/75 select-none"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="wh-parchment-card relative w-full max-w-[920px] max-h-[92vh] flex flex-col rounded-xl p-4 sm:p-6 short:p-3 gap-3 text-[#2B180A]"
      >
        <BrassCornerRivets inset="inset-1.5" />
        <div className="flex items-start justify-between gap-3 shrink-0">
          <div>
            <h2 className="font-display text-xl sm:text-2xl font-bold leading-tight">
              Buster&apos;s Sky Chart — Five Sheets
            </h2>
            <p className="text-xs sm:text-sm text-[#5E3A12]">
              Each rolled sheet corresponds to one of the five numbered chart tabs on Odile&apos;s desk. Pick any sheet to open its pages.
            </p>
          </div>
          <button
            type="button"
            autoFocus
            onClick={onClose}
            className="wh-btn-steel min-h-[40px] px-4 rounded-lg text-sm font-bold cursor-pointer shrink-0"
          >
            Close
          </button>
        </div>

        <div className="flex-1 min-h-0 flex items-center justify-center overflow-hidden rounded-lg border-2 border-[#8A5E22] bg-[#1A1008]">
          <img
            src={chartRollUrl}
            alt="Buster's five hand-inked sky chart sheets rolled out across Odile's desk"
            decoding="sync"
            referrerPolicy="no-referrer"
            className="max-h-[46vh] w-full object-contain"
          />
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 shrink-0">
          {fiveSheets.map((s) => {
            const sheetPages = CHART_PAGES.filter((p) => !p.flight && p.sheet === s.id);
            const restoredCount = sheetPages.filter((p) => getPageStatus(p, meta).state === 'restored').length;
            const open = s.isOpen(meta);
            const complete = isTabComplete(s.id, meta);
            const isCurrent = activeTab === s.id;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => onSelectSheet(s.id)}
                className={`rounded-lg border-2 p-2.5 text-left flex flex-col justify-between gap-1 cursor-pointer transition-transform hover:-translate-y-0.5 ${
                  isCurrent
                    ? 'bg-[#6B3A12] border-[#3A1D07] text-[#FFF1CE]'
                    : complete
                      ? 'bg-[#DDE5C4] border-[#4F6B2C] text-[#2B3F14]'
                      : open
                        ? 'bg-[#FFF8E4] border-[#8A5E22]/75 hover:bg-white'
                        : 'bg-[#EAD6A8]/75 border-dashed border-[#8A5E22]/55 opacity-80'
                }`}
              >
                <div className="font-display text-sm font-bold leading-tight">
                  {ROMAN[s.id - 1]}. {s.title}
                </div>
                <div
                  className={`text-xs font-semibold leading-snug ${
                    isCurrent ? 'text-[#F5DFA6]' : open ? 'text-[#5E3A12]' : 'text-[#7A4A1A]'
                  }`}
                >
                  {complete
                    ? `All ${sheetPages.length} restored`
                    : open
                      ? `${restoredCount} / ${sheetPages.length} restored`
                      : `Torn · ${s.opensWhen}`}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
