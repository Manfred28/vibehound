import { Music, Radio, RotateCcw, Settings, Volume2, VolumeX, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useSettings } from '../contexts/SettingsContext';
import { VERSION_COMPACT } from '../game/version';
import { ToggleSwitch } from './ToggleSwitch';
import { VisualClarityControls } from './VisualClarityControls';

interface SettingsModalProps {
  onClose: () => void;
  onResetMeta: () => void;
}

export function SettingsModal({ onClose, onResetMeta }: SettingsModalProps) {
  const {
    saved,
    visualSettings,
    toggleMute,
    toggleMusicMute,
    toggleAutoAim,
    toggleAutoFire,
    toggleRadioChatter,
    toggleProjectileOutlines,
    changePlayerOpacity,
    toggleScreenShake,
    toggleReducedFlash,
  } = useSettings();
  const [confirmReset, setConfirmReset] = useState(false);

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

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#050811]/86 p-4 select-none"
      role="dialog"
      aria-modal="true"
      aria-label="Winghound Settings"
    >
      <div className="w-full max-w-[640px] max-h-[90vh] flex flex-col rounded-2xl bg-[#111725] border-2 border-[#D4A048]/50 overflow-hidden shadow-2xl text-[#FAF2E2]">
        <header className="px-5 py-4 border-b border-[#253147] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Settings className="w-5 h-5 text-[#F5C563]" />
            <div>
              <h2 className="font-display text-lg font-bold text-[#FAF2E2] leading-tight">
                Flight Settings
              </h2>
              <div className="text-xs text-[#9AA5B8] font-mono-tabular">
                Audio · Controls · Visual Clarity · {VERSION_COMPACT}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="wh-btn-steel w-9 h-9 rounded-lg inline-flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </header>

        <div className="flex-1 overflow-y-auto px-5 py-5 space-y-5">
          {/* Audio */}
          <section className="space-y-3">
            <h3 className="font-display text-sm font-bold text-[#F5C563] uppercase tracking-wider">
              Audio &amp; Radio
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="rounded-lg bg-[#0D1320] border border-[#243045] p-3 flex items-center justify-between gap-2">
                <div className="text-xs font-semibold inline-flex items-center gap-1.5">
                  {saved.muted ? (
                    <VolumeX className="w-3.5 h-3.5 text-rose-300" />
                  ) : (
                    <Volume2 className="w-3.5 h-3.5 text-[#F5C563]" />
                  )}
                  <span>SFX</span>
                </div>
                <ToggleSwitch
                  checked={!saved.muted}
                  onToggle={toggleMute}
                  ariaLabel="Toggle sound effects"
                />
              </div>

              <div className="rounded-lg bg-[#0D1320] border border-[#243045] p-3 flex items-center justify-between gap-2">
                <div className="text-xs font-semibold inline-flex items-center gap-1.5">
                  <Music className="w-3.5 h-3.5 text-[#F5C563]" />
                  <span>Music</span>
                </div>
                <ToggleSwitch
                  checked={!saved.musicMuted}
                  onToggle={toggleMusicMute}
                  ariaLabel="Toggle biome music"
                />
              </div>

              <div className="rounded-lg bg-[#0D1320] border border-[#243045] p-3 flex items-center justify-between gap-2">
                <div className="text-xs font-semibold inline-flex items-center gap-1.5">
                  <Radio className="w-3.5 h-3.5 text-emerald-300" />
                  <span>Radio</span>
                </div>
                <ToggleSwitch
                  checked={saved.radioChatterEnabled}
                  onToggle={toggleRadioChatter}
                  ariaLabel="Toggle radio chatter"
                />
              </div>
            </div>
          </section>

          {/* Controls */}
          <section className="space-y-3">
            <h3 className="font-display text-sm font-bold text-[#F5C563] uppercase tracking-wider">
              Flight Controls
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="rounded-lg bg-[#0D1320] border border-[#243045] p-3 flex items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-semibold">Predictive Auto-Aim (Q)</div>
                  <div className="text-[11px] text-[#9AA5B8]">
                    Leads nearby enemies automatically
                  </div>
                </div>
                <ToggleSwitch
                  checked={saved.autoAimEnabled}
                  onToggle={toggleAutoAim}
                  ariaLabel="Toggle Auto-Aim"
                  tone="amber"
                />
              </div>
              <div className="rounded-lg bg-[#0D1320] border border-[#243045] p-3 flex items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-semibold">Auto-Fire Ordnance</div>
                  <div className="text-[11px] text-[#9AA5B8]">
                    Fire barrel continuously without holding click
                  </div>
                </div>
                <ToggleSwitch
                  checked={saved.autoFireEnabled}
                  onToggle={toggleAutoFire}
                  ariaLabel="Toggle Auto-Fire"
                />
              </div>
            </div>
          </section>

          {/* Visual Clarity */}
          <section className="space-y-3">
            <h3 className="font-display text-sm font-bold text-[#F5C563] uppercase tracking-wider">
              Visual Clarity
            </h3>
            <div className="rounded-lg bg-[#0D1320] border border-[#243045] p-4 space-y-3.5">
              <VisualClarityControls
                settings={visualSettings}
                onToggleOutlines={toggleProjectileOutlines}
                onChangeOpacity={changePlayerOpacity}
                compact
                idPrefix="settings"
              />
              <div className="pt-3 border-t border-[#1F2A3E] grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold">Screen Shake</span>
                  <ToggleSwitch
                    checked={saved.screenShake}
                    onToggle={toggleScreenShake}
                    ariaLabel="Toggle screen shake"
                  />
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold">Reduced Flash</span>
                  <ToggleSwitch
                    checked={saved.reducedFlash}
                    onToggle={toggleReducedFlash}
                    ariaLabel="Toggle reduced flash"
                  />
                </div>
              </div>
            </div>
          </section>

          {/* Logbook Reset */}
          <section className="pt-3 border-t border-[#243045] flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-[#9AA5B8]">
              Clear saved runs, unlocks, and Solar Crown Ascension progress.
            </div>
            <button
              type="button"
              onClick={() => {
                if (!confirmReset) {
                  setConfirmReset(true);
                  return;
                }
                setConfirmReset(false);
                onResetMeta();
                onClose();
              }}
              onMouseLeave={() => setConfirmReset(false)}
              className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                confirmReset
                  ? 'wh-btn-crimson'
                  : 'wh-btn-steel text-rose-200 border-rose-500/45'
              }`}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{confirmReset ? 'Confirm Logbook Wipe' : 'Reset Pilot Logbook'}</span>
            </button>
          </section>
        </div>
      </div>
    </div>
  );
}
