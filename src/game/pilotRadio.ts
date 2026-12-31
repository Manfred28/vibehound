/**
 * Radio voices for all five pilots.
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
  dachshund: 'tilda_tock',
};

export const PILOT_MOTTO: Record<StarterPlaneId, string> = {
  terrier: "Good wind, bad company. Let's have a look.",
  broadhead: 'If it flies, it can land hard.',
  swift: "Blink and you'll miss me. They usually do.",
  moth: 'Every cloud is a reaction waiting to happen.',
  dachshund: 'No hurry. They will come to me.',
};

/** Lines said mid-fight that single out Barnaby, reworded for any pilot. */
const OPEN_MID_FIGHT_LINES: Record<string, string> = {
  'Enough courtesy. Pin him to the stone.': 'Enough courtesy. Pin that hound to the stone.',
  'Wake up, little ones. Bite his tail.': 'Wake up, little ones. Bite that tail.',
  'Lightning! Burn him out of my church!':
    'Lightning! Burn that hound out of my church!',
  'Total Eclipse. Hold your line if you can, Barnaby.': 'Total Eclipse. Hold your line if you can.',
  'Behind you, Barnaby.': 'Behind you, hound.',
  'All the light we have! Show us how a mail hound flies.':
    'All the light we have! Show us how a hound flies.',
  'Open every vault. Bury him in gold!': 'Open every vault. Bury that hound in gold!',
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
