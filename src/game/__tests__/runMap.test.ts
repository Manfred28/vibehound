import { describe, expect, it } from 'vitest';
import { createStarterBarrel, rollModuleDraftChoices } from '../ordnance/draftPool';
import {
  createSeededRng,
  generateRunMap,
  getActMap,
  getReachableNodeIds,
  getUnfinishedNode,
} from '../runMap/mapGenerator';
import { buildCombatEncounter, buildWaveRosterForEncounter } from '../runMap/nodeEncounters';

describe('3-Act Branching Sky Chart Generator', () => {
  it('generates valid 3-Act graphs with zero orphans and no back-to-back Elite/Bazaar edges', () => {
    for (let seed = 1; seed <= 40; seed += 1) {
      const map = generateRunMap(seed * 997);
      expect(map.acts).toHaveLength(3);

      for (const act of [1, 2, 3] as const) {
        const actMap = getActMap(map, act);
        const byId = new Map(actMap.nodes.map((n) => [n.id, n]));

        // Row 0 is all Skirmish with 3 distinct skirmishIntel tags; final row is single Boss
        const row0 = actMap.nodes.filter((n) => n.row === 0);
        const bossRow = actMap.nodes.filter((n) => n.row === actMap.rows - 1);
        expect(row0).toHaveLength(3);
        expect(row0.every((n) => n.type === 'skirmish')).toBe(true);
        const row0Intels = new Set(row0.map((n) => n.skirmishIntel).filter(Boolean));
        expect(row0Intels.size).toBe(3);
        expect(bossRow).toHaveLength(1);
        expect(bossRow[0].type).toBe('boss');

        // Penultimate row has exactly one Hangar (real pre-boss tradeoff)
        const penultRow = actMap.nodes.filter((n) => n.row === actMap.rows - 2);
        expect(penultRow.filter((n) => n.type === 'hangar')).toHaveLength(1);

        // Connected Airspace Front spanning Row 1 .. Row (rows - 2)
        expect(actMap.airspaceFront).toBeDefined();
        const frontNodes = actMap.nodes
          .filter((n) => n.airspaceFront === actMap.airspaceFront)
          .sort((a, b) => a.row - b.row);
        expect(frontNodes.length).toBe(actMap.rows - 2);
        for (let i = 0; i < frontNodes.length - 1; i += 1) {
          expect(frontNodes[i].nextIds).toContain(frontNodes[i + 1].id);
        }

        // Reachability from Row 0
        const startReachable = getReachableNodeIds(actMap, null);
        expect(startReachable.size).toBe(row0.length);

        const incomingCounts = new Map<string, number>();
        for (const node of actMap.nodes) {
          if (node.row < actMap.rows - 1) {
            expect(node.nextIds.length).toBeGreaterThanOrEqual(1);
          } else {
            expect(node.nextIds).toHaveLength(0);
          }

          for (const nextId of node.nextIds) {
            const target = byId.get(nextId);
            expect(target).toBeDefined();
            expect(target!.row).toBe(node.row + 1);
            // No back-to-back Elite -> Elite or Bazaar -> Bazaar
            expect(node.type === 'elite' && target!.type === 'elite').toBe(false);
            expect(node.type === 'bazaar' && target!.type === 'bazaar').toBe(false);
            incomingCounts.set(nextId, (incomingCounts.get(nextId) ?? 0) + 1);
          }
        }

        // Every non-Row-0 node has at least 1 incoming path
        for (const node of actMap.nodes) {
          if (node.row > 0) {
            expect(incomingCounts.get(node.id) ?? 0).toBeGreaterThanOrEqual(1);
          }
        }
      }
    }
  });

  it('sends you back into an unfinished fight, and onward once it is cleared', () => {
    const actMap = getActMap(generateRunMap(997), 1);
    const start = actMap.nodes.find((n) => n.row === 0)!;
    const boss = actMap.nodes.find((n) => n.type === 'boss')!;

    for (const node of [start, boss]) {
      node.visited = true;
      expect(getUnfinishedNode(actMap, node.id)).toBe(node);
      expect([...getReachableNodeIds(actMap, node.id)]).toEqual([node.id]);

      node.cleared = true;
      expect(getUnfinishedNode(actMap, node.id)).toBeNull();
      expect([...getReachableNodeIds(actMap, node.id)]).toEqual(node.nextIds);
    }
  });

  it('applies Armored Escort & Storm Front wave rules and draft biases', () => {
    const actMap = getActMap(generateRunMap(2026), 1);
    const baseNode = actMap.nodes.find((n) => n.row === 0)!;
    const stormArmoredEnc = buildCombatEncounter(
      actMap,
      {
        ...baseNode,
        type: 'skirmish',
        skirmishIntel: 'armored_escort',
        airspaceFront: 'storm_front',
      },
      0
    );

    const wave2 = buildWaveRosterForEncounter(stormArmoredEnc, 2);
    const wave3 = buildWaveRosterForEncounter(stormArmoredEnc, 3);
    expect(wave2.some((e) => e.isElite)).toBe(true);
    expect(wave3.some((e) => e.isElite)).toBe(true);

    const barrel = createStarterBarrel('terrier');
    const rng = createSeededRng(42);
    const armoredDraft = rollModuleDraftChoices({
      barrel,
      relicIds: [],
      skirmishIntel: 'armored_escort',
      count: 4,
      rng,
    });
    expect(armoredDraft).toHaveLength(4);
    expect(armoredDraft.some((m) => m.upgraded)).toBe(true);

    const ordnanceDraft = rollModuleDraftChoices({
      barrel,
      relicIds: [],
      skirmishIntel: 'ordnance_patrol',
      count: 3,
      rng,
    });
    expect(
      ordnanceDraft.some(
        (m) => m.kind === 'modifier' || m.kind === 'multicast' || m.kind === 'trigger'
      )
    ).toBe(true);
  });
});
