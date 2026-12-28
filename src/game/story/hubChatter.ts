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
    'Sergeant! Finest surplus ordnance in the sky—no quartermaster forms required.',
    'An armoured customer! Mind my floorboards, Sergeant, they are varnished.',
    'Heavy brass for a heavy plane. Step right up, Bruiser.',
  ],
  swift: [
    'Quick hands, quick scrip! Don’t touch the brass coils until you’ve paid, Miss Spark.',
    'The Ridge Express! Slow down long enough to browse my finest wares, Pippa.',
    'Careful with the static near my display velvet, Miss Spark!',
  ],
  moth: [
    'Doctor! Keep your stoppers corked near my display cloth and we shall trade splendidly.',
    'Ah, the esteemed assayer! Guaranteed twenty-two karat—please put the dropper away.',
    'Fresh stock, Dr. Mottle. None of it dissolves on contact, I assure you.',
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
    return 'Word is Buster Hound is back at your Post. Tell him he still owes me for a 1927 compass hinge!';
  }
  if (has('S9')) {
    return 'Even my display bells are ringing flat this week. Whoever keeps the bottom of the sky is overdue for relief.';
  }
  if (has('S8')) {
    return 'The deep current shifted last night—rattled every bottle on my shelf. Even Nyx’s scouts are flying nervous.';
  }
  if (has('S7')) {
    return 'Oddest thing—every antique relic in my back crate started humming in unison last Tuesday.';
  }
  if (has('S5') || has('S6')) {
    return 'Heard the Sky-Treasury stamped a requisition for your uncle’s old freight line. Brass rivets are up ten percent.';
  }
  if (has('S3') || has('S4')) {
    return 'Silk shipments from the Cinder Caverns dried up overnight. Lady Arachne is in a mood.';
  }
  if (has('S2') || has('S2b')) {
    return 'Master Vulcan’s furnaces have been running hotter than usual—custom brass work, hush-hush, paid in stamps.';
  }
  return 'Customs buoys are thick along the dusk shelf tonight. Whiskers must be short on pennant lacquer.';
}

const HANGAR_BENCH_NOTES: Record<StarterPlaneId, Record<1 | 2 | 3, string>> = {
  terrier: {
    1: 'Barnaby: "Oil’s still warm and the twilight draft is mild. Good place to tighten a bolt."',
    2: 'Barnaby: "Ash in the intakes already. Patch what’s loose before the heat gets worse."',
    3: 'Barnaby: "Buster’s compass is vibrating on the bench. One clean job, then back into the dark."',
  },
  broadhead: {
    1: 'Sgt. Bruiser: "Quiet apron, dry tools. Patch the hull or tune the guns—don’t linger."',
    2: 'Sgt. Bruiser: "Foundry soot gums up a firing pin quick. Give the barrel a proper look."',
    3: 'Sgt. Bruiser: "Thin air down at the bottom. Check every rivet before we roll out."',
  },
  swift: {
    1: 'Pippa Spark: "Ooh, clean bench! Bet I can tune a coil and still beat the kettle."',
    2: 'Pippa Spark: "Everything down here conducts heat—keep the insulated pliers handy!"',
    3: 'Pippa Spark: "Cold enough to frost my spanners. Fast tune-up, faster launch!"',
  },
  moth: {
    1: 'Dr. Mottle: "A tidy field bench. Let us make one measured improvement before departure."',
    2: 'Dr. Mottle: "Elevated ambient heat—mind the glass stoppers while we refit the rack."',
    3: 'Dr. Mottle: "Remarkable stillness down here. Ideal for calibrating a delicate chamber."',
  },
};

export function getHangarBenchNote(planeId: StarterPlaneId, act: 1 | 2 | 3): string {
  return HANGAR_BENCH_NOTES[planeId]?.[act] ?? HANGAR_BENCH_NOTES.terrier[act];
}
