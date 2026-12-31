import { useCallback, useEffect, useRef, useState } from 'react';
import chartRollUrl from '../assets/images/post_chart_unrolling_1798241410396.jpg';
import { soundEngine } from '../game/audio';
import { RADIO_SPEAKERS } from '../game/radioChatter';
import type { PostScene as Scene } from '../game/story/postStory';
import { SpeakerPortrait } from './RadioChatterOverlay';
import { ScenePicture } from './ScenePicture';
import { StoryEnd } from './StoryEnd';
import { BrassCornerRivets } from './TactileChrome';

/** A story scene at the desk. The ending is followed by its closing page. */
export function PostScene({ scene, onDone }: { scene: Scene; onDone: () => void }) {
  const [linesDone, setLinesDone] = useState(false);
  const finishLines = useCallback(() => setLinesDone(true), []);
  if (!scene.credits) return <SceneLines scene={scene} onDone={onDone} />;
  return linesDone ? (
    <StoryEnd credits={scene.credits} onDone={onDone} />
  ) : (
    <SceneLines scene={scene} onDone={finishLines} />
  );
}

/** One line at a time, always skippable, kept in the logbook. */
function SceneLines({ scene, onDone }: { scene: Scene; onDone: () => void }) {
  const [index, setIndex] = useState(0);
  const nextRef = useRef<HTMLButtonElement>(null);
  const line = scene.lines[index];
  const speaker = line.speaker ? RADIO_SPEAKERS[line.speaker] : null;
  const isLast = index + 1 >= scene.lines.length;
  const picture = scene.lines.slice(0, index + 1).filter((l) => l.picture).at(-1)?.picture;
  const showsChart = Boolean(scene.unrollsChart) && line.speaker === null;
  const isLetterLine = Boolean(
    line.via && (line.via.startsWith('A letter') || line.via.startsWith('To Barnaby'))
  );

  useEffect(() => {
    nextRef.current?.focus({ preventScroll: true });
    if (line.soundCue === 'compass_hum') {
      soundEngine.playCompassHum();
    } else if (line.soundCue === 'paper_rustle' || isLetterLine) {
      soundEngine.playPaperRustle();
    }
    if (speaker && !isLetterLine) {
      soundEngine.playRadioChirp(speaker.chirpPitchHz, speaker.chirpVoice);
    }
  }, [index, speaker, line.soundCue, isLetterLine]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onDone();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onDone]);

  const hasStageArt = showsChart || Boolean(picture);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={scene.title}
      className="fixed inset-0 z-40 flex flex-col items-center justify-end gap-3 sm:gap-4 short:gap-2 p-3 sm:p-6 short:p-2.5 bg-[linear-gradient(180deg,rgba(12,7,3,0.48)_0%,rgba(12,7,3,0.84)_100%)] select-none"
    >
      {hasStageArt && (
        <div className="flex-1 min-h-0 w-full max-w-[960px] flex items-center justify-center overflow-hidden">
          {showsChart ? (
            <img
              src={chartRollUrl}
              alt="Five chart sheets rolled out across the desk, most of them torn"
              decoding="sync"
              referrerPolicy="no-referrer"
              className="chart-unroll max-h-full max-w-full object-contain rounded-lg border-2 border-[#B88735] bg-[#1A1008] shadow-2xl shadow-black/80"
            />
          ) : (
            picture && <ScenePicture id={picture} />
          )}
        </div>
      )}
      <section
        className={`radio-chatter-enter relative shrink-0 w-full max-w-[860px] rounded-2xl p-4 sm:p-6 short:p-3 ${
          isLetterLine
            ? 'wh-parchment-card text-[#2B180A] shadow-2xl shadow-black/80'
            : 'wh-walnut-panel'
        }`}
      >
        {isLetterLine && <BrassCornerRivets inset="inset-2" />}

        {/* Quiet chapter header + tabular progress counter */}
        <div
          className={`mb-2.5 short:mb-1.5 pb-2 short:pb-1 flex items-center justify-between gap-4 border-b text-xs ${
            isLetterLine
              ? 'border-[#8A5E22]/35 text-[#7A4A1A]'
              : 'border-[#B88735]/25 text-[#CDB994]'
          }`}
        >
          <span className="font-display font-bold tracking-wide truncate">
            {isLetterLine ? `Winghound Air Mail · ${scene.title}` : scene.title}
          </span>
          <span className="tabular-nums shrink-0 font-semibold">
            {index + 1} / {scene.lines.length}
          </span>
        </div>

        <div className="flex items-start gap-4 sm:gap-6">
          {line.speaker && (
            <SpeakerPortrait
              speakerId={line.speaker}
              mood={line.mood}
              speaking={!isLetterLine}
              sizeClass="w-20 h-20 sm:w-36 sm:h-36 short:w-20 short:h-20"
            />
          )}
          <div key={index} className="radio-chatter-enter min-w-0 flex-1 sm:min-h-[120px] short:min-h-[64px]">
            {speaker && (
              <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                <p
                  className="font-display text-lg sm:text-2xl short:text-base font-bold leading-tight"
                  style={{ color: isLetterLine ? '#6E1D1B' : speaker.nameHex }}
                >
                  {speaker.name}
                </p>
                {isLetterLine && (
                  <span className="font-display text-xs font-bold tracking-wider text-[#8E1724]">
                    POSTAGE DUE
                  </span>
                )}
              </div>
            )}
            {line.via && (
              <p
                className={`text-xs sm:text-sm ${
                  isLetterLine ? 'text-[#6B461B] italic' : 'text-[#CDB994]'
                }`}
              >
                {line.via}
              </p>
            )}
            <p
              aria-live="polite"
              className={`mt-1.5 text-base sm:text-xl short:text-base leading-snug ${
                isLetterLine
                  ? 'font-display italic text-[#2B180A] leading-relaxed'
                  : line.speaker
                    ? 'text-[#FAF2E2]'
                    : 'font-display italic text-[#FAF2E2]'
              }`}
            >
              {isLetterLine ? `“${line.text}”` : line.text}
            </p>
          </div>
        </div>
        <div className="mt-3 short:mt-1.5 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onDone}
            className={`min-h-[44px] px-2 text-sm font-semibold underline underline-offset-4 cursor-pointer ${
              isLetterLine ? 'text-[#6B461B]' : 'text-[#CDB994]'
            }`}
          >
            Skip
          </button>
          <button
            ref={nextRef}
            type="button"
            onClick={() => (isLast ? onDone() : setIndex(index + 1))}
            className="wh-btn-brass min-h-[44px] px-7 rounded-lg text-base font-bold cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FDE047]"
          >
            {isLast && !scene.credits ? 'Done' : 'Next'}
          </button>
        </div>
      </section>
    </div>
  );
}
