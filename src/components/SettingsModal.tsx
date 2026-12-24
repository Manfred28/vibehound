import {
  Check,
  Copy,
  Download,
  FileText,
  Music,
  Radio,
  RotateCcw,
  Settings,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { useSettings } from '../contexts/SettingsContext';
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
  } = useSettings();
  const [confirmReset, setConfirmReset] = useState(false);
  const [telemetryEntries, setTelemetryEntries] = useState<EncounterTelemetryRecord[]>(
    () => (typeof window !== 'undefined' ? loadTelemetryLog() : [])
  );
  const [copiedTelemetry, setCopiedTelemetry] = useState(false);

  const telemetrySummary = summarizeTelemetryLog(telemetryEntries);

  const handleDownloadTelemetry = () => {
    const payload = JSON.stringify(
      {
        exportedAt: new Date().toISOString(),
        version: VERSION_COMPACT,
        summary: telemetrySummary,
        encounters: telemetryEntries,
      },
      null,
      2
    );
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `winghound-telemetry-${new Date().toISOString().slice(0, 10)}.json`;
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
            <Settings className="w-5 h-5 text-[#F5CB72] shrink-0" />
            <div className="min-w-0">
              <h2 className="font-display text-lg sm:text-xl font-bold text-[#FFF6E0] leading-tight truncate">
                Cockpit Switchboard
              </h2>
              <div className="text-[11px] sm:text-xs text-[#D9BC8A] font-mono-tabular truncate">
                Audio · Controls · Visual Clarity · {VERSION_COMPACT}
              </div>
            </div>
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
            <h3 className="font-display text-sm font-bold text-[#F5CB72] uppercase tracking-wider">
              Audio &amp; Radio
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="wh-crate-tile rounded-xl border border-[#9B6E2A]/45 p-3 flex items-center justify-between gap-2">
                <div className="text-xs font-semibold inline-flex items-center gap-1.5 text-[#FFF4DC]">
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
                <div className="text-xs font-semibold inline-flex items-center gap-1.5 text-[#FFF4DC]">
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
                <div className="text-xs font-semibold inline-flex items-center gap-1.5 text-[#FFF4DC]">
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
            <h3 className="font-display text-sm font-bold text-[#F5CB72] uppercase tracking-wider">
              Flight Controls
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="wh-crate-tile rounded-xl border border-[#9B6E2A]/45 p-3.5 flex items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-semibold text-[#FFF4DC]">
                    Predictive Auto-Aim (Q)
                  </div>
                  <div className="text-[11px] text-[#C7B08A]">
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
              <div className="wh-crate-tile rounded-xl border border-[#9B6E2A]/45 p-3.5 flex items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-semibold text-[#FFF4DC]">
                    Auto-Fire Ordnance
                  </div>
                  <div className="text-[11px] text-[#C7B08A]">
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
            <h3 className="font-display text-sm font-bold text-[#F5CB72] uppercase tracking-wider">
              Visual Clarity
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
                  <span className="text-xs font-semibold text-[#FFF4DC]">Screen Shake</span>
                  <ToggleSwitch
                    checked={saved.screenShake}
                    onToggle={toggleScreenShake}
                    ariaLabel="Toggle screen shake"
                  />
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#FFF4DC]">Reduced Flash</span>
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
          <section className="space-y-3">
            <h3 className="font-display text-sm font-bold text-[#F5CB72] uppercase tracking-wider inline-flex items-center gap-1.5">
              <FileText className="w-4 h-4" />
              <span>Flight Recorder (Telemetry)</span>
            </h3>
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
                  Automatically records each completed combat node locally (duration, hull lost, barrel chain, damage breakdown) for playtest tuning. Fly a fight to log your first entry.
                </p>
              )}

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={telemetryEntries.length === 0}
                  onClick={handleDownloadTelemetry}
                  className="wh-btn-steel min-h-[40px] px-3.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <Download className="w-3.5 h-3.5 text-[#F5C563]" />
                  <span>Export JSON</span>
                </button>
                <button
                  type="button"
                  disabled={telemetryEntries.length === 0}
                  onClick={handleCopyTelemetrySummary}
                  className="wh-btn-steel min-h-[40px] px-3.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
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
                  className="wh-btn-steel min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer text-rose-200 disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Clear Log</span>
                </button>
              </div>
            </div>
          </section>

          {/* Logbook Reset */}
          <section className="pt-3 border-t border-[#9B6E2A]/35 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-[#C7B08A]">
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
              className={`min-h-[44px] px-4 py-2 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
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
