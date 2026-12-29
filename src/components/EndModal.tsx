import { Compass, Plane, ScrollText, Sparkles } from 'lucide-react';
import duskSkyUrl from '../assets/images/bg_act1_twilight_1797346950941.jpg';
import sunlitSkyUrl from '../assets/images/arena_eternal_light_cathedral_v2_1797244663388.jpg';
import { getStarterPlane } from '../game/airframes/starterPlanes';
import type { ChainReadoutSummary } from '../game/chainReadout';
import type { RunUnlockAward } from '../game/meta/metaProgression';
import { PILOT_SPEAKER } from '../game/pilotRadio';
import { getRelicDef } from '../game/relics/relicCatalog';
import type { PostLanding, RunState } from '../game/types';
import { GameMenu } from './GameMenu';
import { ModuleIcon, RelicCharm } from './ModuleIcon';
import { PlaneFigure } from './PlaneFigure';
import { LastWireStrip, SpeakerPortrait, type LastBossWire } from './RadioChatterOverlay';
import { BrassCornerRivets } from './TactileChrome';
import { RuleText } from './Term';

interface EndModalProps {
  mode: 'victory' | 'defeat';
  run: RunState;
  chainReadout: ChainReadoutSummary | null;
  newlyUnlocked?: string[];
  unlockAwards?: RunUnlockAward[];
  landing?: PostLanding | null;
  lastBossWire?: LastBossWire | null;
  onNewSortie: () => void;
  onReturnTitle: () => void;
}

interface PauseMenuProps {
  subtitle: string;
  onResume: () => void;
  onOpenSettings: () => void;
  onRestart?: () => void;
  quit: { label: string; detail: string; onSelect: () => void };
}

export function PauseMenu({ subtitle, onResume, onOpenSettings, onRestart, quit }: PauseMenuProps) {
  return (
    <div
      className="fixed inset-0 z-30 flex items-center bg-[linear-gradient(95deg,rgba(12,7,3,0.93)_0%,rgba(12,7,3,0.78)_38%,rgba(12,7,3,0.35)_100%)] px-6 sm:px-16 select-none"
      role="dialog"
      aria-modal="true"
      aria-label="Flight paused"
    >
      <div className="space-y-5 short:space-y-2">
        <div>
          <h2 className="font-display text-4xl sm:text-6xl short:text-3xl font-bold text-[#FFE3A0]">
            Paused
          </h2>
          <p className="text-sm text-[#E6D6B4]">
            {subtitle}
          </p>
        </div>
        <GameMenu
          label="Pause menu"
          items={[
            { label: 'Resume', onSelect: onResume },
            ...(onRestart
              ? [{ label: 'Fly this stage again', detail: 'Counts as a loss', onSelect: onRestart }]
              : []),
            { label: 'Settings', onSelect: onOpenSettings },
            quit,
          ]}
        />
      </div>
    </div>
  );
}

function LedgerLine({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline gap-2 text-sm sm:text-base">
      <dt>{label}</dt>
      <span aria-hidden="true" className="flex-1 border-b-2 border-dotted border-[#8A5E22]/50" />
      <dd className="font-display text-lg sm:text-xl font-bold">{value}</dd>
    </div>
  );
}

function UnlockAwardRow({ award, index }: { award: RunUnlockAward; index: number }) {
  const delay = `${180 + index * 90}ms`;
  if (award.kind === 'boss_relic') {
    return (
      <li
        className="card-deal flex items-start gap-3 rounded-lg bg-[#FFF8E4] border border-[#B8811F]/80 px-3 py-2.5 shadow-sm"
        style={{ animationDelay: delay }}
      >
        <RelicCharm id={award.relicId} className="w-11 h-11 shrink-0" />
        <div className="min-w-0 flex-1">
          <div className="text-[11px] font-bold uppercase tracking-wider text-[#8E1724]">
            New Boss Relic · {award.bossName}
          </div>
          <div className="font-display text-base font-bold leading-tight text-[#2B180A]">
            {award.name}
          </div>
          <p className="mt-0.5 text-xs sm:text-[13px] leading-snug text-[#4E3010]">
            <RuleText text={award.summary} />{' '}
            <span className="font-semibold text-[#6B3A12]">Now drops in caches and Bazaars.</span>
          </p>
        </div>
      </li>
    );
  }
  if (award.kind === 'altitude') {
    return (
      <li
        className="card-deal flex items-start gap-3 rounded-lg bg-[#FFF8E4] border border-[#B8811F]/80 px-3 py-2.5 shadow-sm"
        style={{ animationDelay: delay }}
      >
        <span className="w-11 h-11 shrink-0 rounded-lg bg-[#2B180A] border-2 border-[#D4A048] text-[#FFE08A] flex items-center justify-center">
          <Compass className="w-6 h-6" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="text-[11px] font-bold uppercase tracking-wider text-[#1D4E7A]">
            New Altitude Unlocked
          </div>
          <div className="font-display text-base font-bold leading-tight text-[#2B180A]">
            Altitude {award.level} · {award.title}
          </div>
          <p className="mt-0.5 text-xs sm:text-[13px] leading-snug text-[#4E3010]">
            {award.summary}
          </p>
        </div>
      </li>
    );
  }
  if (award.kind === 'chart_sheet') {
    return (
      <li
        className="card-deal flex items-start gap-3 rounded-lg bg-[#FFF8E4] border border-[#B8811F]/80 px-3 py-2.5 shadow-sm"
        style={{ animationDelay: delay }}
      >
        <span className="w-11 h-11 shrink-0 rounded-lg bg-[#6B3A12] border-2 border-[#D4A048] text-[#FFF1CE] flex items-center justify-center">
          <ScrollText className="w-6 h-6" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="text-[11px] font-bold uppercase tracking-wider text-[#6B3A12]">
            Chart Sheet Unrolled
          </div>
          <div className="font-display text-base font-bold leading-tight text-[#2B180A]">
            {award.title}
          </div>
          <p className="mt-0.5 text-xs sm:text-[13px] leading-snug text-[#4E3010]">
            {award.detail}
          </p>
        </div>
      </li>
    );
  }
  return (
    <li
      className="card-deal flex items-start gap-3 rounded-lg bg-[#FFF8E4] border border-[#B8811F]/80 px-3 py-2.5 shadow-sm"
      style={{ animationDelay: delay }}
    >
      {award.pilotId ? (
        <SpeakerPortrait speakerId={PILOT_SPEAKER[award.pilotId]} sizeClass="w-11 h-11" />
      ) : award.moduleIds && award.moduleIds.length > 0 ? (
        <span className="wh-chamber-bore w-11 h-11 shrink-0 rounded-lg border-2 border-[#B88735] flex items-center justify-center">
          <ModuleIcon id={award.moduleIds[0]} className="w-7 h-7" />
        </span>
      ) : award.relicIds && award.relicIds.length > 0 ? (
        <RelicCharm id={award.relicIds[0]} className="w-11 h-11 shrink-0" />
      ) : (
        <span className="w-11 h-11 shrink-0 rounded-lg bg-[#1D4E7A] border-2 border-[#B88735] text-[#FFF1CE] flex items-center justify-center">
          {award.isFlightLog ? (
            <Plane className="w-5 h-5" aria-hidden="true" />
          ) : (
            <Sparkles className="w-5 h-5" aria-hidden="true" />
          )}
        </span>
      )}
      <div className="min-w-0 flex-1">
        <div className="text-[11px] font-bold uppercase tracking-wider text-[#19543D]">
          {award.isFlightLog ? 'New Flight Log Ready' : 'New Chart Page Ready'}
        </div>
        <div className="font-display text-base font-bold leading-tight text-[#2B180A]">
          {award.title}
        </div>
        <p className="mt-0.5 text-xs sm:text-[13px] leading-snug text-[#4E3010]">
          {award.detail}
        </p>
      </div>
    </li>
  );
}

export function EndModal({
  mode,
  run,
  chainReadout,
  newlyUnlocked = [],
  unlockAwards = [],
  landing,
  lastBossWire = null,
  onNewSortie,
  onReturnTitle,
}: EndModalProps) {
  const isVictory = mode === 'victory';
  const plane = getStarterPlane(run.planeId);
  const fitted = run.barrel.slots.filter((m) => m !== null);
  const visibleAwards = unlockAwards.slice(0, 5);
  const extraAwardCount = Math.max(0, unlockAwards.length - visibleAwards.length);

  return (
    <div
      className="fixed inset-0 z-30 overflow-hidden bg-[#0C0704] select-none"
      role="dialog"
      aria-modal="true"
      aria-label={isVictory ? 'Victory' : 'Shot down'}
    >
      <img
        src={isVictory ? sunlitSkyUrl : duskSkyUrl}
        alt=""
        decoding="sync"
        referrerPolicy="no-referrer"
        className={`absolute inset-0 w-full h-full object-cover ${
          isVictory ? '' : 'saturate-[0.55] brightness-[0.6]'
        }`}
      />

      {/* The plane's last moment plays out on the left while the logbook slides in */}
      <div aria-hidden="true" className="absolute left-0 top-0 w-[48%] h-full hidden sm:block">
        <div className={`absolute inset-0 ${isVictory ? 'debrief-climb' : 'debrief-fall'}`}>
          {!isVictory &&
            [0, 1, 2, 3, 4, 5].map((i) => (
              <span
                key={i}
                className="debrief-smoke absolute left-1/2 top-[52%] w-24 h-24 -ml-12 rounded-full bg-[radial-gradient(circle,rgba(150,138,132,0.8),transparent_70%)]"
                style={{ animationDelay: `${i * 0.4}s` }}
              />
            ))}
          <PlaneFigure
            planeId={run.planeId}
            fit="height"
            className="!absolute left-1/2 top-1/2 h-[min(46vh,420px)] -translate-x-1/2 -translate-y-1/2 drop-shadow-[0_18px_16px_rgba(0,0,0,0.6)]"
          />
        </div>
      </div>

      <div className="relative h-full overflow-y-auto hangar-scroll flex sm:justify-end p-3 sm:p-10 short:p-3">
        <div className="logbook-in wh-parchment-card relative m-auto sm:mr-0 w-full max-w-[580px] rounded-xl p-5 sm:p-8 short:p-4 space-y-4 sm:space-y-5 short:space-y-2.5 text-[#2B180A]">
          <BrassCornerRivets inset="inset-2" />
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="font-display text-2xl sm:text-4xl short:text-2xl font-bold leading-tight">
                {isVictory ? 'The skies are yours' : `Lost over Act ${run.act}`}
              </h2>
              <p className="text-sm sm:text-base">
                {plane.pilotName} in {plane.name}
                {run.ascension > 0 && `, Altitude ${run.ascension}`}
                {run.chillMode && ' · Chill Mode'}
              </p>
              {isVictory && run.chillMode && (
                <p className="mt-0.5 text-xs font-semibold text-[#5E3A12]">
                  Flown in Chill Mode — higher Altitudes unlock in standard flights.
                </p>
              )}
            </div>
            <span
              className={`stamp-hit shrink-0 px-3 py-1 border-4 rounded font-display text-xl sm:text-2xl font-bold ${
                isVictory ? 'border-[#14583D] text-[#14583D]' : 'border-[#A11C2B] text-[#A11C2B]'
              }`}
            >
              {isVictory ? 'Victory' : 'Downed'}
            </span>
          </div>

          {isVictory && lastBossWire && <LastWireStrip wire={lastBossWire} tone="parchment" />}

          <dl className="space-y-1 sm:space-y-1.5 short:grid short:grid-cols-2 short:gap-x-6 short:space-y-0">
            <LedgerLine label="Stops cleared" value={String(run.nodesCleared)} />
            <LedgerLine label="Cats downed" value={String(run.totalKills)} />
            <LedgerLine label="Bosses beaten" value={String(run.bossesSlain)} />
            <LedgerLine label="Score" value={run.score.toLocaleString()} />
            {landing && <LedgerLine label="Postmarks earned" value={`+${landing.total}`} />}
          </dl>

          <div className="space-y-1.5">
            <div className="flex flex-wrap gap-2">
              {fitted.map((m) => (
                <span
                  key={m.uid}
                  title={m.name}
                  className="wh-chamber-bore w-11 h-11 rounded-lg border-2 border-[#B88735] flex items-center justify-center"
                >
                  <ModuleIcon id={m.archetypeId} className="w-7 h-7" />
                </span>
              ))}
            </div>
            {chainReadout && <p className="text-[13px] leading-snug">{chainReadout.headline}</p>}
          </div>

          {run.relicIds.length > 0 && (
            <ul className="flex flex-wrap gap-2" aria-label="Relics carried">
              {run.relicIds.map((id) => (
                <li key={id} title={getRelicDef(id).name}>
                  <RelicCharm id={id} className="w-10 h-10" />
                  <span className="sr-only">{getRelicDef(id).name}</span>
                </li>
              ))}
            </ul>
          )}

          {(visibleAwards.length > 0 || newlyUnlocked.length > 0) && (
            <section
              aria-label="New Unlocks"
              className="rounded-xl bg-[linear-gradient(180deg,#FCE8A6_0%,#F2CE74_100%)] border-2 border-[#A66F17] p-3.5 space-y-2.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.65)]"
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-lg sm:text-xl font-bold text-[#3A1D07] inline-flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-[#A11C2B]" aria-hidden="true" />
                  New Unlocks Earned
                </h3>
                <span className="stamp-hit font-display text-xs font-bold uppercase tracking-wider text-[#8E1724]">
                  Filed at the Post
                </span>
              </div>
              {visibleAwards.length > 0 ? (
                <>
                  <ul className="space-y-2">
                    {visibleAwards.map((award, i) => (
                      <UnlockAwardRow
                        key={`${award.kind}_${i}`}
                        award={award}
                        index={i}
                      />
                    ))}
                  </ul>
                  {extraAwardCount > 0 && (
                    <p className="text-xs font-bold text-[#5E3A12]">
                      +{extraAwardCount} more {extraAwardCount === 1 ? 'page' : 'pages'} waiting on Buster&apos;s chart at the Post.
                    </p>
                  )}
                </>
              ) : (
                <ul className="space-y-1">
                  {newlyUnlocked.map((u) => (
                    <li key={u} className="text-sm font-semibold text-[#2B180A]">
                      {u}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}

          <div className="flex flex-col sm:flex-row gap-3 pt-1">
            <button
              type="button"
              onClick={onNewSortie}
              className="wh-ignition-btn flex-1 min-h-[52px] short:min-h-[44px] px-6 rounded-xl font-display font-bold text-lg cursor-pointer"
            >
              To the Post
            </button>
            <button
              type="button"
              onClick={onReturnTitle}
              className="wh-btn-steel min-h-[52px] short:min-h-[44px] px-6 rounded-xl text-sm font-bold cursor-pointer"
            >
              Title
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
