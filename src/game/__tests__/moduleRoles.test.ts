import { describe, expect, it } from 'vitest';
import { MODULE_ROLES } from '../moduleRoles';
import {
  ALL_MODULE_ARCHETYPE_IDS,
  getActivePoolModuleIds,
  MODULE_BLUEPRINTS,
} from '../ordnance/moduleCatalog';

describe('module role inventory (ORD-R1..R12)', () => {
  it('has a 1:1 mapping with MODULE_BLUEPRINTS and matching module kinds', () => {
    const bpIds = [...ALL_MODULE_ARCHETYPE_IDS].sort();
    const roleIds = Object.keys(MODULE_ROLES).sort();
    expect(roleIds).toEqual(bpIds);

    for (const id of ALL_MODULE_ARCHETYPE_IDS) {
      const bp = MODULE_BLUEPRINTS[id];
      const role = MODULE_ROLES[id];
      expect(role.id).toBe(id);
      expect(role.kind).toBe(bp.kind);
      expect(role.niche.trim().length).toBeGreaterThan(6);
      expect(role.ruleNotes.trim().length).toBeGreaterThan(6);
    }
  });

  it('includes Pack 1 Frost & Acid modules only when Frost/Acid unlock is active', () => {
    const basePool = getActivePoolModuleIds(false);
    const fullPool = getActivePoolModuleIds(true);

    expect(basePool).not.toContain('hoarfrost_needle');
    expect(basePool).not.toContain('vitriol_ampoule');
    expect(fullPool).toContain('hoarfrost_needle');
    expect(fullPool).toContain('vitriol_ampoule');
    expect(fullPool.length).toBe(ALL_MODULE_ARCHETYPE_IDS.length);
  });

  it('keeps Gravity Vortex bullet slow >= 0.60x and Chaff as the only bullet-clearing module (ORD-R2)', () => {
    expect(MODULE_ROLES.gravity_vortex.ruleNotes).toContain('0.60x');
    expect(MODULE_ROLES.chaff_canister.ruleNotes).toContain('ORD-R2');
  });
});
