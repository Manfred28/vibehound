import { X } from 'lucide-react';
import { useEffect, useId, useState } from 'react';
import {
  PortraitMood,
  RADIO_SPEAKERS,
  RadioSpeakerId,
  resolveRadioPortraitMood,
  resolveSpeakerPortraitUrl,
} from '../game/radioChatter';
import type { ActiveRadioDisplay } from '../hooks/useRadioChatter';

interface SpeakerPortraitProps {
  speakerId: RadioSpeakerId;
  sizeClass?: string;
  mood?: PortraitMood;
  speaking?: boolean;
}

const MOOD_ANIM_CLASS: Record<PortraitMood, string> = {
  neutral: 'scale-[1.06]',
  talking: 'radio-portrait-talk',
  fierce: 'radio-portrait-fierce',
  proud: 'radio-portrait-proud',
  smug: 'radio-portrait-smug',
  alert: 'radio-portrait-alert',
};

const MOOD_RIM_OVERLAY: Record<PortraitMood, string | null> = {
  neutral: null,
  talking: null,
  fierce:
    'radial-gradient(circle at 50% 50%, transparent 56%, rgba(244, 63, 94, 0.34) 100%)',
  proud:
    'radial-gradient(circle at 50% 25%, rgba(253, 224, 71, 0.18), transparent 62%)',
  smug:
    'radial-gradient(circle at 65% 22%, rgba(245, 176, 65, 0.2), transparent 60%)',
  alert:
    'radial-gradient(circle at 50% 50%, transparent 54%, rgba(251, 146, 60, 0.34) 100%)',
};

function FactionCrestPortrait({
  crestId,
  accentHex,
}: {
  crestId: NonNullable<(typeof RADIO_SPEAKERS)[RadioSpeakerId]['crestId']>;
  accentHex: string;
}) {
  const uid = useId();
  const bgId = `${uid}-bg`;
  return (
    <svg viewBox="0 0 48 48" className="w-full h-full" aria-hidden="true">
      <defs>
        <radialGradient id={bgId} cx="38%" cy="30%" r="72%">
          <stop offset="0%" stopColor={accentHex} stopOpacity="0.34" />
          <stop offset="65%" stopColor="#1B130B" stopOpacity="0.95" />
          <stop offset="100%" stopColor="#0C0A08" />
        </radialGradient>
      </defs>
      <rect width="48" height="48" fill={`url(#${bgId})`} />
      <circle cx="24" cy="24" r="19" fill="none" stroke={accentHex} strokeOpacity="0.5" strokeWidth="1.2" strokeDasharray="3 2" />
      <circle cx="24" cy="24" r="15.5" fill="#140D07" fillOpacity="0.65" stroke={accentHex} strokeWidth="1.5" />
      {crestId === 'post' && (
        <g stroke="#190E05" strokeWidth="1.2" strokeLinejoin="round">
          {/* Winged airmail post-horn */}
          <path d="M9 21 C14 14 20 15 24 19 C28 15 34 14 39 21 C35 23 30 23 24 22 C18 23 13 23 9 21 Z" fill="#FDE68A" />
          <circle cx="24" cy="26" r="6.5" fill="none" stroke={accentHex} strokeWidth="2.6" />
          <path d="M29 24 L37 21 V29 L29 26 Z" fill={accentHex} />
          <circle cx="24" cy="26" r="2.2" fill="#FFFBEB" />
        </g>
      )}
      {crestId === 'underwriters' && (
        <g stroke="#190E05" strokeWidth="1.2" strokeLinejoin="round">
          {/* Brass balance scales over ledger seal */}
          <path d="M24 12 V34 M18 34 H30" stroke={accentHex} strokeWidth="2.4" strokeLinecap="round" />
          <path d="M13 18 H35" stroke="#FEF3C7" strokeWidth="2" strokeLinecap="round" />
          <path d="M13 18 L10 26 H16 Z M35 18 L32 26 H38 Z" fill="none" stroke="#FDE68A" strokeWidth="1.2" />
          <path d="M9.5 26 C10.5 29.5 15.5 29.5 16.5 26 Z M31.5 26 C32.5 29.5 37.5 29.5 38.5 26 Z" fill={accentHex} />
          <circle cx="24" cy="14" r="2.2" fill="#FEF08A" />
        </g>
      )}
      {crestId === 'treasury' && (
        <g stroke="#190E05" strokeWidth="1.2" strokeLinejoin="round">
          {/* Crowned gilded vault key */}
          <path d="M16 18 L18.5 12.5 L22 16 L24 11.5 L26 16 L29.5 12.5 L32 18 Z" fill="#FDE047" />
          <circle cx="24" cy="23.5" r="4.4" fill="none" stroke={accentHex} strokeWidth="2.4" />
          <path d="M24 28 V36.5 M24 32.5 H28.5 M24 35.5 H27.5" stroke={accentHex} strokeWidth="2.4" strokeLinecap="round" />
        </g>
      )}
      {crestId === 'rook' && (
        <g stroke="#190E05" strokeWidth="1.2" strokeLinejoin="round">
          {/* Gilt parlor spade crest */}
          <path d="M24 11 C19 18 13 21 13 26 C13 29.5 16.2 31.5 19.5 30.2 C21.2 29.5 22.4 28.4 23.2 27.2 L21.5 35.5 H26.5 L24.8 27.2 C25.6 28.4 26.8 29.5 28.5 30.2 C31.8 31.5 35 29.5 35 26 C35 21 29 18 24 11 Z" fill={accentHex} />
          <circle cx="24" cy="22.5" r="1.8" fill="#FFFBEB" />
        </g>
      )}
    </svg>
  );
}

export function SpeakerPortrait({
  speakerId,
  sizeClass = 'w-12 h-12',
  mood = 'neutral',
  speaking = false,
}: SpeakerPortraitProps) {
  const speaker = RADIO_SPEAKERS[speakerId];
  const portraitUrl = resolveSpeakerPortraitUrl(speakerId, mood);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [portraitUrl]);

  const effectiveMood: PortraitMood =
    speaking && mood === 'neutral' ? 'talking' : mood;
  const imgMotionClass =
    speaking || effectiveMood !== 'neutral'
      ? MOOD_ANIM_CLASS[effectiveMood]
      : 'scale-[1.06]';
  const rimOverlay = MOOD_RIM_OVERLAY[effectiveMood];
  const borderColor =
    effectiveMood === 'fierce'
      ? '#FB7185CC'
      : effectiveMood === 'alert'
        ? '#FB923CCC'
        : effectiveMood === 'proud'
          ? '#FDE047CC'
          : `${speaker.borderHex}99`;

  return (
    <div
      className={`${sizeClass} relative shrink-0 rounded-md overflow-hidden bg-[#0E131D] border transition-colors duration-200`}
      style={{
        borderColor,
        boxShadow:
          effectiveMood === 'fierce'
            ? '0 0 10px rgba(244, 63, 94, 0.32)'
            : effectiveMood === 'proud'
              ? '0 0 10px rgba(253, 224, 71, 0.28)'
              : effectiveMood === 'alert'
                ? '0 0 10px rgba(251, 146, 60, 0.3)'
                : undefined,
      }}
    >
      {portraitUrl && !failed ? (
        <img
          src={portraitUrl}
          alt={`${speaker.name}, ${speaker.role}`}
          decoding="sync"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className={`w-full h-full object-cover object-center ${imgMotionClass}`}
        />
      ) : speaker.crestId ? (
        <div className={`w-full h-full ${imgMotionClass}`}>
          <FactionCrestPortrait crestId={speaker.crestId} accentHex={speaker.nameHex} />
        </div>
      ) : (
        <div
          className="w-full h-full flex items-center justify-center font-display font-bold text-sm"
          style={{
            color: speaker.nameHex,
            background:
              'radial-gradient(circle at 35% 30%, rgba(212,160,72,0.22), rgba(14,19,29,0.96))',
          }}
        >
          {speaker.initials}
        </div>
      )}
      {rimOverlay && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{ background: rimOverlay }}
        />
      )}
      {/* Subtle machined brass corner pins for 1930s cockpit radio cohesion */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-[3px] left-[3px] w-[2.5px] h-[2.5px] rounded-full bg-[#FEF3C7]/60"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-[3px] right-[3px] w-[2.5px] h-[2.5px] rounded-full bg-[#FEF3C7]/60"
      />
    </div>
  );
}

/** First meeting or story defeat with a boss: the fight is stopped, so the talk takes the stage and waits. */
export function BossConversation({
  chatter,
  isTouchDevice,
  onAdvance,
}: {
  chatter: ActiveRadioDisplay;
  isTouchDevice: boolean;
  onAdvance: () => void;
}) {
  const speaker = RADIO_SPEAKERS[chatter.line.speaker];
  const mood = resolveRadioPortraitMood(chatter.transmissionId, chatter.priority, chatter.line);
  const isLast = chatter.lineIndex + 1 >= chatter.totalLines;
  const finalLabel =
    chatter.blockingCtaLabel ?? (chatter.blockingMode === 'defeat' ? 'Press On' : 'Fight');
  return (
    <>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_80%_20%,rgba(6,9,16,0.35),rgba(6,9,16,0.72))]"
      />
      <section
        key={chatter.transmissionId}
        aria-label="Conversation"
        className="pointer-events-auto radio-chatter-enter absolute top-16 sm:top-20 right-3 sm:right-5 z-20 w-[min(92vw,560px)] rounded-xl bg-[#111622] border-2 shadow-2xl shadow-black/70 p-3 sm:p-5 short:p-3"
        style={{ borderColor: speaker.borderHex }}
      >
        <div className="flex items-start gap-3 sm:gap-5">
          <SpeakerPortrait
            speakerId={chatter.line.speaker}
            mood={mood}
            speaking
            sizeClass="w-20 h-20 sm:w-32 sm:h-32 short:w-20 short:h-20"
          />
          <div className="min-w-0 flex-1">
            <div
              className="font-display text-lg sm:text-2xl short:text-lg font-bold leading-tight"
              style={{ color: speaker.nameHex }}
            >
              {speaker.name}
            </div>
            <div className="text-xs sm:text-sm text-[#9AA5B8]">{speaker.role}</div>
            <p
              key={chatter.lineIndex}
              aria-live="polite"
              className="radio-chatter-enter mt-2 text-base sm:text-lg short:text-base leading-snug text-[#F4EFE6]"
            >
              {chatter.line.text}
            </p>
          </div>
        </div>
        <div className="mt-3 flex items-center justify-between gap-3">
          <span className="text-xs font-mono-tabular text-[#9AA5B8]">
            {chatter.totalLines > 1 ? `${chatter.lineIndex + 1} of ${chatter.totalLines}` : ''}
          </span>
          <button
            type="button"
            onClick={onAdvance}
            className="wh-btn-brass min-h-[44px] px-5 rounded-lg text-sm font-bold cursor-pointer"
          >
            {isLast ? finalLabel : 'Next'}
            {!isTouchDevice && <span className="ml-2 opacity-75">(Space)</span>}
          </button>
        </div>
      </section>
    </>
  );
}

export interface LastBossWire {
  speaker: RadioSpeakerId;
  text: string;
  bossName: string;
}

/** Compact parting-line plaque shown on BossRewardModal / EndModal after repeat boss defeats. */
export function LastWireStrip({
  wire,
  tone = 'dark',
}: {
  wire: LastBossWire;
  tone?: 'dark' | 'parchment';
}) {
  const speaker = RADIO_SPEAKERS[wire.speaker];
  const isParchment = tone === 'parchment';
  return (
    <aside
      aria-label="Last Wire"
      className={
        isParchment
          ? 'rounded-lg bg-[#EBD9B2]/80 border border-[#9B6E2A]/55 px-3 py-2.5 flex items-center gap-3'
          : 'w-full max-w-[760px] mx-auto rounded-xl bg-[#160E08]/88 border border-[#9B6E2A]/50 px-3.5 py-2.5 flex items-center gap-3'
      }
    >
      <SpeakerPortrait speakerId={wire.speaker} sizeClass="w-11 h-11" />
      <div className="min-w-0 flex-1">
        <p
          className={`text-xs font-semibold ${isParchment ? 'text-[#6B461B]' : 'text-[#CDB994]'}`}
        >
          <span>Last Wire</span>
          <span className="mx-1.5" aria-hidden="true">·</span>
          <span style={isParchment ? undefined : { color: speaker.nameHex }}>{speaker.name}</span>
        </p>
        <p
          className={`mt-0.5 text-sm leading-snug ${
            isParchment ? 'text-[#2B180A]' : 'text-[#FAF2E2]'
          }`}
        >
          &ldquo;{wire.text}&rdquo;
        </p>
      </div>
    </aside>
  );
}

interface RadioChatterOverlayProps {
  chatter: ActiveRadioDisplay;
  isTouchDevice: boolean;
  onDismiss: () => void;
}

export function RadioChatterOverlay({
  chatter,
  isTouchDevice,
  onDismiss,
}: RadioChatterOverlayProps) {
  const speaker = RADIO_SPEAKERS[chatter.line.speaker];
  const mood = resolveRadioPortraitMood(
    chatter.transmissionId,
    chatter.priority,
    chatter.line
  );
  const remainingFrac = Math.max(
    0,
    Math.min(1, 1 - chatter.elapsedSec / Math.max(0.1, chatter.durationSec))
  );

  return (
    <div
      key={chatter.transmissionId}
      role="status"
      aria-live="polite"
      className="pointer-events-none radio-chatter-enter relative w-full max-w-full sm:max-w-[412px] rounded-lg bg-[#111622]/88 backdrop-blur-[3px] border overflow-hidden shadow-lg shadow-black/45"
      style={{ borderColor: `${speaker.borderHex}66` }}
    >
      <div className="flex items-start gap-2.5 px-2.5 py-2 sm:px-3 sm:py-2.5">
        <SpeakerPortrait
          speakerId={chatter.line.speaker}
          mood={mood}
          speaking
          sizeClass="w-10 h-10 sm:w-12 sm:h-12"
        />

        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between gap-2 mb-0.5">
            <div className="flex items-baseline gap-1.5 min-w-0">
              <span
                className="font-display text-[12.5px] sm:text-[13px] font-semibold leading-tight truncate"
                style={{ color: speaker.nameHex }}
              >
                {speaker.name}
              </span>
              <span
                aria-hidden="true"
                className="hidden sm:inline text-[11px] text-[#475569]"
              >
                ·
              </span>
              <span className="hidden sm:inline text-[11px] text-[#9AA5B8] truncate">
                {speaker.role}
              </span>
            </div>

            <div className="flex items-center gap-1.5 shrink-0 text-[11px] font-mono-tabular text-[#9AA5B8]">
              {/* Subtle analog transceiver VU signal bars */}
              <span
                aria-hidden="true"
                className="inline-flex items-end gap-[2px] h-2.5 pr-0.5 opacity-80"
              >
                {[0, 140, 280, 90].map((delayMs, idx) => (
                  <span
                    key={idx}
                    className="radio-vu-bar w-[2px] h-full rounded-[0.5px]"
                    style={{
                      backgroundColor: speaker.borderHex,
                      animationDelay: `${delayMs}ms`,
                    }}
                  />
                ))}
              </span>
              {chatter.totalLines > 1 && (
                <span>
                  {chatter.lineIndex + 1}/{chatter.totalLines}
                </span>
              )}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onDismiss();
                }}
                aria-label="Dismiss radio chatter"
                title={
                  isTouchDevice
                    ? 'Dismiss radio chatter'
                    : 'Dismiss radio chatter (X)'
                }
                className={`pointer-events-auto inline-flex items-center justify-center rounded text-[#CBD5E1] hover:text-[#F4EFE6] hover:bg-white/10 transition-colors cursor-pointer ${
                  isTouchDevice
                    ? 'w-8 h-8 -mr-1.5 -mt-1.5'
                    : 'w-6 h-6 -mr-1 -mt-0.5'
                }`}
              >
                <X className={isTouchDevice ? 'w-4 h-4' : 'w-3.5 h-3.5'} aria-hidden="true" />
              </button>
            </div>
          </div>

          <p className="text-[13px] sm:text-sm leading-snug text-[#FFFBF2]">
            {chatter.line.text}
          </p>
        </div>
      </div>

      {/* Subtle compositor-only reading progress hairline */}
      <div className="w-full h-[2px] bg-[#1E2636]/75 overflow-hidden">
        <div
          className="h-full origin-left transition-transform duration-75 ease-linear"
          style={{
            backgroundColor: speaker.borderHex,
            transform: `scaleX(${remainingFrac})`,
          }}
        />
      </div>
    </div>
  );
}
