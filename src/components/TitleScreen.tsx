import { Eye, Map, PlaneTakeoff, Volume2, VolumeX } from 'lucide-react';
import { useEffect, useState } from 'react';
import keyArtUrl from '../assets/images/winghound_title_keyart_1795805156202.jpg';
import { useSettings } from '../contexts/SettingsContext';
import { getStarterPlane } from '../game/airframes/starterPlanes';
import type { MetaSaveState, RunState } from '../game/types';
import { VERSION_COMPACT } from '../game/version';
import { VisualClarityControls } from './VisualClarityControls';

if (typeof window !== 'undefined') {
  const preloadedKeyArt = new Image();
  preloadedKeyArt.src = keyArtUrl;
}

interface TitleScreenProps {
  meta: MetaSaveState;
  activeRun: RunState | null;
  onContinueRun: () => void;
  onNewSortie: () => void;
  isTouchDevice: boolean;
}

export function TitleScreen({
  meta,
  activeRun,
  onContinueRun,
  onNewSortie,
  isTouchDevice,
}: TitleScreenProps) {
  const {
    saved,
    visualSettings,
    toggleMute,
    toggleMusicMute,
    toggleProjectileOutlines,
    changePlayerOpacity,
    toggleRadioChatter,
  } = useSettings();
  const { muted, musicMuted, radioChatterEnabled } = saved;
  const [showVisuals, setShowVisuals] = useState(false);
  const [artRetryCount, setArtRetryCount] = useState(0);
  const [artFailed, setArtFailed] = useState(false);

  const hasCustomVisuals =
    visualSettings.projectileOutlines ||
    visualSettings.showHitboxCore ||
    visualSettings.playerProjectileOpacity < 0.99;

  useEffect(() => {
    setArtFailed(false);
    setArtRetryCount(0);
  }, []);

  const heroArtSrc =
    artRetryCount > 0
      ? `${keyArtUrl}${keyArtUrl.includes('?') ? '&' : '?'}r=${artRetryCount}`
      : keyArtUrl;

  const activePlane = activeRun ? getStarterPlane(activeRun.planeId) : null;

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#0B111E] select-none">
      {/* Illustrated Vintage Aviation Key-Art Backdrop with gentle sky drift */}
      <div className="absolute inset-0 overflow-hidden bg-gradient-to-br from-[#0F172A] via-[#1B263B] to-[#2B2028]">
        {!artFailed && (
          <img
            key={artRetryCount}
            src={heroArtSrc}
            alt="Barnaby piloting his brass-and-crimson biplane against feline airships at twilight"
            loading="eager"
            decoding="sync"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover object-center opacity-100 animate-sky-drift"
            onLoad={() => {
              if (artFailed) setArtFailed(false);
            }}
            onError={() => {
              if (artRetryCount < 2) {
                window.setTimeout(() => {
                  setArtRetryCount((count) => count + 1);
                }, 120);
              } else {
                setArtFailed(true);
              }
            }}
          />
        )}
      </div>

      {/* Measured contrast scrim protecting the left 45% negative space */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(95deg, rgba(9, 14, 26, 0.92) 0%, rgba(9, 14, 26, 0.72) 38%, rgba(9, 14, 26, 0.16) 68%, rgba(9, 14, 26, 0.08) 100%)',
        }}
      />
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(180deg, rgba(9, 14, 26, 0.35) 0%, transparent 25%, transparent 78%, rgba(9, 14, 26, 0.84) 100%)',
        }}
      />

      {/* Minimal top-right visual clarity & audio toggles */}
      <div className="absolute top-6 right-7 z-20 flex items-center gap-2.5">
        {meta.bestScore > 0 && (
          <div className="hidden sm:flex items-center gap-1.5 h-10 px-3 rounded-lg bg-[#0D1320]/85 backdrop-blur-[2px] border border-[#D4A048]/40 text-xs text-[#E5DEC9] font-mono-tabular shadow-md shadow-black/45">
            <span className="text-[#C8BCA6]">Best Score</span>
            <strong className="text-[#F5C563] font-bold">
              {meta.bestScore.toLocaleString()}
            </strong>
          </div>
        )}

        <div className="relative">
          <button
            type="button"
            onClick={() => setShowVisuals((v) => !v)}
            aria-label="Visual clarity and audio settings"
            aria-expanded={showVisuals}
            className={`wh-btn-steel flex items-center gap-2 h-10 px-3 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 ${
              showVisuals || hasCustomVisuals
                ? '!border-emerald-400/85 !text-emerald-300'
                : ''
            }`}
          >
            <Eye className="w-4 h-4 shrink-0" />
            <span>Visuals</span>
          </button>

          {showVisuals && (
            <div className="absolute right-0 mt-2 w-[280px] rounded-xl bg-[#131823]/96 border border-[#D4A048]/45 p-4 shadow-2xl shadow-black/70 space-y-3.5">
              <VisualClarityControls
                settings={visualSettings}
                onToggleOutlines={toggleProjectileOutlines}
                onChangeOpacity={changePlayerOpacity}
                compact
                idPrefix="title"
              />
              <div className="pt-3 border-t border-[#242E42] flex items-center justify-between gap-2.5">
                <div className="min-w-0">
                  <div className="text-xs font-medium text-[#E2E8F0]">
                    Biome Music
                  </div>
                  <div className="text-[10px] text-[#9AA5B8] leading-snug">
                    Adaptive 1930s aviation &amp; boss score
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={!musicMuted}
                  onClick={toggleMusicMute}
                  className={`px-2.5 py-1 rounded-md border text-[11px] font-mono-tabular font-semibold transition-colors cursor-pointer shrink-0 ${
                    !musicMuted
                      ? 'bg-emerald-500/20 border-emerald-400/70 text-emerald-200'
                      : 'bg-[#182030] border-[#32405B] text-[#9AA5B8]'
                  }`}
                >
                  {!musicMuted ? 'ON' : 'OFF'}
                </button>
              </div>
              <div className="pt-3 border-t border-[#242E42] flex items-center justify-between gap-2.5">
                <div className="min-w-0">
                  <div className="text-xs font-medium text-[#E2E8F0]">
                    Radio Chatter
                  </div>
                  <div className="text-[10px] text-[#9AA5B8] leading-snug">
                    Boss &amp; sortie banter (X to dismiss)
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={radioChatterEnabled}
                  onClick={toggleRadioChatter}
                  className={`px-2.5 py-1 rounded-md border text-[11px] font-mono-tabular font-semibold transition-colors cursor-pointer shrink-0 ${
                    radioChatterEnabled
                      ? 'bg-emerald-500/20 border-emerald-400/70 text-emerald-200'
                      : 'bg-[#182030] border-[#32405B] text-[#9AA5B8]'
                  }`}
                >
                  {radioChatterEnabled ? 'ON' : 'OFF'}
                </button>
              </div>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={toggleMute}
          aria-label={muted ? 'Unmute audio' : 'Mute audio'}
          className="wh-btn-steel flex items-center justify-center w-10 h-10 rounded-lg cursor-pointer shrink-0"
        >
          {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
        </button>
      </div>

      {/* Left Focal Anchor: Bespoke SVG Title Lockup + Roguelike Launch Controls */}
      <div className="relative z-10 h-full flex flex-col justify-between px-6 sm:px-14 py-6 sm:py-9 max-w-[600px]">
        <div className="flex items-center gap-2.5 text-xs tracking-wide text-[#D4A048]/90">
          <span>360° Aerial Roguelike</span>
          <span aria-hidden="true">·</span>
          <span>Drafted Ordnance Barrel</span>
        </div>

        <div className="my-auto py-4">
          <svg
            viewBox="0 0 460 124"
            className="w-full max-w-[420px] h-auto mb-5"
            role="img"
            aria-label="Winghound"
          >
            <defs>
              <linearGradient id="brassTitleGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#FDF2D0" />
                <stop offset="48%" stopColor="#E4B558" />
                <stop offset="100%" stopColor="#A97428" />
              </linearGradient>
            </defs>
            <path
              d="M 8 24 L 164 24 L 178 16 L 282 16 L 296 24 L 452 24"
              fill="none"
              stroke="#D4A048"
              strokeOpacity="0.65"
              strokeWidth="1.5"
            />
            <polygon points="230,7 238,16 230,25 222,16" fill="#D4A048" />
            <circle cx="230" cy="16" r="2.2" fill="#0B111E" />

            <text
              x="4"
              y="88"
              fontFamily="Fraunces, Georgia, serif"
              fontWeight="700"
              fontSize="66"
              letterSpacing="1.5"
              fill="url(#brassTitleGrad)"
            >
              WINGHOUND
            </text>

            <line
              x1="6"
              y1="108"
              x2="446"
              y2="108"
              stroke="#D4A048"
              strokeOpacity="0.45"
              strokeWidth="1.2"
            />
            <circle cx="12" cy="108" r="2.2" fill="#D4A048" />
            <circle cx="440" cy="108" r="2.2" fill="#D4A048" />
          </svg>

          <p className="text-[15px] leading-relaxed text-[#E2E8F0]/90 max-w-[42ch] mb-6">
            Fly a scrappy 1930s dogfight across a 3-Act sky chart. Barrel-roll through telegraphs, draft 1-of-3 ordnance modules, and rewire one evolving barrel into a wild aerial machine.
          </p>

          {/* Active Run or Meta Logbook Summary */}
          {activeRun && activePlane ? (
            <div className="mb-6 text-xs font-mono-tabular text-[#CBD5E1] flex flex-wrap items-center gap-2">
              <span className="text-emerald-300 font-semibold">Active Sortie</span>
              <span aria-hidden="true" className="text-[#475569]">·</span>
              <span>{activePlane.name}</span>
              <span aria-hidden="true" className="text-[#475569]">·</span>
              <span>Act {activeRun.act}</span>
              <span aria-hidden="true" className="text-[#475569]">·</span>
              <span>{activeRun.barrel.slotCount} Slots</span>
            </div>
          ) : (
            meta.totalRuns > 0 && (
              <div className="mb-6 text-xs font-mono-tabular text-[#CBD5E1] flex flex-wrap items-center gap-2">
                <span className="text-[#F5C563] font-semibold">Pilot Logbook</span>
                <span aria-hidden="true" className="text-[#475569]">·</span>
                <span>{meta.totalWins} Wins</span>
                <span aria-hidden="true" className="text-[#475569]">·</span>
                <span>Ascension {meta.maxUnlockedAscension}</span>
              </div>
            )
          )}

          {/* Primary Actions */}
          <div className="flex flex-wrap items-center gap-3">
            {activeRun && (
              <button
                type="button"
                onClick={onContinueRun}
                className="wh-btn-brass min-h-[48px] px-7 py-3 rounded-lg font-bold text-sm tracking-wide flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Map className="w-4 h-4 text-[#231405]" />
                <span>Continue Run</span>
              </button>
            )}

            <button
              type="button"
              onClick={onNewSortie}
              className={`${
                activeRun ? 'wh-btn-steel' : 'wh-btn-brass'
              } min-h-[48px] px-6 py-3 rounded-lg font-bold text-sm tracking-wide flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer`}
            >
              <PlaneTakeoff
                className={`w-4 h-4 ${activeRun ? 'text-[#F5C563]' : 'text-[#231405]'}`}
              />
              <span>New Sortie</span>
            </button>
          </div>
        </div>

        {/* Single Flat Control-Hint Line */}
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#CBD5E1]/90 font-mono-tabular">
          {isTouchDevice ? (
            <>
              <span>Drag Left Move</span>
              <span aria-hidden="true">·</span>
              <span>Drag Right Aim</span>
              <span aria-hidden="true">·</span>
              <span className="text-[#F5C563]">Tap Roll Button to Dodge</span>
            </>
          ) : (
            <>
              <span>WASD Move</span>
              <span aria-hidden="true">·</span>
              <span>Mouse Aim</span>
              <span aria-hidden="true">·</span>
              <span className="text-[#F5C563]">Space / Shift Barrel-Roll</span>
              <span aria-hidden="true">·</span>
              <span>Q Auto-Aim</span>
              <span aria-hidden="true">·</span>
              <span>Esc Pause</span>
            </>
          )}
        </div>
      </div>

      <div className="pointer-events-none absolute bottom-4 right-5 z-10 text-[11px] font-mono-tabular text-[#9AA5B8]/75">
        {VERSION_COMPACT}
      </div>
    </div>
  );
}
