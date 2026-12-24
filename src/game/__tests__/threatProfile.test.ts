import { describe, expect, it } from 'vitest';
import { BOSS_KINDS, ENEMY_THREAT_TAGS, getEnemyThreatTags } from '../enemies/enemyMeta';
import type { EnemyKind } from '../engineState';
import { generateRunMap, getActMap } from '../runMap/mapGenerator';
import { buildCombatEncounter } from '../runMap/nodeEncounters';
import { getEncounterThreatProfile, type ThreatAxis } from '../threatProfile';
import { WAVE_MODIFIERS } from '../waveModifiers';

describe('encounter threat profile & enemy/modifier metadata', () => {
  it('maps every EnemyKind in ENEMY_THREAT_TAGS (including all 9 bosses) to valid threat tags', () => {
    const allKinds = Object.keys(ENEMY_THREAT_TAGS) as EnemyKind[];
    expect(allKinds.length).toBeGreaterThan(25);
    for (const kind of allKinds) {
      const tags = getEnemyThreatTags(kind);
      expect(tags.length, `empty threat tags for ${kind}`).toBeGreaterThan(0);
    }
    expect(BOSS_KINDS.length).toBe(9);
    for (const boss of BOSS_KINDS) {
      expect(ENEMY_THREAT_TAGS[boss]).toContain('boss');
    }
  });

  it('keeps non-empty threatTags on every wave modifier', () => {
    for (const [id, spec] of Object.entries(WAVE_MODIFIERS)) {
      expect(spec.threatTags.length, `empty threatTags for ${id}`).toBeGreaterThan(0);
    }
  });

  it('produces normalized threat weights for skirmish, elite, and boss roguelike nodes', () => {
    const runMap = generateRunMap(101);
    const act1 = getActMap(runMap, 1);
    const skirmishNode = act1.nodes.find((n) => n.type === 'skirmish')!;
    const eliteNode = act1.nodes.find((n) => n.type === 'elite')!;
    const bossNode = act1.nodes.find((n) => n.type === 'boss')!;

    const axes: ThreatAxis[] = ['swarm', 'sniper', 'armored', 'hazards', 'boss'];

    for (const node of [skirmishNode, eliteNode, bossNode]) {
      const enc = buildCombatEncounter(act1, node, 0);
      const profile = getEncounterThreatProfile(enc);
      const sum = axes.reduce((s, a) => s + profile.weights[a], 0);
      expect(sum).toBeCloseTo(1, 2);
      expect(profile.topThreats.length).toBeGreaterThanOrEqual(1);
      if (node.type === 'boss') {
        expect(profile.topThreats[0]).toBe('boss');
      }
    }
  });
});
