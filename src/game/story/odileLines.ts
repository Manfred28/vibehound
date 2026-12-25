/** Odile's one line on each landing (docs/plans/long-term/STORY.md, sections 5 and 11). */
import { hasBeaten } from '../meta/chartPages';
import type { BossKindId, MetaSaveState, RunEndOutcome } from '../types';

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

const REMINDER_BY_BEAT: readonly [beat: string, line: string][] = [
  ['S5', 'There you are. He is alive, dear. We had got as far as that.'],
  ['S3', 'There you are. Buster was carrying things down, and we did not know what for.'],
  ['S2', 'There you are. Nyx says he had a reason for not coming home. We were looking for it.'],
  ['S1', "There you are. Buster's chart was torn up, and you were going to find me the pieces."],
];

const LINES = {
  lostEarly: ['Tow crew says hello. They have started a tab.', 'Short trip. The kettle had not boiled.'],
  lostAtBoss: ['You had them worried. I heard it on the wire.', 'Close. I put your cup out early, like a fool.'],
  lostToNewcomer: ['New one, was it? Tell me what you saw and I will draw it up.'],
  lostLate: ['You got further than the post usually does. Sit.', 'That is a long way to be towed home from.'],
  threeLosses: ['Sit a minute. The sky will keep. That is rather the point of it.'],
  won: ['Down in one piece. I shall have to find something else to fret about.'],
  wonBarely: ['There is more hole than plane here, dear.'],
  quit: ['Back early. The tea is still hot, at least.'],
  rookWaiting: ['Mr Calloway is at the door. He says see the weaver first, and he will not say why.'],
} as const;

export const ODILE_WAKES_BOSS = 'You are sure? Then eat something first.';
export const ODILE_SOLD_STRENGTH = 'I had the crew look at your struts. Do not thank me, thank them.';

export interface LandingFacts {
  outcome: RunEndOutcome;
  act: 1 | 2 | 3;
  hullShare: number;
  lostTo: BossKindId | null;
  lostToNewcomer: boolean;
  beatenThisRun: readonly BossKindId[];
  now: number;
}

/** The most specific line that fits. `meta` already counts the run that just ended. */
export function pickOdileLine(
  meta: MetaSaveState,
  previousLandingAt: number,
  facts: LandingFacts
): string {
  if (previousLandingAt > 0 && facts.now - previousLandingAt >= WEEK_MS) {
    const reminder = REMINDER_BY_BEAT.find(([beat]) => meta.playedBeats.includes(beat));
    if (reminder) return reminder[1];
  }
  // Rotating by run count means a line only comes back once the others have been used.
  const from = (lines: readonly string[]): string => lines[meta.totalRuns % lines.length];
  if (
    facts.beatenThisRun.includes('boss_rook') &&
    !hasBeaten(meta, 'boss_arachne') &&
    !meta.playedBeats.includes('S5')
  ) {
    return from(LINES.rookWaiting);
  }
  if (facts.outcome === 'won') return from(facts.hullShare < 0.15 ? LINES.wonBarely : LINES.won);
  if (facts.outcome === 'quit') return from(LINES.quit);
  if (meta.lossStreak > 0 && meta.lossStreak % 3 === 0) return from(LINES.threeLosses);
  if (facts.lostToNewcomer) return from(LINES.lostToNewcomer);
  if (facts.lostTo) return from(LINES.lostAtBoss);
  return from(facts.act === 1 ? LINES.lostEarly : LINES.lostLate);
}
