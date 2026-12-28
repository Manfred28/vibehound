/**
 * Builds replayable Logbook "Boss Wires" scenes from the player's already-seen
 * Pilot × Boss first meetings and defeats in `seenChatter`.
 */
import { ALL_STARTER_PLANE_IDS, getStarterPlane } from '../airframes/starterPlanes';
import { seenByPilot } from '../pilotRadio';
import {
  type ActBossKind,
  getBossStoryIds,
  RADIO_SPEAKERS,
} from '../radioChatter';
import { BOSS_SPEAKER_ID, PILOT_BOSS_MEETINGS } from './bossMeetings';
import { narrate, type PostScene, say, type SceneLine } from './sceneTypes';

const BOSS_WIRE_ORDER: readonly ActBossKind[] = [
  'boss_zeppelin',
  'boss_arachne',
  'boss_rook',
  'boss_ignis',
  'boss_purrdition',
  'boss_vault_king',
  'boss_nyx_void',
  'boss_maw_leviathan',
  'boss_solarius_light',
];

export interface BossWireArchiveEntry {
  id: string;
  bossKind: ActBossKind;
  bossName: string;
  pilotName: string;
  hasDefeat: boolean;
  scene: PostScene;
}

/**
 * Returns every Pilot × Boss first meeting (and defeat, if heard) recorded in `seenChatterIds`,
 * ordered by boss act progression and pilot order, ready to replay in `PostScene`.
 */
export function getSeenBossWireEntries(
  seenChatterIds: readonly string[]
): BossWireArchiveEntry[] {
  const entries: BossWireArchiveEntry[] = [];

  for (const bossKind of BOSS_WIRE_ORDER) {
    const { introStoryId, defeatStoryId } = getBossStoryIds(bossKind);
    const bossSpeaker = RADIO_SPEAKERS[BOSS_SPEAKER_ID[bossKind]];

    for (const planeId of ALL_STARTER_PLANE_IDS) {
      const pilotSeen = seenByPilot(seenChatterIds, planeId);
      const sawIntro = pilotSeen.includes(introStoryId);
      const sawDefeat = pilotSeen.includes(defeatStoryId);
      if (!sawIntro && !sawDefeat) continue;

      const script = PILOT_BOSS_MEETINGS[bossKind][planeId];
      const pilotName = getStarterPlane(planeId).pilotName;
      const lines: SceneLine[] = [];

      if (sawIntro) {
        for (const l of script.intro) {
          lines.push(say(l.speaker, l.text, 'Over the radio', l.mood));
        }
      }
      if (sawIntro && sawDefeat) {
        lines.push(narrate('After the engagement, over the wire.'));
      }
      if (sawDefeat) {
        for (const l of script.defeat) {
          lines.push(say(l.speaker, l.text, 'After the fight', l.mood));
        }
      }

      const id = `wire_${bossKind}_${planeId}`;
      entries.push({
        id,
        bossKind,
        bossName: bossSpeaker.name,
        pilotName,
        hasDefeat: sawDefeat,
        scene: {
          id,
          title: `${bossSpeaker.name} · ${pilotName}`,
          beats: [],
          lines,
        },
      });
    }
  }

  return entries;
}
