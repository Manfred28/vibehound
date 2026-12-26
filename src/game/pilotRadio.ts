/**
 * Radio voices for the pilots other than Barnaby.
 *
 * The boss scripts in `radioChatter.ts` are Barnaby's story: they use his name, his uncle and
 * his old rivalries. When someone else is flying, the boss opens with a line that fits any
 * pilot and the pilot answers in their own voice.
 */
import type { TriggerLink } from './chainReadout';
import { MODULE_BLUEPRINTS } from './ordnance/moduleCatalog';
import type { ActBossKind, RadioLine, RadioSpeakerId, RadioTransmission } from './radioChatter';
import type { StarterPlaneId, TriggerType } from './types';

export type BossMoment =
  | 'intro'
  | 'intro_again'
  | 'phase'
  | 'special'
  | 'defeat'
  | 'defeat_again';
type GuestPlaneId = Exclude<StarterPlaneId, 'terrier'>;

export const PILOT_SPEAKER: Record<StarterPlaneId, RadioSpeakerId> = {
  terrier: 'barnaby',
  broadhead: 'sgt_bruiser',
  swift: 'pippa_spark',
  moth: 'dr_mottle',
};

export const PILOT_MOTTO: Record<StarterPlaneId, string> = {
  terrier: "Good wind, bad company. Let's have a look.",
  broadhead: 'If it flies, it can land hard.',
  swift: "Blink and you'll miss me. They usually do.",
  moth: 'Every cloud is a reaction waiting to happen.',
};

/** Boss lines that make sense whoever is in the cockpit. */
const OPEN_BOSS_LINES: Record<ActBossKind, { speaker: RadioSpeakerId; intro: string; defeat: string }> = {
  boss_zeppelin: {
    speaker: 'baron_whiskers',
    intro: 'Halt, unregistered aircraft. You are crossing Imperial Whisker airspace without a toll-stamp.',
    defeat: 'My flagship... my impeccably pressed pennant... I am filing a formal protest!',
  },
  boss_arachne: {
    speaker: 'arachne',
    intro: 'Another hound in my parlor. You never do learn to knock.',
    defeat: 'Stubborn creature. Follow the warm draft, then. See if the furnaces are kinder.',
  },
  boss_ignis: {
    speaker: 'ignis',
    intro: "Strange plane in my smelter. Either you're lost, hound, or you've got iron ribs.",
    defeat: 'Hmph. Cooled my hearth fair and square.',
  },
  boss_purrdition: {
    speaker: 'purrdition',
    intro: 'You burst into my sanctum? Tell me you at least brought an invitation.',
    defeat: 'My crown... cracked in two! Leave my sanctum in peace.',
  },
  boss_nyx_void: {
    speaker: 'nyx_void',
    intro: 'You fly well for a stranger. This sky is already mapped, and it is mine.',
    defeat: 'Cracked my meridian ring. Fine. I will refit deeper below.',
  },
  boss_maw_leviathan: {
    speaker: 'charybdis',
    intro: 'Small bright spark. Everything loose in the sky sinks here.',
    defeat: 'Sharp teeth for so small a frame. Sink past my lantern, spark.',
  },
  boss_solarius_light: {
    speaker: 'solarius',
    intro: 'A soot-streaked wing climbs into the Spire. How wonderfully improbable.',
    defeat: 'Remarkable stick-work, pilot. The bells ring for you.',
  },
  boss_vault_king: {
    speaker: 'vault_king',
    intro: 'An unlicensed hound crossing the Imperial Sky-Treasury? Unacceptable. Open the bullion chutes.',
    defeat: 'My spotless quarterly ledger... perforated.',
  },
  boss_rook: {
    speaker: 'rook_calloway',
    intro: 'New face at the table. No crates this time, just you and me.',
    defeat: 'I fold. Straight hand. I respect that.',
  },
};

const PILOT_REPLIES: Record<GuestPlaneId, Record<ActBossKind, { intro: string; defeat: string }>> = {
  broadhead: {
    boss_zeppelin: {
      intro: "Toll's in the flak canister, sir. Hold still for your change.",
      defeat: 'Big balloon. Big hole. Moving on.',
    },
    boss_arachne: {
      intro: "I don't knock. I've got a prow for that.",
      defeat: 'Webs cleared. Somebody hose down my cowling.',
    },
    boss_ignis: {
      intro: 'Hundred and twenty points of plate, big fella. Swing away.',
      defeat: 'Good scrap. You hit like a drill sergeant.',
    },
    boss_purrdition: {
      intro: "This is my invitation. It's belt-fed.",
      defeat: 'Church is out. Form up.',
    },
    boss_nyx_void: {
      intro: "Never could read a map. I just go through what's on it.",
      defeat: 'Rings, stars, tricks. None of it was armor.',
    },
    boss_maw_leviathan: {
      intro: "I've eaten in worse mess halls than you. Open wide.",
      defeat: 'Choked on me. Most of them do.',
    },
    boss_solarius_light: {
      intro: 'Bright up here. Makes you easy to aim at.',
      defeat: 'Lights out. Best fight I had all war.',
    },
    boss_vault_king: {
      intro: 'I open safes the loud way.',
      defeat: 'Withdrawal complete. Troops get paid tonight.',
    },
    boss_rook: {
      intro: "I don't play cards. I flip tables.",
      defeat: "Table's flipped. Told you.",
    },
  },
  swift: {
    boss_zeppelin: {
      intro: 'Toll-stamp? You have to catch me before you can charge me.',
      defeat: "All that gas and not one spark plug. Well, there's one now.",
    },
    boss_arachne: {
      intro: 'Silk is a lovely insulator. Bet it still burns.',
      defeat: 'Zip, zap, no more loom. Did you see that second roll?',
    },
    boss_ignis: {
      intro: "You're all iron? Oh, this is going to conduct beautifully.",
      defeat: 'Grounded! That was a joke. You were literally grounded.',
    },
    boss_purrdition: {
      intro: 'I came in through a window. Several, actually.',
      defeat: 'Sorry about the crown! And the organ. And the other organ.',
    },
    boss_nyx_void: {
      intro: 'Mapped it, did you? I bet I can lap it.',
      defeat: 'I lapped it! Somebody write that down.',
    },
    boss_maw_leviathan: {
      intro: 'Big teeth, slow jaw. I like my odds.',
      defeat: 'Out through the gills. Never doing that again. Maybe once.',
    },
    boss_solarius_light: {
      intro: "You're fast as light? Good. I was getting bored.",
      defeat: 'My coils are singing. Can we go again?',
    },
    boss_vault_king: {
      intro: 'Gold, copper, silver. You built a giant wire. For me!',
      defeat: 'Short circuit, long payday.',
    },
    boss_rook: {
      intro: 'Deal fast. I get twitchy.',
      defeat: 'I saw your tell. It was the smoke.',
    },
  },
  moth: {
    boss_zeppelin: {
      intro: 'Hydrogen, Baron? My dear fellow. Hydrogen?',
      defeat: 'As predicted. Highly flammable, with a note of cologne.',
    },
    boss_arachne: {
      intro: 'Fascinating silk, madam. I have a solvent for it.',
      defeat: 'Dissolved nicely. I shall keep a small sample.',
    },
    boss_ignis: {
      intro: 'You bring the heat and I bring the reagents. This could be elegant.',
      defeat: 'An excellent furnace. I took notes throughout.',
    },
    boss_purrdition: {
      intro: 'I did send a card. It may have been corrosive.',
      defeat: 'The crown was mostly lead. I am sorry you had to learn it this way.',
    },
    boss_nyx_void: {
      intro: 'A vacuum. How awkward for my flames. I shall improvise.',
      defeat: 'Even the dark has a boiling point. Remarkable.',
    },
    boss_maw_leviathan: {
      intro: 'Your digestion is about to become very interesting.',
      defeat: 'I did warn you not to swallow it.',
    },
    boss_solarius_light: {
      intro: 'Pure light. I have always wanted to see what stains it.',
      defeat: 'Acid green, as it turns out. Lovely in stained glass.',
    },
    boss_vault_king: {
      intro: 'Gold resists nearly every acid. Nearly.',
      defeat: 'One part nitric, three parts hydrochloric. Good day, sir.',
    },
    boss_rook: {
      intro: 'I count molecules for a living. Do shuffle carefully.',
      defeat: 'Simple arithmetic. Better luck with the next experiment.',
    },
  },
};

/** Lines said mid-fight that single out Barnaby, reworded for any pilot. */
const OPEN_MID_FIGHT_LINES: Record<string, string> = {
  'Enough courtesy. Pin him to the stone.': 'Enough courtesy. Pin that hound to the stone.',
  'Wake up, little ones. Clip his rudder.': 'Wake up, little ones. Clip that rudder.',
  'Strike the choir-coils. Burn him from the nave.':
    'Strike the choir-coils. Burn that hound from the nave.',
  'Total Eclipse. Hold your line if you can, Barnaby.': 'Total Eclipse. Hold your line if you can.',
  'Behind your rudder, Barnaby.': 'Behind your rudder, hound.',
  'Full zenith. Show the Spire how a mail hound flies.':
    'Full zenith. Show the Spire how a hound flies.',
  'Full reserve release. Bury him in bullion.': 'Full reserve release. Bury that hound in bullion.',
};

/** Each pilot meets the bosses for the first time themselves, so seen ids are kept per pilot. */
export function seenIdForPilot(id: string, planeId: StarterPlaneId): string {
  return planeId === 'terrier' ? id : `${planeId}:${id}`;
}

/** The chatter ids this pilot has already heard, as `radioChatter.ts` knows them. */
export function seenByPilot(seen: readonly string[], planeId: StarterPlaneId): string[] {
  if (planeId === 'terrier') return [...seen];
  const prefix = `${planeId}:`;
  return seen.filter((id) => id.startsWith(prefix)).map((id) => id.slice(prefix.length));
}

/** Rewrites a boss transmission for whoever is flying. Barnaby's own script passes through. */
export function voiceForPilot(
  tx: RadioTransmission,
  bossKind: ActBossKind,
  moment: BossMoment,
  planeId: StarterPlaneId
): RadioTransmission {
  if (planeId === 'terrier') return tx;
  const boss = OPEN_BOSS_LINES[bossKind];
  // Like Barnaby's repeat quips, later meetings get one line instead of a conversation.
  if (moment === 'intro_again') {
    return { ...tx, lines: [{ speaker: boss.speaker, text: boss.intro }] };
  }
  if (moment === 'defeat_again') {
    const text = PILOT_REPLIES[planeId][bossKind].defeat;
    return { ...tx, lines: [{ speaker: PILOT_SPEAKER[planeId], text }] };
  }
  if (moment === 'intro' || moment === 'defeat') {
    const lines: RadioLine[] = [
      { speaker: boss.speaker, text: boss[moment] },
      { speaker: PILOT_SPEAKER[planeId], text: PILOT_REPLIES[planeId][bossKind][moment] },
    ];
    return { ...tx, lines };
  }
  return {
    ...tx,
    lines: tx.lines.map((line) => ({ ...line, text: OPEN_MID_FIGHT_LINES[line.text] ?? line.text })),
  };
}

const TRIGGER_MOMENTS: Record<TriggerType, string> = {
  on_hit: 'hit',
  on_kill: 'kill',
  on_crit: 'crit',
  on_bounce: 'bounce',
  on_expire: 'spent shot',
  on_shatter: 'shatter',
  in_flight: 'shot in the air',
  orbit: 'shot',
};

/** Said on the first flight with a linked trigger, so the player notices what it does. */
export function buildFirstLinkChatter(
  { carrier, binding }: TriggerLink,
  planeId: StarterPlaneId
): RadioTransmission {
  const gun = MODULE_BLUEPRINTS[carrier.archetypeId].name;
  const payload = MODULE_BLUEPRINTS[binding.payload.archetypeId].name;
  return {
    id: 'first_trigger_link',
    priority: 'event',
    lines: [
      {
        speaker: PILOT_SPEAKER[planeId],
        text: `Guns are linked! Now every ${gun} ${TRIGGER_MOMENTS[binding.type]} fires ${payload} too.`,
      },
    ],
  };
}
