/**
 * The elements a gun's shots carry, and the runtime fields the emitters read for them.
 * Change a node's elements only through here: `applies*` alone is a label that no bullet looks at.
 */
import type { CastNode } from '../types';

/** Share of a hit the arc earths back when no other foe is in reach. */
const LONE_TARGET_ARC_MULT = 0.3;

export interface NodeElements {
  ignite: boolean;
  rime: number;
  acid: number;
  charge: boolean;
  chainTargets: number;
}

export function getElementFields({ ignite, rime, acid, charge, chainTargets }: NodeElements) {
  const arcs = chainTargets > 0;
  return {
    appliesIgnite: ignite,
    igniteDpsMult: ignite ? 0.36 : 0,
    igniteDuration: ignite ? 3.0 : 0,
    appliesRime: rime,
    rimeStacksOnHit: rime,
    appliesAcid: acid,
    corrosiveStacksOnHit: acid,
    corrosiveDpsMult: acid > 0 ? 0.4 : 0,
    corrodeDuration: acid > 0 ? 3.6 : 0,
    corrodeDpsMult: acid > 0 ? 0.28 : 0,
    appliesCharge: charge,
    chargeOnHit: charge ? 1 : 0,
    chainTargets,
    chainJumps: chainTargets,
    chainRange: arcs ? 210 : 0,
    chainDamageMult: arcs ? 0.72 : 0,
    loneBonusMult: arcs ? LONE_TARGET_ARC_MULT : 0,
  };
}

export function getNodeElements(node: CastNode): NodeElements {
  return {
    ignite: node.appliesIgnite,
    rime: node.appliesRime,
    acid: node.appliesAcid,
    charge: node.appliesCharge,
    chainTargets: node.chainTargets,
  };
}

/** Stacks of one element a single hit can carry once guns share them. */
const MAX_SHARED_STACKS = 4;

/** Adds `extra` to what the node carries: stacks add up, the rest takes the better of the two. */
export function addNodeElements(node: CastNode, extra: NodeElements): void {
  const own = getNodeElements(node);
  const addStacks = (a: number, b: number) => (b > 0 ? Math.max(a, Math.min(MAX_SHARED_STACKS, a + b)) : a);
  Object.assign(
    node,
    getElementFields({
      ignite: own.ignite || extra.ignite,
      rime: addStacks(own.rime, extra.rime),
      acid: addStacks(own.acid, extra.acid),
      charge: own.charge || extra.charge,
      chainTargets: Math.max(own.chainTargets, extra.chainTargets),
    })
  );
}

/** Prismatic Chamber: the node as it fires on this volley (fire, frost, acid, lightning). */
export function withPrismaticElement(node: CastNode, volleyIndex: number): CastNode {
  const own = getNodeElements(node);
  const phases: NodeElements[] = [
    { ...own, ignite: true },
    { ...own, rime: Math.max(1, own.rime) },
    { ...own, acid: Math.max(1, own.acid) },
    { ...own, charge: true },
  ];
  return { ...node, ...getElementFields(phases[volleyIndex % phases.length]) };
}
