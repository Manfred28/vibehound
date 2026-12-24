import { Crown, PlaneTakeoff, Play, Settings, ShieldAlert, Sparkles } from 'lucide-react';
import { useSettings } from '../contexts/SettingsContext';
import { getStarterPlane } from '../game/airframes/starterPlanes';
import type { ChainReadoutSummary } from '../game/chainReadout';
import { getRelicDef } from '../game/relics/relicCatalog';
import type { RunState } from '../game/types';
import {
  BrassCornerRivets,
  CrimsonRibbonBanner,
  PilotPortraitMedallion,
} from './TactileChrome';
import { ToggleSwitch } from './ToggleSwitch';
import { VisualClarityControls } from './VisualClarityControls';

interface EndModalProps {
  mode: 'paused' | 'victory' | 'defeat';
  run: RunState;
  chainReadout: ChainReadoutSummary | null;
  newlyUnlocked?: string[];
  onResume?: () => void;
  onOpenSettings?: () => void;
  onNewSortie: () => void;
  onReturnTitle: () => void;
}

export function EndModal({
  mode,
  run,
  chainReadout,
  newlyUnlocked = [],
  onResume,
  onOpenSettings,
  onNewSortie,
  onReturnTitle,
}: EndModalProps) {
  const {
    saved,
    visualSettings,
    toggleAutoAim,
    toggleAutoFire,
    toggleMusicMute,
    toggleRadioChatter,
    toggleProjectileOutlines,
    changePlayerOpacity,
  } = useSettings();

  const plane = getStarterPlane(run.planeId);

  if (mode === 'paused') {
    return (
      <div
        className="fixed inset-0 z-30 flex items-center justify-center bg-[#0C0704]/84 p-3 sm:p-4 select-none"
        role="dialog"
        aria-modal="true"
        aria-label="Flight Paused"
      >
        <div className="wh-walnut-panel relative w-full max-w-[540px] max-h-[92dvh] overflow-y-auto hangar-scroll rounded-2xl p-4 sm:p-6 space-y-4 sm:space-y-5">
          <BrassCornerRivets inset="inset-2" />

          <div className="flex items-center gap-3.5">
            <PilotPortraitMedallion planeId={run.planeId} sizeClass="w-14 h-14" />
            <div>
              <h2 className="font-display text-2xl font-bold text-[#FFF6E0]">
                Sortie Paused
              </h2>
              <p className="text-xs font-mono-tabular text-[#D9BC8A]">
                Act {run.act} · {plane.name}
                {run.ascension > 0 ? ` · Ascension ${run.ascension}` : ''}
              </p>
            </div>
          </div>

          <div className="space-y-3 py-4 border-y border-[#9B6E2A]/35">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="text-xs font-semibold text-[#FFF4DC]">
                  Predictive Auto-Aim (Q)
                </div>
                <div className="text-xs text-[#C7B08A]">
                  Leads nearby targets while you focus on weaving
                </div>
              </div>
              <ToggleSwitch
                checked={saved.autoAimEnabled}
                onToggle={toggleAutoAim}
                ariaLabel="Toggle Auto-Aim"
                tone="amber"
              />
            </div>

            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="text-xs font-semibold text-[#FFF4DC]">
                  Auto-Fire Ordnance
                </div>
                <div className="text-xs text-[#C7B08A]">
                  Continuously cycle barrel volleys during dogfights
                </div>
              </div>
              <ToggleSwitch
                checked={saved.autoFireEnabled}
                onToggle={toggleAutoFire}
                ariaLabel="Toggle Auto-Fire"
              />
            </div>

            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="text-xs font-semibold text-[#FFF4DC]">
                  Biome Music
                </div>
                <div className="text-xs text-[#C7B08A]">
                  Adaptive 1930s aviation &amp; boss score
                </div>
              </div>
              <ToggleSwitch
                checked={!saved.musicMuted}
                onToggle={toggleMusicMute}
                ariaLabel="Toggle Biome Music"
              />
            </div>

            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="text-xs font-semibold text-[#FFF4DC]">
                  Cockpit Radio Chatter
                </div>
                <div className="text-xs text-[#C7B08A]">
                  Boss &amp; sortie banter (X to dismiss)
                </div>
              </div>
              <ToggleSwitch
                checked={saved.radioChatterEnabled}
                onToggle={toggleRadioChatter}
                ariaLabel="Toggle Radio Chatter"
              />
            </div>

            <div className="pt-2.5 border-t border-[#9B6E2A]/30">
              <VisualClarityControls
                settings={visualSettings}
                onToggleOutlines={toggleProjectileOutlines}
                onChangeOpacity={changePlayerOpacity}
                compact
                idPrefix="pause"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {onResume && (
              <button
                type="button"
                onClick={onResume}
                className="wh-btn-brass min-h-[44px] px-6 py-2 rounded-xl font-display font-bold text-sm inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Play className="w-4 h-4 text-[#231405]" />
                <span>Resume Flight</span>
              </button>
            )}
            {onOpenSettings && (
              <button
                type="button"
                onClick={onOpenSettings}
                className="wh-btn-steel min-h-[44px] px-4 py-2 rounded-xl text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Settings className="w-4 h-4 text-[#F5C563]" />
                <span>Settings</span>
              </button>
            )}
            <button
              type="button"
              onClick={onReturnTitle}
              className="wh-btn-steel min-h-[44px] px-4 py-2 rounded-xl text-sm font-semibold cursor-pointer"
            >
              Return to Title
            </button>
          </div>
        </div>
      </div>
    );
  }

  const isVictory = mode === 'victory';

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center bg-[#0C0704]/90 p-3 sm:p-4 select-none"
      role="dialog"
      aria-modal="true"
      aria-label={isVictory ? 'Run Victory Summary' : 'Run Defeat Summary'}
    >
      <div className="wh-walnut-panel relative w-full max-w-[600px] max-h-[92dvh] overflow-y-auto hangar-scroll rounded-2xl p-4 sm:p-6 space-y-4 sm:space-y-5">
        <BrassCornerRivets inset="inset-2" />

        <CrimsonRibbonBanner
          kicker={isVictory ? 'Solar Crown Conquered' : `Downed in Act ${run.act}`}
          title={isVictory ? 'Victory in the Skies!' : 'Sortie Ended'}
        />

        <div className="flex items-center gap-4">
          <PilotPortraitMedallion
            planeId={run.planeId}
            sizeClass="w-16 h-16 shrink-0"
          />
          <div className="min-w-0">
            <div className="inline-flex items-center gap-1.5 text-xs font-mono-tabular uppercase tracking-wider font-bold text-[#F7CA68]">
              {isVictory ? (
                <Crown className="w-4 h-4" />
              ) : (
                <ShieldAlert className="w-4 h-4 text-rose-300" />
              )}
              <span>Flight Logbook Debrief</span>
            </div>
            <p className="text-sm font-display font-bold text-[#FFF6E0] mt-0.5">
              {plane.name}
              {run.ascension > 0 ? ` · Ascension ${run.ascension}` : ''} ·{' '}
              {run.barrel.slotCount}-Chamber Barrel
            </p>
          </div>
        </div>

        {/* Horizontal Meta Unlocks Stamp */}
        {newlyUnlocked.length > 0 && (
          <div className="wh-parchment-card rounded-xl p-3.5 space-y-1">
            <div className="inline-flex items-center gap-1.5 text-xs font-mono-tabular uppercase tracking-wider text-[#8C530A] font-extrabold">
              <Sparkles className="w-4 h-4" />
              <span>New Unlocks Earned</span>
            </div>
            {newlyUnlocked.map((u, i) => (
              <div key={i} className="text-sm font-bold text-[#221408]">
                · {u}
              </div>
            ))}
          </div>
        )}

        {/* Parchment Stats Ledger */}
        <div className="wh-parchment-card rounded-xl p-4 grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono-tabular">
          <div>
            <div className="text-[10.5px] font-bold uppercase text-[#6E4514]">
              Nodes Cleared
            </div>
            <div className="text-lg font-extrabold text-[#221408]">
              {run.nodesCleared}
            </div>
          </div>
          <div>
            <div className="text-[10.5px] font-bold uppercase text-[#6E4514]">
              Bosses Slain
            </div>
            <div className="text-lg font-extrabold text-[#8E1724]">
              {run.bossesSlain}
            </div>
          </div>
          <div>
            <div className="text-[10.5px] font-bold uppercase text-[#6E4514]">
              Hostiles
            </div>
            <div className="text-lg font-extrabold text-[#221408]">
              {run.totalKills}
            </div>
          </div>
          <div>
            <div className="text-[10.5px] font-bold uppercase text-[#6E4514]">
              Run Score
            </div>
            <div className="text-lg font-extrabold text-[#14583D]">
              {run.score.toLocaleString()}
            </div>
          </div>
        </div>

        {/* Final Barrel & Relics Summary */}
        {chainReadout && (
          <div className="space-y-1 text-xs">
            <div className="text-[11px] font-mono-tabular uppercase tracking-wider font-bold text-[#F5CB72]">
              Final Ordnance Barrel
            </div>
            <div className="text-[#FFF6E0] font-medium leading-relaxed">
              {chainReadout.headline}
            </div>
          </div>
        )}

        {run.relicIds.length > 0 && (
          <div className="space-y-1 text-xs">
            <div className="text-[11px] font-mono-tabular uppercase tracking-wider font-bold text-[#F5CB72]">
              Relics Carried ({run.relicIds.length})
            </div>
            <div className="text-[#E5D3B3] leading-relaxed">
              {run.relicIds.map((id) => getRelicDef(id).name).join(' · ')}
            </div>
          </div>
        )}

        {/* Actions */}
        <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5 sm:gap-3 pt-1">
          <button
            type="button"
            onClick={onNewSortie}
            className="wh-ignition-btn justify-center min-h-[48px] px-6 py-2.5 rounded-xl font-display font-bold text-sm inline-flex items-center gap-2 cursor-pointer"
          >
            <PlaneTakeoff className="w-4 h-4" />
            <span>Fly Another Sortie</span>
          </button>
          <button
            type="button"
            onClick={onReturnTitle}
            className="wh-btn-steel justify-center min-h-[48px] px-5 py-2.5 rounded-xl text-sm font-semibold cursor-pointer"
          >
            Title Screen
          </button>
        </div>
      </div>
    </div>
  );
}
