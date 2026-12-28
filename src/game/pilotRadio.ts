/**
 * Radio voices for all four pilots.
 *
 * Every Pilot × Boss first meeting (4 lines) and first defeat (2–3 lines) now lives
 * in `story/bossMeetings.ts`, so every boss recognizes who is in the cockpit.
 * Mid-fight phase/special lines still swap Barnaby-specific phrasing for guest pilots.
 */
import type { TriggerLink } from './chainReadout';
import { MODULE_BLUEPRINTS } from './ordnance/moduleCatalog';
import type { ActBossKind, RadioSpeakerId, RadioTransmission } from './radioChatter';
import { getPilotBossMeeting } from './story/bossMeetings';
import type { StarterPlaneId, TriggerType } from './types';

export type BossMoment =
  | 'intro'
  | 'intro_again'
  | 'phase'
  | 'special'
  | 'defeat'
  | 'defeat_again';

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
  const meeting = getPilotBossMeeting(bossKind, planeId);

  if (moment === 'intro') {
    return { ...tx, lines: [...meeting.intro] };
  }
  if (moment === 'defeat') {
    return { ...tx, lines: [...meeting.defeat] };
  }
  // Repeat one-liners (before `voiceForStory` applies 4-tier rematch escalation)
  if (moment === 'intro_again') {
    return { ...tx, lines: [meeting.intro[0]] };
  }
  if (moment === 'defeat_again') {
    const pilotLine = meeting.defeat.find((l) => l.speaker === PILOT_SPEAKER[planeId]) ?? meeting.defeat[0];
    return { ...tx, lines: [pilotLine] };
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
