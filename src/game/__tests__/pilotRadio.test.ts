import { describe, expect, it } from 'vitest';
import { ALL_STARTER_PLANE_IDS } from '../airframes/starterPlanes';
import { BOSS_KINDS } from '../enemies/enemyMeta';
import { PILOT_SPEAKER, voiceForPilot } from '../pilotRadio';
import {
  getBossDefeatChatter,
  getBossIntroChatter,
  getBossPhaseChatter,
  getBossSpecialAttackChatter,
  type RadioTransmission,
} from '../radioChatter';

const SPECIALS = [
  'imperial_yarn_ball', 'silk_loom_trap', 'brood_hatch', 'crucible_slam', 'tectonic_caldera',
  'crimson_lightning', 'bone_cage_smash', 'void_wells', 'astrolabe_beams', 'rift_step', 'lunar_cleave',
  'lantern_ring_gate', 'jaw_snap_barrage', 'prism_relays', 'pendulum_curtain', 'halo_ricochet',
  'coin_cascade', 'vault_lockbox', 'treasury_dial',
];
const BARNABY_ONLY = /barnaby|buster|terrier|biplane|\bmail\b|\bhim\b|\bhis\b/i;

describe('voiceForPilot', () => {
  const guests = ALL_STARTER_PLANE_IDS.filter((id) => id !== 'terrier');

  it("leaves Barnaby's own script alone", () => {
    const tx = getBossIntroChatter('boss_nyx_void', []).transmission;
    expect(voiceForPilot(tx, 'boss_nyx_void', 'intro', 'terrier')).toBe(tx);
  });

  it.each(guests)('gives %s their own answer to every boss and never mistakes them for Barnaby', (planeId) => {
    const answers = new Set<string>();
    for (const boss of BOSS_KINDS) {
      const intro = voiceForPilot(getBossIntroChatter(boss, []).transmission, boss, 'intro', planeId);
      const defeat = voiceForPilot(getBossDefeatChatter(boss, []).transmission, boss, 'defeat', planeId);
      const mid: RadioTransmission[] = ([2, 3] as const).map((phase) =>
        voiceForPilot(getBossPhaseChatter(boss, phase), boss, 'phase', planeId)
      );
      for (const attack of SPECIALS) {
        const tx = getBossSpecialAttackChatter(boss, attack, 1);
        if (tx) mid.push(voiceForPilot(tx, boss, 'special', planeId));
      }
      for (const tx of [intro, defeat]) {
        expect(tx.lines[1].speaker).toBe(PILOT_SPEAKER[planeId]);
        answers.add(tx.lines[1].text);
      }
      for (const line of [intro, defeat, ...mid].flatMap((tx) => tx.lines)) {
        expect(line.text).not.toMatch(BARNABY_ONLY);
      }
    }
    expect(answers.size).toBe(BOSS_KINDS.length * 2);
  });
});
