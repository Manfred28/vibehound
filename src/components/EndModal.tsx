import { Crown, PlaneTakeoff, Play, ShieldAlert, Sparkles } from 'lucide-react';
import { useSettings } from '../contexts/SettingsContext';
import { getStarterPlane } from '../game/airframes/starterPlanes';
import type { ChainReadoutSummary } from '../game/chainReadout';
import { getRelicDef } from '../game/relics/relicCatalog';
import type { RunState } from '../game/types';
import { SpeakerPortrait } from './RadioChatterOverlay';
import { ToggleSwitch } from './ToggleSwitch';
import { VisualClarityControls } from './VisualClarityControls';

interface EndModalProps {
  mode: 'paused' | 'victory' | 'defeat';
  run: RunState;
  chainReadout: ChainReadoutSummary | null;
  newlyUnlocked?: string[];
  onResume?: () => void;
  onNewSortie: () => void;
  onReturnTitle: () => void;
}

export function EndModal({
  mode,
  run,
  chainReadout,
  newlyUnlocked = [],
  onResume,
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
        className="fixed inset-0 z-30 flex items-center justify-center bg-[#060912]/84 p-4 select-none"
        role="dialog"
        aria-modal="true"
        aria-label="Flight Paused"
      >
        <div className="w-full max-w-[520px] max-h-[90vh] overflow-y-auto rounded-2xl bg-[#111726] border-2 border-[#D4A048]/55 p-6 shadow-2xl space-y-5 text-[#FAF2E2]">
          <div className="flex items-center gap-3.5">
            <SpeakerPortrait speakerId="barnaby" mood="neutral" sizeClass="w-12 h-12" />
            <div>
              <h2 className="font-display text-2xl font-bold text-[#FAF2E2]">
                Sortie Paused
              </h2>
              <p className="text-xs text-[#9AA5B8]">
                Act {run.act} · {plane.name}
                {run.ascension > 0 ? ` · Ascension ${run.ascension}` : ''}
              </p>
            </div>
          </div>

          <div className="space-y-3 py-4 border-y border-[#243045]">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="text-xs font-semibold text-[#F4EFE6]">
                  Predictive Auto-Aim (Q)
                </div>
                <div className="text-xs text-[#9AA5B8]">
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
                <div className="text-xs font-semibold text-[#F4EFE6]">
                  Auto-Fire Ordnance
                </div>
                <div className="text-xs text-[#9AA5B8]">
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
                <div className="text-xs font-semibold text-[#F4EFE6]">
                  Biome Music
                </div>
                <div className="text-xs text-[#9AA5B8]">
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
                <div className="text-xs font-semibold text-[#F4EFE6]">
                  Cockpit Radio Chatter
                </div>
                <div className="text-xs text-[#9AA5B8]">
                  Boss &amp; sortie banter (X to dismiss)
                </div>
              </div>
              <ToggleSwitch
                checked={saved.radioChatterEnabled}
                onToggle={toggleRadioChatter}
                ariaLabel="Toggle Radio Chatter"
              />
            </div>

            <div className="pt-2 border-t border-[#1D273A]">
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
                className="wh-btn-brass min-h-[44px] px-6 py-2 rounded-lg font-display font-bold text-sm inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Play className="w-4 h-4 text-[#231405]" />
                <span>Resume Flight</span>
              </button>
            )}
            <button
              type="button"
              onClick={onReturnTitle}
              className="wh-btn-steel min-h-[44px] px-4 py-2 rounded-lg text-sm font-semibold cursor-pointer"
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
      className="fixed inset-0 z-30 flex items-center justify-center bg-[#060912]/90 p-4 select-none"
      role="dialog"
      aria-modal="true"
      aria-label={isVictory ? 'Run Victory Summary' : 'Run Defeat Summary'}
    >
      <div
        className={`w-full max-w-[580px] max-h-[92vh] overflow-y-auto rounded-2xl bg-[#111726] border-2 p-6 shadow-2xl space-y-5 text-[#FAF2E2] ${
          isVictory ? 'border-[#F5C563]/75' : 'border-rose-500/60'
        }`}
      >
        <div className="flex items-start gap-4">
          <SpeakerPortrait
            speakerId="barnaby"
            mood={isVictory ? 'proud' : 'alert'}
            sizeClass="w-14 h-14 shrink-0"
          />
          <div className="min-w-0">
            <div
              className={`inline-flex items-center gap-1.5 text-xs font-mono-tabular uppercase tracking-wider font-bold ${
                isVictory ? 'text-[#F5C563]' : 'text-rose-300'
              }`}
            >
              {isVictory ? (
                <Crown className="w-4 h-4" />
              ) : (
                <ShieldAlert className="w-4 h-4" />
              )}
              <span>
                {isVictory ? 'Solar Crown Conquered' : `Downed in Act ${run.act}`}
              </span>
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#FAF2E2] mt-0.5">
              {isVictory ? 'Victory in the Skies!' : 'Sortie Ended'}
            </h2>
            <p className="text-xs text-[#9AA5B8] mt-1">
              {plane.name}
              {run.ascension > 0 ? ` · Ascension ${run.ascension}` : ''} ·{' '}
              {run.barrel.slotCount}-Slot Barrel
            </p>
          </div>
        </div>

        {/* Horizontal Meta Unlocks Banner */}
        {newlyUnlocked.length > 0 && (
          <div className="rounded-xl bg-[#1E1A0E] border border-[#F5C563]/70 p-3.5 space-y-1">
            <div className="inline-flex items-center gap-1.5 text-xs font-mono-tabular uppercase tracking-wider text-[#FDE047] font-bold">
              <Sparkles className="w-4 h-4" />
              <span>New Unlocks Earned</span>
            </div>
            {newlyUnlocked.map((u, i) => (
              <div key={i} className="text-sm font-semibold text-[#FAF2E2]">
                · {u}
              </div>
            ))}
          </div>
        )}

        {/* Run Stats Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 py-3.5 border-y border-[#243045] font-mono-tabular">
          <div>
            <div className="text-[11px] text-[#9AA5B8]">Nodes Cleared</div>
            <div className="text-lg font-bold text-[#FAF2E2]">{run.nodesCleared}</div>
          </div>
          <div>
            <div className="text-[11px] text-[#9AA5B8]">Bosses Slain</div>
            <div className="text-lg font-bold text-[#F5C563]">{run.bossesSlain}</div>
          </div>
          <div>
            <div className="text-[11px] text-[#9AA5B8]">Hostiles</div>
            <div className="text-lg font-bold text-[#FAF2E2]">{run.totalKills}</div>
          </div>
          <div>
            <div className="text-[11px] text-[#9AA5B8]">Run Score</div>
            <div className="text-lg font-bold text-emerald-300">
              {run.score.toLocaleString()}
            </div>
          </div>
        </div>

        {/* Final Barrel & Relics Summary */}
        {chainReadout && (
          <div className="space-y-1.5 text-xs">
            <div className="text-[11px] font-mono-tabular uppercase tracking-wider text-[#9AA5B8]">
              Final Ordnance Barrel
            </div>
            <div className="text-[#FAF2E2] font-medium leading-relaxed">
              {chainReadout.headline}
            </div>
          </div>
        )}

        {run.relicIds.length > 0 && (
          <div className="space-y-1 text-xs">
            <div className="text-[11px] font-mono-tabular uppercase tracking-wider text-[#9AA5B8]">
              Relics Carried ({run.relicIds.length})
            </div>
            <div className="text-[#CBD5E1] leading-relaxed">
              {run.relicIds.map((id) => getRelicDef(id).name).join(' · ')}
            </div>
          </div>
        )}

        {/* Actions */}
        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            type="button"
            onClick={onNewSortie}
            className="wh-btn-brass min-h-[46px] px-6 py-2.5 rounded-lg font-display font-bold text-sm inline-flex items-center gap-2 cursor-pointer"
          >
            <PlaneTakeoff className="w-4 h-4 text-[#231405]" />
            <span>Fly Another Sortie</span>
          </button>
          <button
            type="button"
            onClick={onReturnTitle}
            className="wh-btn-steel min-h-[46px] px-5 py-2.5 rounded-lg text-sm font-semibold cursor-pointer"
          >
            Title Screen
          </button>
        </div>
      </div>
    </div>
  );
}
