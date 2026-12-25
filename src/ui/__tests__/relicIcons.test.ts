import { describe, expect, it } from 'vitest';
import { RELIC_ART } from '../../components/RelicIcon';
import { RELIC_CATALOG } from '../../game/relics/relicCatalog';
import type { RelicId } from '../../game/types';

describe('RELIC_ART coverage', () => {
  const catalogIds = Object.keys(RELIC_CATALOG) as RelicId[];
  const artIds = Object.keys(RELIC_ART) as RelicId[];

  it('provides a bespoke emblem for every relic in RELIC_CATALOG', () => {
    expect(artIds.sort()).toEqual([...catalogIds].sort());
    for (const id of catalogIds) {
      expect(RELIC_ART[id]).toBeTruthy();
    }
  });

  it('gives every relic its own distinct artwork element', () => {
    const uniqueNodes = new Set(catalogIds.map((id) => RELIC_ART[id]));
    expect(uniqueNodes.size).toBe(catalogIds.length);
  });
});
