/**
 * Run 1 Cold Open (`S0: The Dusk Run`) and the 9 one-time Biome Arrival Dispatch Cards.
 *
 * Canon guardrails:
 * - Zero Buster-alive spoilers (nothing implies Buster is alive today).
 * - Zero Keeper / key / winding spoilers.
 */
import { getBossPlace } from '../biomes';
import { getBossEntry } from '../runMap/mapGenerator';
import type { BossKindId, StarterPlaneId } from '../types';
import { narrate, say, type PostScene } from './sceneTypes';

export const COLD_OPEN_SCENE: PostScene = {
  id: 'S0',
  title: 'The Dusk Run',
  beats: ['S0'],
  lines: [
    narrate(
      "Evening at the Winghound Post. On the dashboard of the plane, Buster Hound's old compass is pointing straight down.",
      'compass_dusk'
    ),
    say(
      'odile_fairweather',
      'That needle has pointed east for twenty years, Barnaby. If it points down tonight, then something under the clouds is pulling on it.'
    ),
    say(
      'barnaby',
      'Twelve years since Uncle Buster flew down there and never came back. Four years since Nyx vanished with his charts.'
    ),
    say(
      'odile_fairweather',
      'Then go and see what it wants, dear. And come back before the kettle boils dry.'
    ),
  ],
};

export interface BiomeDispatch {
  biomeId: string;
  biomeName: string;
  bossKind: BossKindId;
  bossName: string;
  bossSubtitle: string;
  worldNote: string;
  pilotReactions: Record<StarterPlaneId, string>;
}

const DISPATCH_DATA: Record<
  BossKindId,
  { worldNote: string; pilotReactions: Record<StarterPlaneId, string> }
> = {
  boss_zeppelin: {
    worldNote:
      'The sunset sky belongs to Baron von Whiskers, or so he says. Everyone who crosses it pays him a toll.',
    pilotReactions: {
      terrier: 'A toll gate in the clouds, run by a cat with a moustache. Feels like home.',
      broadhead: 'Big balloons turn slowly. We don’t.',
      swift: 'A toll? For the sky? He’ll have to catch me first!',
      moth: 'That airship is one big bag of gas. One spark would do it.',
      dachshund: 'It takes him a full minute to turn round. I have packed for two.',
    },
  },
  boss_arachne: {
    worldNote:
      "Under the clouds, warm caves run deep into the rock. Lady Arachne has strung her webs from wall to wall.",
    pilotReactions: {
      terrier: 'Warm air, fine silk, and a lot of eyes. Buster’s note says to knock first.',
      broadhead: 'Tight walls and sticky webs. Go straight through.',
      swift: "Whoa, webs everywhere! Touch one and we're a fly.",
      moth: 'Spider silk, baked hard by the heat. It must be stronger than steel.',
      dachshund: 'She sits still and lets them come to her. I like her already.',
    },
  },
  boss_rook: {
    worldNote:
      "A smugglers' den, full of card tables and crates nobody asks about. Rook Calloway runs the place.",
    pilotReactions: {
      terrier: "Smugglers. Rook always did like to do business in the dark.",
      broadhead: 'Card cheats with guns. Watch your pockets.',
      swift: 'Ooh, smugglers! Nobody flies faster than somebody running from the law.',
      moth: 'Oil lamps in a closed room. Bad air, fascinating company.',
      dachshund: 'No clocks on the walls. That is how you know they are cheating.',
    },
  },
  boss_ignis: {
    worldNote:
      'Rivers of melted iron run through the foundry. Ignis von Vulcan will make anything for anyone who can pay.',
    pilotReactions: {
      terrier: "It's hot enough to peel paint. Buster's compass is humming like a kettle.",
      broadhead: "Smells like hot iron. Good. I like it here.",
      swift: "It's like flying up a chimney! Wheee!",
      moth: 'Over a thousand degrees by the furnace. Do not touch anything.',
      dachshund: 'Hammers, all in time. Somebody here takes care over their work.',
    },
  },
  boss_purrdition: {
    worldNote:
      'A huge black church, with organ pipes as tall as towers. Lord Purrdition rules here, under a very heavy crown.',
    pilotReactions: {
      terrier: 'A church in a coal pit. Buster wrote that his crown hums when he sulks.',
      broadhead: 'Choir boys with flamethrowers. I’ve seen worse.',
      swift: 'Everything echoes down here! HELLO! Hear that? HELLO!',
      moth: 'A lot of smoke and a lot of show. I wonder what he is hiding.',
      dachshund: 'The organ comes in late every time. Somebody ought to tell him.',
    },
  },
  boss_vault_king: {
    worldNote:
      'The Sky-Treasury, where every door is a vault door. The Vault King counts every coin himself.',
    pilotReactions: {
      terrier: 'I bet he’s counted the clouds, too. Don’t touch anything.',
      broadhead: "Armed guards and thick doors. It's a bank. I know banks.",
      swift: "Look at all that copper! One spark and the whole place lights up!",
      moth: 'An airship covered in gold. A terrible way to fly, and a lovely target.',
      dachshund: 'Every door here has a clock in the lock. I made two of them.',
    },
  },
  boss_nyx_void: {
    worldNote:
      'No sky and no ground. Only big brass rings, turning slowly in the dark, and lamps that never blink.',
    pilotReactions: {
      terrier: "Buster's compass isn't pointing down anymore. It's spinning straight at her lamps.",
      broadhead: 'Can’t tell up from down. If it moves, shoot it.',
      swift: "So dark! So cold! Let's make our own light.",
      moth: 'Not a breath of wind, and the stars are lamps. Nyx always did like the dark.',
      dachshund: 'Brass rings, turning round a middle. It is a clock with no face.',
    },
  },
  boss_maw_leviathan: {
    worldNote:
      'Everything that falls out of the sky ends up here, among the wrecks. Something huge is breathing in the dark.',
    pilotReactions: {
      terrier: "Hold your breath. Even the wind is tiptoeing down here.",
      broadhead: 'Feels like flying down a throat. Stay calm and keep going.',
      swift: "Okay, yeah, no loops in here. Too quiet.",
      moth: 'We are inside something, and it is alive. Remarkable, and very unwise.',
      dachshund: 'In, and out. One breath every nine seconds. Do not wake it.',
    },
  },
  boss_solarius_light: {
    worldNote:
      'Below the very bottom of the dark, down turns into up. A golden tower stands in the sunlight, hung with bells.',
    pilotReactions: {
      terrier: "Down turned into up. Buster wrote that it would. I thought he was joking.",
      broadhead: 'Loud and bright. Squint and shoot.',
      swift: 'Sunshine, at the bottom of everything?! This is the best place yet!',
      moth: 'Sunlight, and bells in perfect tune. How very beautiful.',
      dachshund: 'Every bell on the same beat. I may need a minute.',
    },
  },
};

export function getBiomeDispatchKey(bossKind: BossKindId): string {
  return getBossPlace(bossKind).id;
}

export function getBiomeDispatch(bossKind: BossKindId): BiomeDispatch {
  const place = getBossPlace(bossKind);
  const boss = getBossEntry(bossKind);
  const spec = DISPATCH_DATA[bossKind];
  return {
    biomeId: place.id,
    biomeName: place.name,
    bossKind,
    bossName: boss.name,
    bossSubtitle: boss.subtitle,
    worldNote: spec.worldNote,
    pilotReactions: spec.pilotReactions,
  };
}
