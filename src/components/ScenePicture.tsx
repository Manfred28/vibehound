import { useState } from 'react';
import cellarLettersUrl from '../assets/images/scene_cellar_letters_1798450134055.jpg';
import compassDuskUrl from '../assets/images/scene_compass_dusk_1798450131100.jpg';
import squareHoleUrl from '../assets/images/scene_compass_square_hole_1798450135812.jpg';
import kitchenUrl from '../assets/images/scene_ending_kitchen_1798450132951.jpg';
import platformUrl from '../assets/images/scene_ending_platform_1798450128646.jpg';
import type { ScenePictureId } from '../game/story/sceneTypes';

const PICTURE_META: Record<ScenePictureId, { src: string; alt: string; caption: string }> = {
  platform: {
    src: platformUrl,
    alt: 'A small lit wooden platform in the clouds, with old Buster Hound at the brass crank of a huge clockwork music box',
    caption: 'The Platform in the Clouds',
  },
  kitchen: {
    src: kitchenUrl,
    alt: 'A warm kitchen table on Elm Street at night under a crimson lamp, with a blank envelope, a fountain pen, buttered toast, and steaming tea',
    caption: 'Elm Street',
  },
  compass_dusk: {
    src: compassDuskUrl,
    alt: "Barnaby's biplane walnut dash at twilight, where Buster Hound's brass compass needle points straight down toward the floorboards",
    caption: 'The Dusk Run',
  },
  cellar_letters: {
    src: cellarLettersUrl,
    alt: "Odile's wooden cellar box brimming with twine-tied Postage Due letters beside Buster's humming brass compass on a torn sky chart",
    caption: 'Postage Due',
  },
  square_hole: {
    src: squareHoleUrl,
    alt: "Close-up of the underside of Buster's antique brass compass, revealing a worn square clockwork winding hole",
    caption: 'The Back Plate',
  },
};

/** Full-bleed painted 1930s gouache story illustrations displayed above Post dialogue. */
export function ScenePicture({ id }: { id: ScenePictureId }) {
  const [failedId, setFailedId] = useState<ScenePictureId | null>(null);
  const { src, alt, caption } = PICTURE_META[id];
  const failed = failedId === id;

  return (
    <figure className="radio-chatter-enter absolute left-1/2 top-[5%] short:top-2 h-[54%] w-[min(94vw,960px)] short:w-auto short:aspect-video -translate-x-1/2 overflow-hidden rounded-xl border-2 border-[#B88735] bg-[#1A1008] shadow-2xl shadow-black/85">
      {failed ? (
        <div
          role="img"
          aria-label={alt}
          className="flex h-full w-full flex-col items-center justify-center bg-[radial-gradient(circle_at_50%_40%,#4A2E14_0%,#1A1008_78%)] px-6 text-center text-[#EAD8B1]"
        >
          <p className="font-display text-lg font-bold">{caption}</p>
          <p className="mt-1 max-w-md text-xs text-[#CDB994]">{alt}</p>
        </div>
      ) : (
        <img
          src={src}
          alt={alt}
          referrerPolicy="no-referrer"
          onError={() => setFailedId(id)}
          className="h-full w-full object-cover"
        />
      )}
    </figure>
  );
}
