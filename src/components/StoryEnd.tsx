import { useEffect, useRef } from 'react';
import kitchenUrl from '../assets/images/scene_ending_kitchen_1798450132951.jpg';
import { RADIO_SPEAKERS } from '../game/radioChatter';
import type { StoryCredits } from '../game/story/sceneTypes';
import { SpeakerPortrait } from './RadioChatterOverlay';

/** The last page of the story: the kitchen, who takes which watch, and what the player flew. */
export function StoryEnd({ credits, onDone }: { credits: StoryCredits; onDone: () => void }) {
  const doneRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    doneRef.current?.focus({ preventScroll: true });
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      onDone();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onDone]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="The End"
      className="fixed inset-0 z-40 overflow-y-auto hangar-scroll flex bg-[#120A05] p-3 sm:p-8 short:p-2 wh-safe-top wh-safe-bottom select-none"
    >
      <img src={kitchenUrl} alt="" className="fixed inset-0 h-full w-full object-cover" />
      <div className="fixed inset-0 bg-[linear-gradient(180deg,rgba(12,7,3,0.3)_0%,rgba(12,7,3,0.82)_100%)]" />
      <section className="story-end-rise wh-walnut-panel relative m-auto w-full max-w-[760px] rounded-2xl p-5 sm:p-8 short:p-3 text-center text-[#FAF2E2]">
        <h2 className="font-display text-4xl sm:text-6xl short:text-2xl font-bold text-[#F9DE8C]">The End</h2>
        <p className="mt-2 short:mt-1 font-display italic text-base sm:text-xl short:text-sm">
          Buster is home. The music plays on.
        </p>

        <h3 className="mt-5 short:mt-2 border-t border-[#B88735]/35 pt-4 short:pt-2 font-display text-lg short:text-sm font-bold text-[#E8C987]">
          The Lullaby route, daily service
        </h3>
        <ul className="mt-3 short:mt-1.5 grid grid-cols-1 min-[420px]:grid-cols-2 short:grid-cols-4 gap-x-5 gap-y-2.5 short:gap-y-1.5 text-left">
          {credits.watch.map(({ speaker, shift }) => (
            <li key={speaker} className="flex min-w-0 items-center gap-3 short:gap-2">
              <SpeakerPortrait
                speakerId={speaker}
                speaking={false}
                sizeClass="w-12 h-12 sm:w-14 sm:h-14 short:w-9 short:h-9"
              />
              <span className="min-w-0 leading-tight">
                <span
                  className="block font-display text-base short:text-xs font-bold"
                  style={{ color: RADIO_SPEAKERS[speaker].nameHex }}
                >
                  {RADIO_SPEAKERS[speaker].name}
                </span>
                <span className="block text-sm short:text-[11px] text-[#E6D6B4]">{shift}</span>
              </span>
            </li>
          ))}
        </ul>

        <p className="mt-5 short:mt-2 border-t border-[#B88735]/35 pt-4 short:pt-2 text-sm sm:text-base short:text-xs">
          You have flown <b>{credits.runs}</b> {credits.runs === 1 ? 'sortie' : 'sorties'} and won <b>{credits.bosses}</b>{' '}
          boss {credits.bosses === 1 ? 'fight' : 'fights'}. Thank you for flying with the Winghound Post.
        </p>
        <button
          ref={doneRef}
          type="button"
          onClick={onDone}
          className="wh-btn-brass mt-4 short:mt-2 min-h-[44px] px-8 rounded-lg text-base font-bold cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FDE047]"
        >
          Back to the Post
        </button>
      </section>
    </div>
  );
}
