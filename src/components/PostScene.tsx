import { useEffect, useRef, useState } from 'react';
import chartRollUrl from '../assets/images/post_chart_unrolling_1798250000000.jpg';
import { soundEngine } from '../game/audio';
import { RADIO_SPEAKERS } from '../game/radioChatter';
import type { PostScene as Scene } from '../game/story/postStory';
import { ScenePicture } from './ScenePicture';
import { SpeakerPortrait } from './RadioChatterOverlay';

/** A story scene at the desk. One line at a time, always skippable, kept in the logbook. */
export function PostScene({ scene, onDone }: { scene: Scene; onDone: () => void }) {
  const [index, setIndex] = useState(0);
  const nextRef = useRef<HTMLButtonElement>(null);
  const line = scene.lines[index];
  const speaker = line.speaker ? RADIO_SPEAKERS[line.speaker] : null;
  const isLast = index + 1 >= scene.lines.length;
  const picture = scene.lines.slice(0, index + 1).filter((l) => l.picture).at(-1)?.picture;
  const showsChart = Boolean(scene.unrollsChart) && line.speaker === null;

  useEffect(() => {
    nextRef.current?.focus({ preventScroll: true });
    if (speaker) soundEngine.playRadioChirp(speaker.chirpPitchHz, speaker.chirpVoice);
  }, [index, speaker]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={scene.title}
      className="fixed inset-0 z-40 flex items-end justify-center p-3 sm:p-8 short:p-3 bg-[linear-gradient(180deg,rgba(12,7,3,0.35)_0%,rgba(12,7,3,0.8)_100%)] select-none"
    >
      {showsChart && (
        <img
          src={chartRollUrl}
          alt="Five chart sheets rolled out across the desk, most of them torn"
          className="chart-unroll absolute left-1/2 top-[6%] h-[62%] max-w-[94vw] -translate-x-1/2 object-cover rounded-lg border-2 border-[#B88735] shadow-2xl shadow-black/80"
        />
      )}
      {picture && <ScenePicture id={picture} />}
      <section
        key={index}
        className="radio-chatter-enter relative wh-walnut-panel w-full max-w-[860px] rounded-2xl p-4 sm:p-6 short:p-3"
      >
        <div className="flex items-start gap-4 sm:gap-6">
          {line.speaker && (
            <SpeakerPortrait
              speakerId={line.speaker}
              speaking
              sizeClass="w-20 h-20 sm:w-40 sm:h-40 short:w-20 short:h-20"
            />
          )}
          <div className="min-w-0 flex-1 sm:min-h-[160px] short:min-h-[80px]">
            {speaker && (
              <p className="font-display text-lg sm:text-2xl short:text-base font-bold leading-tight" style={{ color: speaker.nameHex }}>
                {speaker.name}
              </p>
            )}
            {line.via && <p className="text-xs sm:text-sm text-[#CDB994]">{line.via}</p>}
            <p
              aria-live="polite"
              className={`mt-1.5 text-base sm:text-xl short:text-base leading-snug text-[#FAF2E2] ${
                line.speaker ? '' : 'font-display italic'
              }`}
            >
              {line.text}
            </p>
          </div>
        </div>
        <div className="mt-3 short:mt-1.5 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onDone}
            className="min-h-[44px] px-2 text-sm font-semibold text-[#CDB994] underline underline-offset-4 cursor-pointer"
          >
            Skip
          </button>
          <button
            ref={nextRef}
            type="button"
            onClick={() => (isLast ? onDone() : setIndex(index + 1))}
            className="wh-btn-brass min-h-[44px] px-7 rounded-lg text-base font-bold cursor-pointer"
          >
            {isLast ? 'Done' : 'Next'}
          </button>
        </div>
      </section>
    </div>
  );
}
