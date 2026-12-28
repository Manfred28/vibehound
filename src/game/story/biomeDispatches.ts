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
      "Twilight sits heavy over the dispatch apron. On the dash, Buster Hound's brass compass needle points straight through the floorboards.",
      'compass_dusk'
    ),
    say(
      'odile_fairweather',
      'That needle has pointed east for twenty years, Barnaby. If it wants the floor tonight, something beneath the clouds is pulling.'
    ),
    say(
      'barnaby',
      'Twelve years since Uncle Buster flew down into the twilight and never sent a wire. Four years since Nyx vanished with his charts.'
    ),
    say(
      'odile_fairweather',
      'Then fly low, keep your oil warm, and come back before the kettle boils dry. The airmail waits for nobody, dear.'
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
      'Customs buoys and brass patrol craft hang along the dusk shelf. Baron von Whiskers taxes every crate that crosses his sunset.',
    pilotReactions: {
      terrier: 'Brass bells, waxed moustaches, and a toll gate in the clouds. Feels like home.',
      broadhead: 'Tall balloons make slow turns. Keep the sun at your back.',
      swift: 'Look at all those customs buoys! Bet I can thread three before they ring the bell.',
      moth: 'Hydrogen at twilight pressure. One stray spark and the paperwork files itself.',
    },
  },
  boss_arachne: {
    worldNote:
      "Below the cloud floor, stone chimneys drop into warm updrafts strung with braided silk. Lady Arachne's looms hum from wall to wall.",
    pilotReactions: {
      terrier: 'Warm draft, fine silk, and eyes in the rafters. Buster wrote to knock first.',
      broadhead: 'Tight granite, tangled rigging. Fly heavy and cut straight through.',
      swift: "Whoa—watch the guy-wires! One clip and we're a fly in a chandelier.",
      moth: 'Structural spider-silk annealed by volcanic soot. Astonishing tensile work.',
    },
  },
  boss_rook: {
    worldNote:
      "Lantern-lit hangar decks cut into an old windbreak, stacked with unmarked crates and smugglers' chalk tallies. Rook Calloway deals the lanes.",
    pilotReactions: {
      terrier: "Smugglers' lanterns and greased runners. Rook always did like a roof over his deals.",
      broadhead: 'Card sharks with tail-guns. Keep your pockets buttoned and your nose up.',
      swift: 'Ooh, unmarked beacons! Nobody flies faster than someone ducking a warrant.',
      moth: 'Coal-oil lamps in an enclosed canyon. Poor ventilation, fascinating company.',
    },
  },
  boss_ignis: {
    worldNote:
      'Slag rivers light the underside of the iron catwalks where Ignis von Vulcan pours heavy castings for anyone who pays in brass.',
    pilotReactions: {
      terrier: "Heat's curling the paint off my cowling. Buster's compass is humming like a kettle.",
      broadhead: "Smells like an ordnance foundry. Good. Means the metal's honest.",
      swift: "Updrafts like a chimney! My magneto's practically singing down here.",
      moth: 'Twelve hundred degrees at the crucible lip. Mind the thermal expansion on your struts.',
    },
  },
  boss_purrdition: {
    worldNote:
      'Soot-black vaults and iron organ pipes rise from the ash shelf. Lord Purrdition holds court beneath a crown heavy enough to bend steel.',
    pilotReactions: {
      terrier: 'Cathedral pipes in a coal pit. Buster said his crown hummed when he sulked.',
      broadhead: 'Choir boys with flamethrowers. Seen worse in the trench lines.',
      swift: 'Everything echoes down here! Wonder what happens if I crack the throttle wide open.',
      moth: 'Lead-plated vaulting and sulfur haze. Somebody is hiding acoustics behind theatrics.',
    },
  },
  boss_vault_king: {
    worldNote:
      'Vault doors the size of hangar aprons flank an airborne bullion rail. The Vault King counts every rivet that enters his ledger.',
    pilotReactions: {
      terrier: 'Even the clouds look audited down here. Keep both hands on the throttle.',
      broadhead: "Armed guards and brass doors. Same as a paymaster's train, just higher up.",
      swift: "Look at all that copper busbar! It's like flying inside a dynamo.",
      moth: 'An airship clad in twenty-karat plate. Appalling weight-to-lift ratio, exquisite target.',
    },
  },
  boss_nyx_void: {
    worldNote:
      'No sky, no floor—only brass meridian rings turning slowly in the cold dark, lit by pale navigation lamps that never blink.',
    pilotReactions: {
      terrier: "Buster's compass isn't pointing down anymore. It's spinning straight at her lamps.",
      broadhead: 'No horizon, no landmarks. Trust your instruments and shoot what moves.',
      swift: "Cold enough to frost my goggles! Let's make our own lightning.",
      moth: 'Near-zero barometric drift and artificial starlight. Nyx always loved a clean darkroom.',
    },
  },
  boss_maw_leviathan: {
    worldNote:
      'A slow, warm current drags loose wreckage into a gullet lit by hanging salvage lanterns. Something colossal breathes below the shelf.',
    pilotReactions: {
      terrier: "Hold your breath. Even the wind sounds like it's tiptoeing down here.",
      broadhead: 'Feels like flying down a cannon barrel. Keep your nose straight.',
      swift: "Okay, yeah—I'm not doing loops in here. Too quiet.",
      moth: 'A living acoustic chamber the size of a drydock. Remarkable, and deeply unwise.',
    },
  },
  boss_solarius_light: {
    worldNote:
      'Past the bottom of the dark, the compass flips upside-down into a blinding gold spire where tuned bells hang from sunlit cables.',
    pilotReactions: {
      terrier: "Down turned into up. Buster wasn't joking—he checked twice.",
      broadhead: 'Brass bells and blinding glare. Pull your visor down and punch through.',
      swift: 'Sunlight below the abyss?! My needles are pegging the dial!',
      moth: 'Inverted refraction and pure bronze resonance. At last, the top of the instrument.',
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
