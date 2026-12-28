/**
 * The Living Post: 16 cross-cast Post vignettes and rotating ambient desk remarks.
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
        narrate('Odile unlocks the bottom desk drawer and sets a pair of salt-scuffed brass goggles beside the kettle.'),
        say('barnaby', "Those are Buster's spares. Thought he packed them for the winter run."),
        say('odile_fairweather', "Left them on the hook the morning he went south in '20. I kept the lenses clean."),
        say('barnaby', 'You never moved his hook either, did you?'),
        say('odile_fairweather', 'Good brass hook. Shame to waste it. Put them on your dash, dear.'),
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
        narrate('A thin hound in a pressed tweed coat sets three cream-coloured forms squarely on Odile’s blotter.'),
        say('aldous_thrimble', 'Good morning. Cloudline Underwriters. Regarding one Baron von Whiskers—three punctured lift-cells and a scorched pennant.'),
        say('barnaby', 'He opened his gun ports first, Mr. Thrimble. Ask the customs buoys.'),
        say('aldous_thrimble', 'Quite so, quite so. Still, our policy requires an official Post classification for the loss.'),
        narrate('Odile inks her heaviest rubber stamp and brings it down across all three pages.'),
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
        narrate('Sgt. Bruiser plucks the upper bracing wire on Barnaby’s Terrier and listens to the hum.'),
        say('sgt_bruiser', 'Half a turn loose on the port strut. Your uncle ran his the exact same way.'),
        say('barnaby', 'You flew his wing before the Derby, didn’t you, Sarge?'),
        say('sgt_bruiser', "Thirty-knot crosswind over the chalk ridge. He kept humming the whole climb while my rudder shook my teeth loose."),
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
        say('sgt_bruiser', '...Still got the dent on the rim from the cargo ramp.'),
        say('odile_fairweather', 'Six years on the top shelf, Sergeant. Nobody else takes their tea strong enough to float a rivet.'),
        say('sgt_bruiser', 'Good tin. Hard to replace.'),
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
        narrate('A sharp blue crack pops from Barnaby’s cockpit, followed by Pippa’s boots kicking happily over the coaming.'),
        say('barnaby', 'Pippa! What are you soldering onto my instrument panel?!'),
        say('pippa_spark', 'Just a little jump-coil! Gives your ignition an extra kick if you bridge it right next to the—'),
        say('barnaby', "That's Buster's compass! Put a magnet near that housing and I'll be flying upside-down into a barn!"),
        say('pippa_spark', 'Relax, boss! I insulated the bracket. Mostly.'),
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
        say('sgt_bruiser', 'Your spar bolts are half the thickness of regulation, Spark. One heavy gale and those wings clap shut.'),
        say('pippa_spark', "Light frame means I don't sit around waiting for the gale to catch me, Sarge!"),
        say('sgt_bruiser', 'Speed does not stop flak.'),
        say('pippa_spark', "Bet you Odile's last ginger biscuit I can loop your broadhead twice before your flaps drop!"),
        say('sgt_bruiser', 'You are on. Bring your own pliers when you lose.'),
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
        narrate('Rook Calloway leans against the Post doorframe, thumbing a chalk-dusted freight book.'),
        say('barnaby', 'You hauled crates down into the dark for Buster for three years, Rook. What did he pay you with?'),
        say('rook_calloway', 'Postmarks, mostly. And half-price freight, before you ask.'),
        say('barnaby', 'You gave a discount? You?'),
        say('rook_calloway', "Your uncle was the only hound in the back room who never palmed a card. Worth knocking ten percent off the haul."),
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
        say('pippa_spark', 'Still sore about me beating your fastest runner on the Ridge Express, Calloway?'),
        say('rook_calloway', 'Sore? Kid, that race paid for a new roof on my hangar.'),
        say('pippa_spark', 'Wait—you had money on your own runner!'),
        say('rook_calloway', 'My runner was favourite at three to one. I put my purse on the loud little swift with the blue sparks.'),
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
        narrate('A silver-spectacled clerk from the Sky-Treasury unrolls a stiff gilt invoice across Odile’s counter.'),
        say('vellum_pike', 'Madame Fairweather. Itemised damages to the Sovereign Bullion Rail: one perforated chute and four bent abacus rods.'),
        say('odile_fairweather', 'Do sit down, Mr. Pike. Have a biscuit.'),
        narrate('Odile opens her red account ledger and taps a yellowed column from three winters ago.'),
        say('odile_fairweather', 'Once you settle the Treasury’s overdue air-mail stamps from November 1929, we shall compare totals.'),
        say('vellum_pike', '...I shall take the matter under advisement. Good day.'),
      ],
    },
  },
  {
    id: 'banter_10',
    speakers: ['dr_mottle'],
    isAvailable: (m) => isRestored(m, 'P33'),
    scene: {
      id: 'banter_10',
      title: 'Bronze on the Rudder',
      beats: [],
      lines: [
        narrate('Dr. Mottle scrapes a pinch of pale dust off Barnaby’s tailplane into a clean paper fold.'),
        say('barnaby', 'Careful, Doc—that’s just furnace soot from the middle clouds.'),
        say('dr_mottle', 'Not soot, my boy. Tin-rich bronze filings, milled to a tolerance I have only seen in cathedral bells.'),
        say('barnaby', 'On my rudder? From down there?'),
        say('dr_mottle', 'Remarkably pure alloy. Whatever sits beneath those cloud layers, someone cast it to last a century.'),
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
        say('dr_mottle', 'Hold the flask quite steady, Miss Spark—just a modest arc across the stopper should confirm the conductivity.'),
        say('pippa_spark', 'Say when, Doc! I’ve got the battery clips ready—'),
        narrate('Odile reaches smoothly between them, plucks the green flask in her left hand and the copper clip in her right.'),
        say('odile_fairweather', 'Not over my sorting desk. Take your sparks and your vinegar out to the gravel apron.'),
        say('dr_mottle', 'Quite right, Madame Fairweather. My apologies to the varnish.'),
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
        say('dr_mottle', 'Odile—may I tap the brass dispatch bell by your door? Just once, with a pencil.'),
        say('odile_fairweather', 'If you dent it, Doctor, you are buying the next one.'),
        narrate(
          "A quiet, clear ring hangs over the sorting counter. Mottle holds Buster's compass a thumb's width from the rim, and both hum together.",
          undefined,
          'compass_hum'
        ),
        say('dr_mottle', "Same tin ratio. Same foundry mark inside the skirt. Wherever Buster went, he had a bell-founder's ear."),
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
        narrate('Nyx stands at the far corner of the chart table, leather gloves still on, staring at the pinned bearings.'),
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
      title: 'Former Assayer',
      beats: [],
      lines: [
        say('dr_mottle', 'Still keeping the lamps trimmed to a cold blue, Baroness? Terrible for the eyesight.'),
        say('nyx_void', 'You left your margin notes in the darkroom drawer when you resigned, Mottle.'),
        say('dr_mottle', 'An oversight, I assure you.'),
        say('nyx_void', 'Your barometric tables were the only reason I found the trench shelf. I never thanked you.'),
        say('dr_mottle', 'Consider the debt squared, my dear. Do try not to lose the trench.'),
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
        say('rook_calloway', 'Never thought I’d share a doorstep with the Eclipse Cartographer without reaching for my flares.'),
        say('nyx_void', 'Never thought I’d stand in Winghound Post while a smuggler tracked chalk across Odile’s floor.'),
        say('rook_calloway', 'Hey—I wiped my boots. Mostly.'),
        say('nyx_void', 'You still owe me a brass bearing-lamp from the foundry run, Calloway. Don’t think the truce wipes the tab.'),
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
        narrate('Buster Hound leans over Odile’s biscuit tin with a mug in one paw, squinting through the open hangar doors at the Terrier.'),
        say('buster_hound', 'Look at the twin-feed collar you bolted onto her nose, Barnaby. That isn’t from my old chart.'),
        say('barnaby', 'Picked it up along the way, Uncle. Had a good crew helping sort the racks.'),
        say('buster_hound', 'You rigged her cleaner than I ever managed in twenty years of mail runs.'),
        say('odile_fairweather', 'Do not let it go to his head, Buster. Somebody still has to sweep the apron.'),
        say('buster_hound', 'Fair enough. Pass the tin, Odile—I missed your ginger snaps.'),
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
    'Barnaby taps the compass glass. "Still steady on the floor, Odile. Ready when you are."',
    'Barnaby checks the Terrier’s oil rag. "Checked the struts twice. Nothing rattling that shouldn’t rattle."',
    'Barnaby eyes the kettle. "One more cup, then I’m back over the shelf."',
  ],
  sgt_bruiser: [
    'Sgt. Bruiser polishes a spare brass casing. "Broadhead’s fuelled and belted. Point me at the weather."',
    'Sgt. Bruiser checks the apron wind-sock. "Crosswind’s picking up. Good day for heavy wings."',
    'Sgt. Bruiser nods toward the chart. "Keep the line straight and the nose level."',
  ],
  pippa_spark: [
    'Pippa flicks a copper coil between her fingers. "Just say the word—I’ll beat the cloud cover there and back!"',
    'Pippa adjusts her goggles. "Cleaned the plugs and shaved three ounces off the cowling."',
    'Pippa grins from the hangar step. "If anybody sees a spare fuse, it’s probably mine."',
  ],
  dr_mottle: [
    'Dr. Mottle corks a pale green phial. "Barometer is holding. Splendid conditions for field chemistry."',
    'Dr. Mottle adjusts his spectacles over the chart. "Fascinating alloys down there. Mind your paint."',
    'Dr. Mottle tips his hat politely. "I have left the corrosive samples safely outside on the gravel."',
  ],
  rook_calloway: [
    'Rook shuffles a worn deck by the doorway. "Lanes are quiet today. Too quiet, if you ask me."',
    'Rook tucks a chalk stub behind his ear. "You need a back route through the twilight, you know who deals."',
    'Rook smirks. "Relax, Odile—I’m not selling anything on your porch."',
  ],
  nyx_void: [
    'Nyx traces a meridian arc across the chart. "Hold your bearing on the turn. The dark shifts on the hour."',
    'Nyx glances at the compass. "Steady needle. That’s a better sign than we had last winter."',
    'Nyx adjusts her brass dividers. "Take the high lane if the wind drops. I marked the shoals."',
  ],
  buster_hound: [
    'Buster taps his mug against the biscuit tin. "She’s in tune today, Barnaby. Hear that?"',
    'Buster grins over the open chart. "Never thought I’d see every sheet flat on Odile’s desk again."',
    'Buster pats the Terrier’s cowling. "Take good care of her, kid. And don’t forget a scarf."',
  ],
  aldous_thrimble: [
    'Aldous Thrimble straightens his ledger. "Underwriters appreciate timely paperwork, if you please."',
  ],
  vellum_pike: [
    'Vellum Pike adjusts his silver spectacles. "The Sky-Treasury never forgets an open balance."',
  ],
};

export function getAmbientDeskRemark(speakerId: PostCastMemberId, clickIndex: number): string {
  const pool = AMBIENT_DESK_REMARKS[speakerId];
  return pool[Math.abs(clickIndex) % pool.length];
}

export function isPostBanterSpeaker(id: RadioSpeakerId): id is PostCastMemberId {
  return id in SHORT_LABELS;
}
