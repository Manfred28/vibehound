/**
 * The Living Post: 18 cross-cast Post vignettes and rotating ambient desk remarks.
 *
 * Medallions on the Post left rail reflect everyone currently stationed at or
 * visiting Winghound Post. Clicking a character with an unread vignette opens it
 * in `PostScene` and archives it in the Logbook; otherwise it shows a live
 * ambient remark in Odile's desk area.
 *
 * Canon guardrails:
 * - Before S5/S6 nothing proves Buster is alive today.
 * - Before S9 nobody says Keeper, key, or winding.
 */
import { hasBeaten, isRestored } from '../meta/chartPages';
import type { RadioSpeakerId } from '../radioChatter';
import type { MetaSaveState } from '../types';
import { narrate, played, type PostScene, say } from './sceneTypes';

export type PostCastMemberId =
  | 'barnaby'
  | 'sgt_bruiser'
  | 'pippa_spark'
  | 'dr_mottle'
  | 'tilda_tock'
  | 'rook_calloway'
  | 'nyx_void'
  | 'buster_hound'
  | 'aldous_thrimble'
  | 'vellum_pike';

export interface PostBanterEntry {
  id: string;
  /** Primary medallion(s) that can trigger this vignette. */
  speakers: readonly PostCastMemberId[];
  /** Guest visitor vignette (leaves once Odile handles them). */
  guestVisitor?: PostCastMemberId;
  isAvailable: (meta: MetaSaveState) => boolean;
  scene: PostScene;
}

export const POST_BANTER: readonly PostBanterEntry[] = [
  {
    id: 'banter_01',
    speakers: ['barnaby'],
    isAvailable: (m) => played(m, 'S1'),
    scene: {
      id: 'banter_01',
      title: 'The Spare Goggles',
      beats: [],
      lines: [
        narrate('Odile unlocks the bottom desk drawer and sets a pair of scratched old goggles beside the kettle.'),
        say('barnaby', "Those are Buster's spares. I thought he took them with him."),
        say('odile_fairweather', "Left them on the hook the morning he went south in '20. I kept the lenses clean."),
        say('barnaby', 'You never moved his hook either, did you?'),
        say('odile_fairweather', 'It’s a good hook. Put them in your plane, dear.'),
      ],
    },
  },
  {
    id: 'banter_02',
    speakers: ['aldous_thrimble'],
    guestVisitor: 'aldous_thrimble',
    isAvailable: (m) => hasBeaten(m, 'boss_zeppelin'),
    scene: {
      id: 'banter_02',
      title: 'Act of Wind',
      beats: [],
      lines: [
        narrate('A thin hound in a pressed tweed coat lays three forms on Odile’s desk.'),
        say('aldous_thrimble', 'Good morning. Cloudline Underwriters. I am here about the Baron von Whiskers. Three holes in his airship and one burnt flag.'),
        say('barnaby', 'He shot first, Mr. Thrimble.'),
        say('aldous_thrimble', 'Quite so, quite so. Still, I need the Post to write down an official cause.'),
        narrate('Odile picks up her biggest stamp and brings it down on all three pages.'),
        say('odile_fairweather', '"Act of Wind." Mind the step on your way out, Aldous.'),
      ],
    },
  },
  {
    id: 'banter_03',
    speakers: ['sgt_bruiser'],
    isAvailable: (m) => isRestored(m, 'P08'),
    scene: {
      id: 'banter_03',
      title: 'Left Flank in a Gale',
      beats: [],
      lines: [
        narrate('Sgt. Bruiser plucks a wire on the wing of Barnaby’s plane and listens to the hum.'),
        say('sgt_bruiser', 'Bit loose on the left. Your uncle liked his the exact same way.'),
        say('barnaby', 'You used to fly with him, didn’t you, Sarge?'),
        say('sgt_bruiser', "Worst storm I ever flew in. My teeth were rattling, and he was humming the whole way."),
        say('barnaby', 'Sounds like Buster. Never noticed the weather until his scarf blew off.'),
      ],
    },
  },
  {
    id: 'banter_04',
    speakers: ['sgt_bruiser'],
    isAvailable: (m) => Boolean(m.flightLogs.C5?.delivered),
    scene: {
      id: 'banter_04',
      title: 'The Enamel Mug',
      beats: [],
      lines: [
        narrate('Odile slides a chipped blue enamel mug across the counter without looking up from her ledger.'),
        say('sgt_bruiser', '...Still got the dent from when I dropped it.'),
        say('odile_fairweather', 'Six years on the top shelf, Sergeant. Nobody else takes their tea that strong.'),
        say('sgt_bruiser', 'Good mug. Hard to replace.'),
        say('odile_fairweather', 'Quite. Drink it while it is hot.'),
      ],
    },
  },
  {
    id: 'banter_05',
    speakers: ['pippa_spark'],
    isAvailable: (m) => isRestored(m, 'P31'),
    scene: {
      id: 'banter_05',
      title: 'Hands Off the Dash',
      beats: [],
      lines: [
        narrate('There is a loud blue spark in Barnaby’s cockpit. Pippa’s boots are sticking out of it.'),
        say('barnaby', 'Pippa! What are you doing to my plane?!'),
        say('pippa_spark', 'Just a little extra spark! It’ll start twice as fast if I put this right next to the—'),
        say('barnaby', "That's Buster's compass! Put a magnet near that and I'll fly into a barn!"),
        say('pippa_spark', 'Relax, boss! It’s perfectly safe. Mostly.'),
      ],
    },
  },
  {
    id: 'banter_06',
    speakers: ['pippa_spark', 'sgt_bruiser'],
    isAvailable: (m) => isRestored(m, 'P08') && isRestored(m, 'P31'),
    scene: {
      id: 'banter_06',
      title: 'A Biscuit on the Loop',
      beats: [],
      lines: [
        say('sgt_bruiser', 'Your bolts are half as thick as they should be, Spark. One big storm and those wings come off.'),
        say('pippa_spark', "Light plane, fast plane! The storm has to catch me first, Sarge!"),
        say('sgt_bruiser', 'Speed does not stop flak.'),
        say('pippa_spark', "Bet you Odile's last ginger biscuit I can fly round you twice before you’re off the ground!"),
        say('sgt_bruiser', 'You are on. I like ginger.'),
      ],
    },
  },
  {
    id: 'banter_07',
    speakers: ['rook_calloway'],
    isAvailable: (m) => played(m, 'S5'),
    scene: {
      id: 'banter_07',
      title: 'Clean Hands at the Table',
      beats: [],
      lines: [
        narrate('Rook Calloway leans in the doorway of the Post, flicking through a small black book.'),
        say('barnaby', 'You hauled crates down into the dark for Buster for three years, Rook. What did he pay you with?'),
        say('rook_calloway', 'Stamps, mostly. And I gave him a discount, before you ask.'),
        say('barnaby', 'You gave a discount? You?'),
        say('rook_calloway', "Your uncle was the only hound in my back room who never cheated. That’s worth ten percent."),
      ],
    },
  },
  {
    id: 'banter_08',
    speakers: ['rook_calloway', 'pippa_spark'],
    isAvailable: (m) => played(m, 'S5') && isRestored(m, 'P31'),
    scene: {
      id: 'banter_08',
      title: 'The Ridge Express Odds',
      beats: [],
      lines: [
        say('pippa_spark', 'Still sore about me beating your fastest pilot in the Ridge Express race, Calloway?'),
        say('rook_calloway', 'Sore? Kid, that race paid for a new roof on my hangar.'),
        say('pippa_spark', 'Wait, you bet against your own pilot?!'),
        say('rook_calloway', 'Everybody bet on my pilot. I put my money on the loud little one with the blue sparks.'),
        say('pippa_spark', '...I want a cut of that roof.'),
      ],
    },
  },
  {
    id: 'banter_09',
    speakers: ['vellum_pike'],
    guestVisitor: 'vellum_pike',
    isAvailable: (m) => hasBeaten(m, 'boss_vault_king'),
    scene: {
      id: 'banter_09',
      title: 'Overdue Postage',
      beats: [],
      lines: [
        narrate('A clerk from the Sky-Treasury unrolls a very long bill across Odile’s counter.'),
        say('vellum_pike', 'Madame Fairweather. This is the bill for the damage to the Treasury. Page one: holes.'),
        say('odile_fairweather', 'Do sit down, Mr. Pike. Have a biscuit.'),
        narrate('Odile opens her red account book and taps a page from three winters ago.'),
        say('odile_fairweather', 'The Treasury has not paid for its stamps since November 1929. Shall we see who owes whom?'),
        say('vellum_pike', '...I shall have to get back to you. Good day.'),
      ],
    },
  },
  {
    id: 'banter_10',
    speakers: ['dr_mottle'],
    isAvailable: (m) => isRestored(m, 'P33'),
    scene: {
      id: 'banter_10',
      title: 'Bronze on the Tail',
      beats: [],
      lines: [
        narrate('Dr. Mottle scrapes a pinch of pale dust off the tail of Barnaby’s plane.'),
        say('barnaby', 'That’s just soot, Doc.'),
        say('dr_mottle', 'Not soot, my boy. Bronze dust, and very fine. It is what they make church bells from.'),
        say('barnaby', 'On my plane? From down there?'),
        say('dr_mottle', 'From down there. Whatever is under those clouds, somebody built it to last a hundred years.'),
      ],
    },
  },
  {
    id: 'banter_11',
    speakers: ['dr_mottle', 'pippa_spark'],
    isAvailable: (m) => isRestored(m, 'P33') && isRestored(m, 'P31'),
    scene: {
      id: 'banter_11',
      title: 'Confiscated at the Desk',
      beats: [],
      lines: [
        say('dr_mottle', 'Hold the bottle quite steady, Miss Spark. Just a small spark, and we shall see what happens.'),
        say('pippa_spark', 'Say when, Doc! I’m ready—'),
        narrate('Odile reaches between them and takes away the bottle with one paw and the battery with the other.'),
        say('odile_fairweather', 'Not over my desk. Take that outside, both of you.'),
        say('dr_mottle', 'Quite right, Madame Fairweather. My apologies to the desk.'),
      ],
    },
  },
  {
    id: 'banter_12',
    speakers: ['dr_mottle'],
    isAvailable: (m) => played(m, 'S7') && isRestored(m, 'P33'),
    scene: {
      id: 'banter_12',
      title: "The Post Bell's Pitch",
      beats: [],
      lines: [
        say('dr_mottle', 'Odile—may I tap the bell by your door? Just once, with a pencil.'),
        say('odile_fairweather', 'If you dent it, Doctor, you are buying the next one.'),
        narrate(
          "The bell gives a quiet, clear ring. Mottle holds Buster's compass close to it, and both hum together.",
          undefined,
          'compass_hum'
        ),
        say('dr_mottle', "The same bronze. The same note. Wherever Buster went, he went there with a good ear."),
        say('odile_fairweather', 'He had a stubborn head, Doctor. The ear just got him into trouble.'),
      ],
    },
  },
  {
    id: 'banter_13',
    speakers: ['nyx_void'],
    isAvailable: (m) => played(m, 'S8'),
    scene: {
      id: 'banter_13',
      title: 'A Cup Without a Word',
      beats: [],
      lines: [
        narrate('Nyx stands at the far corner of the chart table, leather gloves still on, staring at the map.'),
        narrate('Barnaby sets a chipped mug of black tea beside her elbow and steps back to his own side of the map.'),
        say('nyx_void', 'Still no sugar, Hound?'),
        say('barnaby', 'You never took it in ’28. Figured the dark didn’t give you a sweet tooth.'),
        say('nyx_void', '...No. It didn’t. Thank you, Barnaby.'),
      ],
    },
  },
  {
    id: 'banter_14',
    speakers: ['nyx_void', 'dr_mottle'],
    isAvailable: (m) => played(m, 'S8') && isRestored(m, 'P33'),
    scene: {
      id: 'banter_14',
      title: 'The Notes in the Drawer',
      beats: [],
      lines: [
        say('dr_mottle', 'Still sitting in the dark, Baroness? Terrible for the eyes.'),
        say('nyx_void', 'You left your notes in my drawer when you quit, Mottle.'),
        say('dr_mottle', 'An oversight, I assure you.'),
        say('nyx_void', 'They were the only reason I found my way down there. I never thanked you.'),
        say('dr_mottle', 'You just did, my dear.'),
      ],
    },
  },
  {
    id: 'banter_15',
    speakers: ['nyx_void', 'rook_calloway'],
    isAvailable: (m) => played(m, 'S8') && played(m, 'S5'),
    scene: {
      id: 'banter_15',
      title: 'The Bearing-Lamp',
      beats: [],
      lines: [
        say('rook_calloway', 'Never thought I’d share a doorstep with the Eclipse Cartographer without somebody shooting.'),
        say('nyx_void', 'Never thought I’d stand in Winghound Post next to a smuggler with muddy boots.'),
        say('rook_calloway', 'Hey, I wiped them. Mostly.'),
        say('nyx_void', 'You still owe me a lamp, Calloway. Don’t think I forgot.'),
      ],
    },
  },
  {
    id: 'banter_16',
    speakers: ['buster_hound'],
    isAvailable: (m) => played(m, 'S11'),
    scene: {
      id: 'banter_16',
      title: 'Better Than I Did',
      beats: [],
      lines: [
        narrate('Buster Hound leans over Odile’s biscuit tin with a mug in one paw, looking out through the hangar doors at Barnaby’s plane.'),
        say('buster_hound', 'Look what you’ve done to her guns, Barnaby. I never taught you that.'),
        say('barnaby', 'Picked it up along the way, Uncle. I had good help.'),
        say('buster_hound', 'She’s better than I ever got her, in twenty years.'),
        say('odile_fairweather', 'Do not let it go to his head, Buster. Somebody still has to sweep the hangar.'),
        say('buster_hound', 'Fair enough. Pass the tin, Odile—I missed your ginger snaps.'),
      ],
    },
  },
  {
    id: 'banter_17',
    speakers: ['tilda_tock'],
    isAvailable: (m) => isRestored(m, 'P36'),
    scene: {
      id: 'banter_17',
      title: 'The Clock Over the Desk',
      beats: [],
      lines: [
        narrate('Tilda Tock stands on two mail crates and opens the clock over Odile’s desk.'),
        say('tilda_tock', 'This has been eleven minutes slow for years. I can put it right in a moment.'),
        say('odile_fairweather', 'Leave it, please. Buster set it. He liked to be told he was early.'),
        narrate('Tilda closes the little glass door again, very gently.'),
        say('tilda_tock', 'Then it is not slow. It is his.'),
      ],
    },
  },
  {
    id: 'banter_18',
    speakers: ['tilda_tock', 'pippa_spark'],
    isAvailable: (m) => isRestored(m, 'P36') && isRestored(m, 'P31'),
    scene: {
      id: 'banter_18',
      title: 'Once Round the Hangar',
      beats: [],
      lines: [
        say('pippa_spark', 'Race you round the hangar, Tilda! Loser washes both planes!'),
        say('tilda_tock', 'You go on ahead. I will be along.'),
        narrate('There is a small pop behind the hangar, and then a great deal of soap.'),
        say('pippa_spark', 'You put a mine full of SOAP on the corner?!'),
        say('tilda_tock', 'You did say the loser washes the planes. Yours is nearly done.'),
      ],
    },
  },
];

const BANTER_BY_ID = new Map(POST_BANTER.map((b) => [b.id, b]));

export function getBanterScene(id: string): PostScene | undefined {
  return BANTER_BY_ID.get(id)?.scene;
}

export function getSeenBanterScenes(meta: MetaSaveState): PostScene[] {
  return meta.seenBanterIds
    .map((id) => BANTER_BY_ID.get(id)?.scene)
    .filter((s): s is PostScene => Boolean(s));
}

export interface PresentCastMember {
  speakerId: PostCastMemberId;
  shortLabel: string;
  /** First unread banter vignette for this character, if any. */
  unreadBanter: PostBanterEntry | null;
  /** True when the character is only visiting for a one-shot guest vignette. */
  isGuestVisitor: boolean;
}

const SHORT_LABELS: Record<PostCastMemberId, string> = {
  barnaby: 'Barnaby',
  sgt_bruiser: 'Bruiser',
  pippa_spark: 'Pippa',
  dr_mottle: 'Mottle',
  tilda_tock: 'Tilda',
  rook_calloway: 'Rook',
  nyx_void: 'Nyx',
  buster_hound: 'Buster',
  aldous_thrimble: 'Thrimble',
  vellum_pike: 'Pike',
};

export function getUnreadBanterFor(
  meta: MetaSaveState,
  speakerId: PostCastMemberId
): PostBanterEntry | null {
  return (
    POST_BANTER.find(
      (b) =>
        b.speakers.includes(speakerId) &&
        !meta.seenBanterIds.includes(b.id) &&
        b.isAvailable(meta)
    ) ?? null
  );
}

/** Everyone currently stationed at or visiting Winghound Post. */
export function getPresentPostCast(meta: MetaSaveState): PresentCastMember[] {
  const members: PostCastMemberId[] = ['barnaby'];
  if (isRestored(meta, 'P08')) members.push('sgt_bruiser');
  if (isRestored(meta, 'P31')) members.push('pippa_spark');
  if (isRestored(meta, 'P33')) members.push('dr_mottle');
  if (isRestored(meta, 'P36')) members.push('tilda_tock');
  if (played(meta, 'S5')) members.push('rook_calloway');
  if (played(meta, 'S8')) members.push('nyx_void');
  if (played(meta, 'S11')) members.push('buster_hound');

  const guests: PostCastMemberId[] = ['aldous_thrimble', 'vellum_pike'];
  for (const guest of guests) {
    if (getUnreadBanterFor(meta, guest)) {
      members.push(guest);
    }
  }

  return members.map((speakerId) => ({
    speakerId,
    shortLabel: SHORT_LABELS[speakerId],
    unreadBanter: getUnreadBanterFor(meta, speakerId),
    isGuestVisitor: speakerId === 'aldous_thrimble' || speakerId === 'vellum_pike',
  }));
}

/** Rotating ambient desk remarks when a medallion has no unread vignette. */
const AMBIENT_DESK_REMARKS: Record<PostCastMemberId, readonly string[]> = {
  barnaby: [
    'Barnaby taps the compass glass. "Still pointing down, Odile. Ready when you are."',
    'Barnaby wipes his paws on a rag. "Checked the plane twice. Nothing’s rattling that shouldn’t rattle."',
    'Barnaby eyes the kettle. "One more cup, then I’m off."',
  ],
  sgt_bruiser: [
    'Sgt. Bruiser polishes a shell. "Plane’s ready. Guns are ready. Just point me at them."',
    'Sgt. Bruiser looks out of the window. "Wind’s picking up. Good day for a heavy plane."',
    'Sgt. Bruiser nods toward the chart. "Simple plan. Go there. Win. Come back."',
  ],
  pippa_spark: [
    'Pippa flicks a copper coil between her fingers. "Just say the word—I’ll beat the cloud cover there and back!"',
    'Pippa adjusts her goggles. "I made her even lighter! Don’t ask which bits I took off."',
    'Pippa grins from the hangar step. "If anybody sees a spare fuse, it’s probably mine."',
  ],
  dr_mottle: [
    'Dr. Mottle corks a pale green phial. "No wind today. Splendid weather for acid."',
    'Dr. Mottle adjusts his spectacles over the chart. "Fascinating things down there. Do bring me some."',
    'Dr. Mottle tips his hat politely. "I have left the dangerous bottles outside."',
  ],
  tilda_tock: [
    'Tilda Tock holds a pocket watch to one long ear. "Nearly. Give it a minute."',
    'Tilda lines up six tiny screws by size. "Please do not sneeze."',
    'Tilda pats a round brass case on her lap. "This one is only an egg timer. I think."',
  ],
  rook_calloway: [
    'Rook shuffles a worn deck by the doorway. "It’s quiet out there today. Too quiet, if you ask me."',
    'Rook tucks a chalk stub behind his ear. "If you need a way round the guards, you know who to ask."',
    'Rook smirks. "Relax, Odile—I’m not selling anything on your porch."',
  ],
  nyx_void: [
    'Nyx draws a line across the map. "Watch yourself down there. The dark moves around."',
    'Nyx glances at the compass. "Steady needle. That’s a better sign than we had last winter."',
    'Nyx taps the map. "I marked the bad spots. Stay away from them."',
  ],
  buster_hound: [
    'Buster taps his mug against the biscuit tin. "She’s in tune today, Barnaby. Hear that?"',
    'Buster grins over the open chart. "Never thought I’d see every sheet flat on Odile’s desk again."',
    'Buster pats the nose of the plane. "Take good care of her, kid. And don’t forget a scarf."',
  ],
  aldous_thrimble: [
    'Aldous Thrimble straightens his ledger. "If you must blow things up, please fill in the form."',
  ],
  vellum_pike: [
    'Vellum Pike adjusts his silver spectacles. "The Sky-Treasury never forgets a bill."',
  ],
};

export function getAmbientDeskRemark(speakerId: PostCastMemberId, clickIndex: number): string {
  const pool = AMBIENT_DESK_REMARKS[speakerId];
  return pool[Math.abs(clickIndex) % pool.length];
}

export function isPostBanterSpeaker(id: RadioSpeakerId): id is PostCastMemberId {
  return id in SHORT_LABELS;
}
