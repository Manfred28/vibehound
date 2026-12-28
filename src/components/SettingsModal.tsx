import {
  Check,
  Copy,
  Download,
  Music,
  Radio,
  RotateCcw,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { useSettings } from '../contexts/SettingsContext';
import { clearChoiceLog, loadChoiceLog } from '../game/persistence/choiceLog';
import { buildTelemetryExport, RECENT_RUNS_EXPORTED } from '../game/persistence/telemetryExport';
import {
  clearTelemetryLog,
  formatTelemetrySummaryText,
  loadTelemetryLog,
  summarizeTelemetryLog,
  type EncounterTelemetryRecord,
} from '../game/persistence/telemetryLog';
import { VERSION_COMPACT } from '../game/version';
import { BrassCornerRivets } from './TactileChrome';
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
    toggleConfirmTuneUpOverwrite,
    toggleRecommendedCards,
    setTouchDodgeButton,
    toggleTouchDoubleTapDodge,
    toggleTouchSwipeDodge,
    toggleSkipBriefings,
  } = useSettings();
  const [confirmReset, setConfirmReset] = useState(false);
  const [telemetryEntries, setTelemetryEntries] = useState<EncounterTelemetryRecord[]>(
    () => (typeof window !== 'undefined' ? loadTelemetryLog() : [])
  );
  const [copiedTelemetry, setCopiedTelemetry] = useState(false);

  const telemetrySummary = summarizeTelemetryLog(telemetryEntries);

  const handleDownloadTelemetry = (latestRuns?: number) => {
    const payload = JSON.stringify(
      buildTelemetryExport(telemetryEntries, loadChoiceLog(), latestRuns),
      null,
      2
    );
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const scope = latestRuns === undefined ? '' : `last-${latestRuns}-runs-`;
    a.download = `winghound-telemetry-${scope}${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleCopyTelemetrySummary = async () => {
    const text = formatTelemetrySummaryText(telemetryEntries);
    try {
      await navigator.clipboard.writeText(text);
      setCopiedTelemetry(true);
      window.setTimeout(() => setCopiedTelemetry(false), 1800);
    } catch {
      // Clipboard API may be unavailable in restricted contexts.
    }
  };

  const handleClearTelemetry = () => {
    clearTelemetryLog();
    clearChoiceLog();
    setTelemetryEntries([]);
    setCopiedTelemetry(false);
  };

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
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#0C0704]/86 p-4 select-none"
      role="dialog"
      aria-modal="true"
      aria-label="Winghound Settings"
    >
      <div className="wh-walnut-panel relative w-full max-w-[650px] max-h-[90vh] flex flex-col rounded-2xl overflow-hidden">
        <BrassCornerRivets inset="inset-2" />

        <header className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-[#9B6E2A]/45 flex items-center justify-between gap-3 bg-[#1E130B]/70">
          <div className="flex items-center gap-2.5 min-w-0">
            <h2 className="font-display text-xl sm:text-2xl font-bold text-[#FFF6E0] leading-tight">
              Cockpit Switchboard
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="wh-brass-dial w-11 h-11 rounded-full shrink-0 inline-flex items-center justify-center text-[#241304] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </header>

        <div className="flex-1 overflow-y-auto hangar-scroll px-4 sm:px-6 py-4 sm:py-5 space-y-5">
          {/* Audio */}
          <section className="space-y-3">
            <h3 className="font-display text-lg font-bold text-[#F5CB72]">
              Sound
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="wh-crate-tile rounded-xl border border-[#9B6E2A]/45 p-3 flex items-center justify-between gap-2">
                <div className="text-sm font-semibold inline-flex items-center gap-1.5 text-[#FFF4DC]">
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

              <div className="wh-crate-tile rounded-xl border border-[#9B6E2A]/45 p-3 flex items-center justify-between gap-2">
                <div className="text-sm font-semibold inline-flex items-center gap-1.5 text-[#FFF4DC]">
                  <Music className="w-3.5 h-3.5 text-[#F5C563]" />
                  <span>Music</span>
                </div>
                <ToggleSwitch
                  checked={!saved.musicMuted}
                  onToggle={toggleMusicMute}
                  ariaLabel="Toggle biome music"
                />
              </div>

              <div className="wh-crate-tile rounded-xl border border-[#9B6E2A]/45 p-3 flex items-center justify-between gap-2">
                <div className="text-sm font-semibold inline-flex items-center gap-1.5 text-[#FFF4DC]">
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
            <h3 className="font-display text-lg font-bold text-[#F5CB72]">
              Controls
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="wh-crate-tile rounded-xl border border-[#9B6E2A]/45 p-3.5 flex items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-semibold text-[#FFF4DC]">
                    Auto-aim (Q)
                  </div>
                  <div className="text-xs text-[#D8C5A2]">
                    Aims at nearby enemies for you
                  </div>
                </div>
                <ToggleSwitch
                  checked={saved.autoAimEnabled}
                  onToggle={toggleAutoAim}
                  ariaLabel="Toggle Auto-Aim"
                  tone="amber"
                />
              </div>
              <div className="wh-crate-tile rounded-xl border border-[#9B6E2A]/45 p-3.5 flex items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-semibold text-[#FFF4DC]">
                    Auto-fire
                  </div>
                  <div className="text-xs text-[#D8C5A2]">
                    Fires without holding the button
                  </div>
                </div>
                <ToggleSwitch
                  checked={saved.autoFireEnabled}
                  onToggle={toggleAutoFire}
                  ariaLabel="Toggle Auto-Fire"
                />
              </div>

              <div className="wh-crate-tile rounded-xl border border-[#9B6E2A]/45 p-3 flex items-center justify-between gap-2">
                <div>
                  <div className="text-sm font-semibold text-[#FFF4DC]">Tune-up warning</div>
                  <div className="text-xs text-[#D8C5A2]">
                    Asks before replacing a chamber&apos;s tune-up
                  </div>
                </div>
                <ToggleSwitch
                  checked={saved.confirmTuneUpOverwrite}
                  onToggle={toggleConfirmTuneUpOverwrite}
                  ariaLabel="Toggle tune-up replacement warning"
                />
              </div>

              <div className="wh-crate-tile rounded-xl border border-[#9B6E2A]/45 p-3 flex items-center justify-between gap-2">
                <div>
                  <div className="text-sm font-semibold text-[#FFF4DC]">Recommended label</div>
                  <div className="text-xs text-[#D8C5A2]">
                    Marks a rerolled card picked to suit your build
                  </div>
                </div>
                <ToggleSwitch
                  checked={saved.recommendedCards}
                  onToggle={toggleRecommendedCards}
                  ariaLabel="Toggle recommended label"
                />
              </div>

              <div className="wh-crate-tile rounded-xl border border-[#9B6E2A]/45 p-3 flex items-center justify-between gap-2 sm:col-span-2">
                <div>
                  <div className="text-sm font-semibold text-[#FFF4DC]">Skip flight briefings</div>
                  <div className="text-xs text-[#D8C5A2]">
                    Skips one-time biome arrival dispatch slips before the Sky Chart
                  </div>
                </div>
                <ToggleSwitch
                  checked={saved.skipBriefings}
                  onToggle={toggleSkipBriefings}
                  ariaLabel="Toggle skip flight briefings"
                />
              </div>
            </div>

            {/* Touch & Tablet Dodge Controls */}
            <div className="wh-crate-tile rounded-xl border border-[#9B6E2A]/45 p-3.5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-sm font-semibold text-[#FFF4DC]">
                    Touch dodge button
                  </div>
                  <div className="text-xs text-[#D8C5A2]">
                    On-screen Roll button for phones &amp; tablets (Auto shows on touch devices)
                  </div>
                </div>
                <div
                  role="group"
                  aria-label="Touch dodge button placement"
                  className="inline-flex rounded-lg border border-[#9B6E2A]/55 bg-[#191009]/85 p-0.5 gap-0.5"
                >
                  {(
                    [
                      ['auto', 'Auto'],
                      ['left', 'Left'],
                      ['right', 'Right'],
                      ['off', 'Off'],
                    ] as const
                  ).map(([mode, label]) => {
                    const active = saved.touchDodgeButton === mode;
                    return (
                      <button
                        key={mode}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setTouchDodgeButton(mode)}
                        className={`min-h-[34px] px-2.5 rounded-md text-xs font-bold transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#D99B38] text-[#1D1004] shadow-sm'
                            : 'text-[#E6D4B8] hover:text-[#FFF4DC]'
                        }`}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="pt-2.5 border-t border-[#9B6E2A]/30 grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-sm font-semibold text-[#FFF4DC]">
                      Double-tap to dodge
                    </div>
                    <div className="text-xs text-[#D8C5A2]">
                      Tap twice quickly anywhere on the sky
                    </div>
                  </div>
                  <ToggleSwitch
                    checked={saved.touchDoubleTapDodge}
                    onToggle={toggleTouchDoubleTapDodge}
                    ariaLabel="Toggle double-tap to dodge"
                  />
                </div>
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-sm font-semibold text-[#FFF4DC]">
                      Swipe to dodge
                    </div>
                    <div className="text-xs text-[#D8C5A2]">
                      Quick flick rolls in that direction
                    </div>
                  </div>
                  <ToggleSwitch
                    checked={saved.touchSwipeDodge}
                    onToggle={toggleTouchSwipeDodge}
                    ariaLabel="Toggle swipe to dodge"
                  />
                </div>
              </div>
            </div>
          </section>

          {/* Visual Clarity */}
          <section className="space-y-3">
            <h3 className="font-display text-lg font-bold text-[#F5CB72]">
              Visibility
            </h3>
            <div className="wh-crate-tile rounded-xl border border-[#9B6E2A]/45 p-4 space-y-3.5">
              <VisualClarityControls
                settings={visualSettings}
                onToggleOutlines={toggleProjectileOutlines}
                onChangeOpacity={changePlayerOpacity}
                compact
                idPrefix="settings"
              />
              <div className="pt-3 border-t border-[#9B6E2A]/30 grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-[#FFF4DC]">Screen Shake</span>
                  <ToggleSwitch
                    checked={saved.screenShake}
                    onToggle={toggleScreenShake}
                    ariaLabel="Toggle screen shake"
                  />
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-[#FFF4DC]">Reduced Flash</span>
                  <ToggleSwitch
                    checked={saved.reducedFlash}
                    onToggle={toggleReducedFlash}
                    ariaLabel="Toggle reduced flash"
                  />
                </div>
              </div>
            </div>
          </section>

          {/* Flight Recorder (Playtest Telemetry) */}
          <details>
            <summary className="min-h-[44px] flex items-center font-display text-base font-bold text-[#F5CB72] cursor-pointer">
              Flight recorder (playtest data, {VERSION_COMPACT})
            </summary>
            <div className="wh-crate-tile rounded-xl border border-[#9B6E2A]/45 p-4 space-y-3">
              {telemetrySummary.totalEncounters > 0 ? (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs font-mono-tabular">
                  <div>
                    <div className="text-[10px] uppercase text-[#C7B08A]">Logged</div>
                    <div className="text-sm font-bold text-[#FFF4DC]">
                      {telemetrySummary.totalEncounters} fights
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase text-[#C7B08A]">Avg Time</div>
                    <div className="text-sm font-bold text-[#FFF4DC]">
                      {telemetrySummary.avgDurationSec}s
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase text-[#C7B08A]">Avg Hull Lost</div>
                    <div className="text-sm font-bold text-rose-300">
                      -{telemetrySummary.avgHullTaken}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase text-[#C7B08A]">Avg Rivets</div>
                    <div className="text-sm font-bold text-emerald-300">
                      {telemetrySummary.avgRivetsDropped}
                    </div>
                  </div>
                </div>
              ) : (
                <p className="text-xs text-[#C7B08A] leading-relaxed">
                  Automatically records each completed combat node locally (duration, hull lost, barrel chain, damage breakdown) and what you picked in between, for playtest tuning. Fly a fight to log your first entry.
                </p>
              )}

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={telemetryEntries.length === 0}
                  onClick={() => handleDownloadTelemetry(RECENT_RUNS_EXPORTED)}
                  className="wh-btn-steel min-h-[40px] px-3.5 py-1.5 rounded-lg text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <Download className="w-3.5 h-3.5 text-[#F5C563]" />
                  <span>Export Last {RECENT_RUNS_EXPORTED} Runs</span>
                </button>
                <button
                  type="button"
                  disabled={telemetryEntries.length === 0}
                  onClick={() => handleDownloadTelemetry()}
                  className="wh-btn-steel min-h-[40px] px-3.5 py-1.5 rounded-lg text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <Download className="w-3.5 h-3.5 text-[#F5C563]" />
                  <span>Export All</span>
                </button>
                <button
                  type="button"
                  disabled={telemetryEntries.length === 0}
                  onClick={handleCopyTelemetrySummary}
                  className="wh-btn-steel min-h-[40px] px-3.5 py-1.5 rounded-lg text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  {copiedTelemetry ? (
                    <Check className="w-3.5 h-3.5 text-emerald-300" />
                  ) : (
                    <Copy className="w-3.5 h-3.5 text-[#F5C563]" />
                  )}
                  <span>{copiedTelemetry ? 'Copied Summary' : 'Copy Summary'}</span>
                </button>
                <button
                  type="button"
                  disabled={telemetryEntries.length === 0}
                  onClick={handleClearTelemetry}
                  className="wh-btn-steel min-h-[40px] px-3 py-1.5 rounded-lg text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer text-rose-200 disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Clear Log</span>
                </button>
              </div>
            </div>
          </details>

          {/* Logbook Reset */}
          <section className="pt-3 border-t border-[#9B6E2A]/35 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-[#C7B08A]">
              Erases your saved run, unlocks and Altitude progress.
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
              className={`min-h-[44px] px-4 py-2 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                confirmReset
                  ? 'wh-btn-crimson'
                  : 'wh-btn-steel text-rose-200 border-rose-500/45'
              }`}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{confirmReset ? 'Really erase it all' : 'Erase logbook'}</span>
            </button>
          </section>
        </div>
      </div>
    </div>
  );
}
