/**
 * In-run hub flavour: pilot-aware Gilded Baron greetings, story-beat Bazaar rumors,
 * and pilot × act Field Hangar bench notes.
 */
import type { StarterPlaneId } from '../types';

const BARON_PILOT_GREETINGS: Record<StarterPlaneId, readonly string[]> = {
  terrier: [
    'Ah, young Hound! Still chasing brass scraps down the dark?',
    'A Hound with coin in his pocket! Touch nothing you cannot pay for.',
    'Fresh stock, Barnaby. Only slightly shot at.',
  ],
  broadhead: [
    'Sergeant! The best second-hand guns in the sky, and no forms to fill in.',
    'An armoured customer! Mind my floorboards, Sergeant, they are varnished.',
    'Heavy brass for a heavy plane. Step right up, Bruiser.',
  ],
  swift: [
    'Quick hands, quick scrip! Don’t touch anything until you’ve paid, Miss Spark.',
    'Slow down, Pippa! Take a look at my finest wares.',
    'Careful with those sparks near my velvet, Miss Spark!',
  ],
  moth: [
    'Doctor! Keep the lids on your bottles and we shall get along splendidly.',
    'Ah, the doctor! It is all real gold, I promise. Please put the acid away.',
    'Fresh stock, Dr. Mottle. None of it dissolves on contact, I assure you.',
  ],
  dachshund: [
    'Miss Tock! My shop clock stopped in March. I do not suppose you would look at it for free?',
    'Take your time, Miss Tock. You always do.',
    'No ticking parcels on the counter, please. We talked about this.',
  ],
};

export function getBaronGreeting(planeId: StarterPlaneId, turn: number): string {
  const pool = BARON_PILOT_GREETINGS[planeId] ?? BARON_PILOT_GREETINGS.terrier;
  return pool[Math.abs(turn) % pool.length];
}

/**
 * A single quiet rumor tied to the player's latest story milestone.
 * Respects hard canon boundaries: no Buster-alive proof before S5/S6,
 * no Keeper/key/winding before S9.
 */
export function getBaronRumor(playedBeats: readonly string[]): string {
  const has = (b: string) => playedBeats.includes(b);
  if (has('S11')) {
    return 'Word is Buster Hound is back at your Post. Tell him he still owes me money from 1927!';
  }
  if (has('S9')) {
    return 'Even my shop bell is out of tune this week. Whoever is down there could use some help.';
  }
  if (has('S8')) {
    return 'Something moved down below last night. It rattled every bottle on my shelf. Even Nyx’s scouts are nervous.';
  }
  if (has('S7')) {
    return 'The oddest thing. Every relic in my back room started humming at once last Tuesday.';
  }
  if (has('S5') || has('S6')) {
    return 'I hear the Sky-Treasury is holding a parcel with your uncle’s name on it.';
  }
  if (has('S3') || has('S4')) {
    return 'No silk from the Cinder Caverns this week. Lady Arachne is in a mood.';
  }
  if (has('S2') || has('S2b')) {
    return 'Master Vulcan has a secret customer, I hear. One who pays in stamps.';
  }
  return 'Baron von Whiskers put his toll up again. He must want a new flag.';
}

const HANGAR_BENCH_NOTES: Record<StarterPlaneId, Record<1 | 2 | 3, string>> = {
  terrier: {
    1: 'Barnaby: "Nice quiet evening. Good place to fix a thing or two."',
    2: 'Barnaby: "Ash in the engine already. Let’s fix what we can before it gets hotter."',
    3: 'Barnaby: "Buster’s compass won’t keep still. One job, then back into the dark."',
  },
  broadhead: {
    1: 'Sgt. Bruiser: "Patch the plane or fix the guns. Then we go."',
    2: 'Sgt. Bruiser: "This soot gets into everything. Give the guns a proper clean."',
    3: 'Sgt. Bruiser: "Last stop before the worst of it. Check everything."',
  },
  swift: {
    1: 'Pippa Spark: "Ooh, tools! Bet I can finish before the kettle boils."',
    2: 'Pippa Spark: "Ow! Hot! Everything in here is hot!"',
    3: 'Pippa Spark: "My spanner’s frozen! Quick fix, then let’s go!"',
  },
  moth: {
    1: 'Dr. Mottle: "What a tidy workshop. Let us improve one thing before we go."',
    2: 'Dr. Mottle: "Rather warm in here. Do mind my bottles."',
    3: 'Dr. Mottle: "So quiet down here. Ideal for careful work."',
  },
  dachshund: {
    1: 'Tilda Tock: "Good light, sharp files. Let me fix one thing properly."',
    2: 'Tilda Tock: "Hot metal grows a little. I will leave the screws loose."',
    3: 'Tilda Tock: "Hush a moment. Something down here is ticking, and it is not mine."',
  },
};

export function getHangarBenchNote(planeId: StarterPlaneId, act: 1 | 2 | 3): string {
  return HANGAR_BENCH_NOTES[planeId]?.[act] ?? HANGAR_BENCH_NOTES.terrier[act];
}
