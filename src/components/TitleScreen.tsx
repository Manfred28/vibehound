import { Volume2, VolumeX } from 'lucide-react';
import { useEffect, useState } from 'react';
import keyArtUrl from '../assets/images/winghound_title_keyart_1795805156202.jpg';
import { useSettings } from '../contexts/SettingsContext';
import { getStarterPlane } from '../game/airframes/starterPlanes';
import type { MetaSaveState, RunState } from '../game/types';
import { VERSION_COMPACT } from '../game/version';
import { GameMenu } from './GameMenu';

if (typeof window !== 'undefined') {
  const preloadedKeyArt = new Image();
  preloadedKeyArt.src = keyArtUrl;
}

interface TitleScreenProps {
  meta: MetaSaveState;
  activeRun: RunState | null;
  onContinueRun: () => void;
  onNewSortie: () => void;
  onVisitPost: () => void;
  onOpenRelicCabinet: () => void;
  onOpenSettings: () => void;
  isTouchDevice: boolean;
}

export function TitleScreen({
  meta,
  activeRun,
  onContinueRun,
  onNewSortie,
  onVisitPost,
  onOpenRelicCabinet,
  onOpenSettings,
  isTouchDevice,
}: TitleScreenProps) {
  const { saved, toggleMute } = useSettings();
  const { muted } = saved;
  const [artRetryCount, setArtRetryCount] = useState(0);
  const [artFailed, setArtFailed] = useState(false);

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

      {/* Top-right machined brass score plaque, visuals switchboard & audio dial */}
      <div className="absolute top-3 right-3 sm:top-6 sm:right-7 z-20 flex items-center gap-2 sm:gap-2.5 wh-safe-top">
        <button
          type="button"
          onClick={toggleMute}
          aria-label={muted ? 'Unmute audio' : 'Mute audio'}
          className="wh-brass-dial flex items-center justify-center w-11 h-11 rounded-full text-[#241304] cursor-pointer shrink-0 hover:brightness-110"
        >
          {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
        </button>
      </div>

      {/* Left Focal Anchor: Bespoke SVG Title Lockup + Launch Menu */}
      <div className="relative z-10 h-full overflow-y-auto hangar-scroll flex flex-col justify-between px-5 sm:px-14 short:px-8 py-4 sm:py-9 short:py-2 wh-safe-top wh-safe-bottom max-w-[600px]">
        <div className="my-auto py-3 sm:py-4 short:py-0">
          <svg
            viewBox="0 0 460 124"
            className="w-full max-w-[290px] sm:max-w-[460px] short:max-w-[300px] h-auto mb-3 sm:mb-6 short:mb-1"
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

          <GameMenu
            label="Main menu"
            items={[
              ...(activeRun && activePlane
                ? [
                    {
                      label: 'Continue Run',
                      detail: `Act ${activeRun.act} in ${activePlane.name}`,
                      onSelect: onContinueRun,
                    },
                  ]
                : []),
              { label: 'New Sortie', onSelect: onNewSortie },
              ...(meta.totalRuns > 0
                ? [
                    {
                      label: 'Winghound Post',
                      detail: `${meta.postmarks} ${meta.postmarks === 1 ? 'Postmark' : 'Postmarks'} to spend`,
                      onSelect: onVisitPost,
                    },
                  ]
                : []),
              { label: 'Relic Cabinet', onSelect: onOpenRelicCabinet },
              { label: 'Settings', onSelect: onOpenSettings },
            ]}
          />

          {meta.totalRuns > 0 && (
            <p className="mt-5 short:hidden pl-12 text-sm text-[#E6D6B4]">
              {meta.totalWins} {meta.totalWins === 1 ? 'win' : 'wins'} in {meta.totalRuns}{' '}
              {meta.totalRuns === 1 ? 'run' : 'runs'}
              {meta.bestScore > 0 && `, best score ${meta.bestScore.toLocaleString()}`}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[13px] short:text-xs font-medium text-[#E6E1D3]">
          {isTouchDevice ? (
            <>
              <span>Drag anywhere to fly</span>
              <span>Second thumb aims</span>
              <span className="text-[#FFD873]">Roll button dodges</span>
            </>
          ) : (
            [
              ['WASD', 'Fly'],
              ['Mouse', 'Aim'],
              ['Space', 'Roll'],
              ['Esc', 'Pause'],
            ].map(([key, action]) => (
              <span key={key} className="inline-flex items-center gap-1.5">
                <kbd className="wh-keycap">{key}</kbd>
                {action}
              </span>
            ))
          )}
        </div>
      </div>

      <div className="pointer-events-none absolute bottom-4 right-5 z-10 text-[11px] font-mono-tabular text-[#9AA5B8]/75">
        {VERSION_COMPACT}
      </div>
    </div>
  );
}
