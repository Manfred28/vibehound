/**
 * Ordnance Role Inventory (`ORD-R1..R12`) covering every roguelike module blueprint.
 */

import type { ModuleArchetypeId, ModuleKind } from './types';

export type ScenarioId =
  | 'swarm'
  | 'sniper'
  | 'snipers'
  | 'armored'
  | 'hazards'
  | 'boss'
  | 'boss_adds'
  | 'bullet_hell'
  | 'mobile'
  | 'escort'
  | 'bounty'
  | 'close_range'
  | 'long_range'
  | 'pack_front'
  | 'divers'
  | 'ring_360';

export interface ModuleRoleRecord {
  id: ModuleArchetypeId;
  kind: ModuleKind;
  niche: string;
  ruleNotes: string;
}

export const MODULE_ROLES: Record<ModuleArchetypeId, ModuleRoleRecord> = {
  rivet_bolt: { id: 'rivet_bolt', kind: 'projectile', niche: 'Baseline fast carrier', ruleNotes: 'Reliable single-target trigger carrier' },
  flak_canister: { id: 'flak_canister', kind: 'projectile', niche: 'Close-range burst at the target', ruleNotes: 'The shell only carries; its pellets are primary shots (ADR-0061)' },
  arc_spark: { id: 'arc_spark', kind: 'projectile', niche: 'Lightning chain & Charge enabler', ruleNotes: 'Crit-spread lightning carrier' },
  homing_wasp: { id: 'homing_wasp', kind: 'projectile', niche: 'Homing seeker volley', ruleNotes: 'High uptime while weaving' },
  incendiary_flare: { id: 'incendiary_flare', kind: 'projectile', niche: 'Fire enabler & burn patch', ruleNotes: 'Unlocks fire_payoff modules' },
  napalm_canister: { id: 'napalm_canister', kind: 'projectile', niche: 'Lingering fire cloud', ruleNotes: 'Static targets; overlapping clouds add up' },
  sawtooth_disc: { id: 'sawtooth_disc', kind: 'projectile', niche: 'Wall-ricochet bounce carrier', ruleNotes: 'Synergizes with On-Bounce Relay' },
  rail_slug: { id: 'rail_slug', kind: 'projectile', niche: 'High-crit piercing sniper', ruleNotes: 'Triggers On-Crit chains across lines' },
  brass_nova: { id: 'brass_nova', kind: 'projectile', niche: 'Radial 360° burst payload', ruleNotes: 'Ideal On-Hit / On-Kill burst payload' },
  prism_beam: { id: 'prism_beam', kind: 'projectile', niche: 'Instant piercing solar line', ruleNotes: 'Zero travel time crit carrier' },
  clockwork_mine: { id: 'clockwork_mine', kind: 'projectile', niche: 'Proximity explosive trap', ruleNotes: 'Area denial & high burst payload' },
  gravity_vortex: { id: 'gravity_vortex', kind: 'projectile', niche: 'Pull zone & 0.65x bullet slow', ruleNotes: 'Slows enemy bullets once >= 0.60x (ORD-R2)' },
  siren_torpedo: { id: 'siren_torpedo', kind: 'projectile', niche: 'Delayed aerial artillery drop', ruleNotes: 'High-damage AoE strike' },
  chaff_canister: { id: 'chaff_canister', kind: 'projectile', niche: 'Capped defensive foil cloud', ruleNotes: 'Sole bullet-clear exception (ORD-R2); fires alongside other guns unless it carries a link (ADR-0061)' },
  ball_lightning: { id: 'ball_lightning', kind: 'projectile', niche: 'Drifting pulsing shock orb', ruleNotes: 'Sustained zone Charge enabler' },
  hoarfrost_needle: { id: 'hoarfrost_needle', kind: 'projectile', niche: 'Pack 1 Frost enabler', ruleNotes: 'Stacks Rime & Freezes regular foes' },
  cryo_spire: { id: 'cryo_spire', kind: 'projectile', niche: 'Rare living Chill beacon', ruleNotes: 'Rare; one spire active, feeds pulse + grow, buffs shots passing through (+1 Chill, +30% dmg), never clears enemy bullets (ORD-R2)' },
  glacial_pincer: { id: 'glacial_pincer', kind: 'projectile', niche: 'Pack 1 Frost convergence payoff', ruleNotes: 'Tag-gated by frost_enabler' },
  vitriol_ampoule: { id: 'vitriol_ampoule', kind: 'projectile', niche: 'Pack 1 Acid enabler', ruleNotes: 'Stacks Corrosive armor melt' },
  blight_wasp: { id: 'blight_wasp', kind: 'projectile', niche: 'Pack 1 Acid homing payoff', ruleNotes: 'Tag-gated by acid_enabler' },
  big_mine: { id: 'big_mine', kind: 'projectile', niche: 'Rare living super-mine', ruleNotes: 'Rare; one mine active, feeds grow blast (max 12) and absorbs allied shots for +50% dmg' },
  queen_wasp: { id: 'queen_wasp', kind: 'projectile', niche: 'Rare living hunter-wasp', ruleNotes: 'Rare; hunts all fight, feeds trigger instant dives, kills add drones (+8% dive each)' },
  heavy_brass: { id: 'heavy_brass', kind: 'modifier', niche: 'Raw damage amplifier', ruleNotes: '+ version adds Armor Shred' },
  rapid_breech: { id: 'rapid_breech', kind: 'modifier', niche: 'Fire-rate accelerator', ruleNotes: 'Speeds carrier cycle' },
  deadeye_lens: { id: 'deadeye_lens', kind: 'modifier', niche: 'Crit chance & multiplier', ruleNotes: 'Fuels On-Crit triggers & Charge' },
  pierce_choke: { id: 'pierce_choke', kind: 'modifier', niche: 'Multi-target penetration', ruleNotes: 'Extends line-clear carriers' },
  ricochet_fins: { id: 'ricochet_fins', kind: 'modifier', niche: 'Arena wall bounces', ruleNotes: 'Fuels On-Bounce chains' },
  homing_vane: { id: 'homing_vane', kind: 'modifier', niche: 'Projectile tracking', ruleNotes: 'Raises hit reliability while dodging' },
  thermal_overpressure: { id: 'thermal_overpressure', kind: 'modifier', niche: 'Fire damage payoff', ruleNotes: 'Tag-gated by fire_enabler' },
  armor_shredder: { id: 'armor_shredder', kind: 'modifier', niche: 'Anti-armor specialist', ruleNotes: 'Breaks armored heavies fast' },
  voltaic_choke: { id: 'voltaic_choke', kind: 'modifier', niche: 'Lightning conversion modifier', ruleNotes: 'Adds Charge + chain bounces' },
  cryo_choke: { id: 'cryo_choke', kind: 'modifier', niche: 'Pack 1 Frost modifier', ruleNotes: 'Adds Rime stacks to any projectile' },
  alkahest_catalyst: { id: 'alkahest_catalyst', kind: 'modifier', niche: 'Pack 1 Acid damage payoff', ruleNotes: 'Tag-gated by acid_enabler' },
  orbit_gimbal: { id: 'orbit_gimbal', kind: 'modifier', niche: 'Close guard, or a guard for another shot', ruleNotes: 'Spends pierce per hit; links share the On-Hit partial charge; only orbiting Chaff clears bullets, within its own limits (ORD-R2)' },
  boomerang_vane: { id: 'boomerang_vane', kind: 'modifier', niche: 'Repeat hits for a pilot who dodges', ruleNotes: 'Goes out again dodged or caught, but a catch costs 70% of its damage, so moving pays (ORD-R7)' },
  counterweight: { id: 'counterweight', kind: 'modifier', niche: 'Gap trade: slower prior gun for stronger next gun', ruleNotes: 'Link card; doubles prior gun reload/recharge and multiplies next gun damage' },
  y_pipe: { id: 'y_pipe', kind: 'modifier', niche: 'Fork-and-rejoin trigger splitter', ruleNotes: 'Link card; splits trigger across next two guns and rejoins downstream triggers' },
  hand_me_down: { id: 'hand_me_down', kind: 'modifier', niche: 'Spare pierce/bounce payload scaler', ruleNotes: 'Link card; scales triggered gun by remaining pierce and bounces (cap 8)' },
  funnel: { id: 'funnel', kind: 'modifier', niche: 'Multishot-to-payload damage funnel', ruleNotes: 'Link card; reduces prior gun to 1 shot and transfers +25%/+35% per dropped shot to next gun' },
  crossfeed: { id: 'crossfeed', kind: 'modifier', niche: 'Elemental bridge between linked guns', ruleNotes: 'Link card; copies Ignite/Chill/Acid/Charge across gap (+ works both ways, cap 4 stacks)' },
  chain_letter: { id: 'chain_letter', kind: 'modifier', niche: 'Deep-chain damage payoff', ruleNotes: 'Link card; +50%/+65% additive damage per preceding trigger in the chain' },
  alternator: { id: 'alternator', kind: 'modifier', niche: 'Parallel reload & swap-ramp for alternating guns', ruleNotes: 'Link card (no trigger); shares max reload across pair, ramps swap damage, rejoins next trigger' },
  slow_burn: { id: 'slow_burn', kind: 'modifier', niche: 'Rare burn-to-On-Hit trigger engine', ruleNotes: 'Rare; written ORD-R12 exception (ADR-0051): burn ticks fire On-Hit at recharge power, max 3/s, non-recursive' },
  copy_press: { id: 'copy_press', kind: 'modifier', niche: 'Rare left-neighbor modifier duplicator', ruleNotes: 'Rare; duplicates modifier/multicast to its left (never triggers, guns, or other rares)' },
  open_circuit: { id: 'open_circuit', kind: 'modifier', niche: 'Rare On-Hit recharge bypass', ruleNotes: 'Rare; next On-Hit link ignores recharge at fixed 50% (+ 65%) power' },
  twin_barrel: { id: 'twin_barrel', kind: 'multicast', niche: 'Compact +1/+2 shot multiplier', ruleNotes: 'Clean double/triple fire' },
  tri_fan: { id: 'tri_fan', kind: 'multicast', niche: 'Wide fan crowd spread', ruleNotes: '+2/+3 spread projectiles' },
  ring_volley: { id: 'ring_volley', kind: 'multicast', niche: '360° nova conversion', ruleNotes: 'Turns any projectile into a ring' },
  burst_clock: { id: 'burst_clock', kind: 'multicast', niche: 'Sequential multi-volley', ruleNotes: '2x/3x rapid repeat burst' },
  on_hit_trigger: { id: 'on_hit_trigger', kind: 'trigger', niche: 'Reliable hit-triggered link', ruleNotes: 'Core forward chain connector' },
  on_kill_trigger: { id: 'on_kill_trigger', kind: 'trigger', niche: 'High-power kill explosion link', ruleNotes: '+ version hits harder' },
  on_crit_trigger: { id: 'on_crit_trigger', kind: 'trigger', niche: 'Crit-scaled payload link', ruleNotes: 'Grants carrier bonus Crit Chance' },
  on_bounce_trigger: { id: 'on_bounce_trigger', kind: 'trigger', niche: 'Wall-ricochet payload link', ruleNotes: 'Grants carrier free bounces' },
  on_expire_trigger: { id: 'on_expire_trigger', kind: 'trigger', niche: 'End-of-flight fuse detonation', ruleNotes: 'Shares the On-Hit partial charge' },
  on_shatter_trigger: { id: 'on_shatter_trigger', kind: 'trigger', niche: 'Pack 1 Freeze-shatter link', ruleNotes: 'Tag-gated by frost_enabler' },
  in_flight_trigger: { id: 'in_flight_trigger', kind: 'trigger', niche: 'Payload along the whole flight path', ruleNotes: 'Shares the On-Hit partial charge' },
};
