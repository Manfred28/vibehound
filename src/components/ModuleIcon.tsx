/** One bespoke emblem per ordnance module. Relic medallions live in RelicIcon.tsx. */
import type { ReactNode } from 'react';
import { MODULE_BLUEPRINTS } from '../game/ordnance/moduleCatalog';
import type { ModuleArchetypeId } from '../game/types';

const INK = '#1A0F06';
/** Filled shape with an ink outline. */
const f = (d: string, opacity = 1) => (
  <path d={d} fill="currentColor" fillOpacity={opacity} stroke={INK} strokeWidth="1" strokeLinejoin="round" />
);
/** Open line. */
const l = (d: string, width = 2.2) => (
  <path d={d} fill="none" stroke="currentColor" strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" />
);
const dot = (cx: number, cy: number, r: number, opacity = 1) => (
  <circle cx={cx} cy={cy} r={r} fill="currentColor" fillOpacity={opacity} stroke={INK} strokeWidth="1" />
);
const ring = (cx: number, cy: number, r: number, width = 2) => (
  <circle cx={cx} cy={cy} r={r} fill="none" stroke="currentColor" strokeWidth={width} />
);

const BOLT = 'M14 2L5 13.5H11L9 22L19 9.5H12.5Z';
const DROP = 'M12 2C16 8 19 11 19 15A7 7 0 0 1 5 15C5 11 8 8 12 2Z';
const FLAME = 'M12 2C13 7 19 9 19 15A7 7 0 0 1 5 15C5 12 7 11 8 8C9 10 10 10 10.500 10C10 7 10.500 4 12 2Z';
const WASP = 'M4 12C7 8 12 8 15 9L20 12L15 15C12 16 7 16 4 12Z';

const MODULE_ART: Record<ModuleArchetypeId, ReactNode> = {
  // Projectiles
  rivet_bolt: <>{f('M8 9H17C20 9 22 11 22 12C22 13 20 15 17 15H8Z')}{f('M3 6H8V18H3Z')}{l('M11 12H17', 1.2)}</>,
  flak_canister: <>{dot(17, 5, 2.4)}{dot(20.500, 11, 2.4)}{dot(17, 18, 2.4)}{dot(13, 11.500, 2.4)}{f('M2 8L9 9.500V14.500L2 16Z')}</>,
  arc_spark: f(BOLT),
  homing_wasp: <>{f(WASP)}{f('M9 9C7 4 11 2 13 8Z', 0.6)}{f('M9 15C7 20 11 22 13 16Z', 0.6)}{l('M8 9.500V14.500M11.500 9V15', 1.6)}</>,
  incendiary_flare: <>{f(FLAME)}<path d="M12 12C14 14 15 15 15 17A3 3 0 0 1 9 17C9 15 11 14 12 12Z" fill="#FFF3B8" /></>,
  napalm_canister: <>{f('M7 10H17V21C17 22 16 23 15 23H9C8 23 7 22 7 21Z')}{l('M7 13.500H17M7 19.500H17', 1.6)}{f('M12 0C15 3 16.500 5 15 9H9C7.500 6 11 4 12 0Z', 0.6)}</>,
  sawtooth_disc: <>{f('M12 1L14 5L18.500 3L18 8L23 9L20 12.500L23 16L18 17L18 21.500L14 19.500L12 23L9.500 19.500L5 21L5.500 16.500L1 15L4 12L1 8.500L6 7.500L5.500 3L10 5Z')}<circle cx="12" cy="12" r="3" fill={INK} /></>,
  rail_slug: <>{f('M7 10H16L23 12L16 14H7Z')}{l('M1 12H5M2 8.500H11M2 15.500H11', 1.6)}</>,
  brass_nova: <>{l('M12 2V7M12 17V22M3.300 7L7.700 9.500M16.300 14.500L20.700 17M3.300 17L7.700 14.500M16.300 9.500L20.700 7', 2.6)}{dot(12, 12, 3.4)}</>,
  prism_beam: <>{f('M9 4L16 18H2Z', 0.55)}{l('M9 12L23 6', 2)}{l('M10 13L23 12', 2)}{l('M11 14L23 18', 2)}</>,
  clockwork_mine: <>{l('M12 2V22M2 12H22M5 5L19 19M19 5L5 19', 2)}{dot(12, 12, 6.4)}<circle cx="12" cy="12" r="2.200" fill="#E5484D" /></>,
  gravity_vortex: l('M12 12C12 10 15 10 15 12.500C15 16 9 16.500 8 12.500C7 7 15 4 19 9C23 16 16 22 9 20.500C4 19 2 14 3 9', 2.4),
  siren_torpedo: <>{f('M9 3H15V6H9Z', 0.6)}{f('M8 6H16V15C16 19 13.500 21 12 22C10.500 21 8 19 8 15Z')}{f('M8 6L4 3V9L8 11ZM16 6L20 3V9L16 11Z', 0.6)}</>,
  chaff_canister: <>{f('M3 13L10 10L12 17L5 20Z')}{l('M13 8L15 4M16 11L21 8M15 15L20 17M18 4L19 2M21 13H22', 2)}</>,
  ball_lightning: <>{dot(12, 12, 6, 0.5)}{l('M12 6L10 11H14L12 18', 2)}{l('M3 8L6 9M21 16L18 15M7 21L8.500 18M17 3L15.500 6', 2)}</>,
  hoarfrost_needle: <>{f('M12 1L15 9L12 23L9 9Z')}{l('M5 7L9 9M19 7L15 9M5 15L10 13M19 15L14 13', 1.8)}</>,
  cryo_spire: <>{f('M12 2L16 8L14.500 19H9.500L8 8Z')}{l('M4 21H20', 2.2)}{l('M3 6L6 9M21 6L18 9M2 14H6M22 14H18', 1.8)}</>,
  glacial_pincer: <>{f('M11 3C2 6 2 18 11 21C7 15 7 9 11 3Z')}{f('M13 3C22 6 22 18 13 21C17 15 17 9 13 3Z')}</>,
  vitriol_ampoule: <>{f('M9 2H15V8L20 18C21 21 19 22 17 22H7C5 22 3 21 4 18L9 8Z', 0.4)}{f('M6.500 14H17.500L20 18.500C21 21 19 22 17 22H7C5 22 3 21 4 18.500Z')}</>,
  blight_wasp: <>{f(WASP)}{f('M9 9C7 4 11 2 13 8Z', 0.6)}{dot(5, 19, 1.8)}{dot(10, 21, 1.4)}{dot(2.500, 15.500, 1.2)}</>,
  big_mine: <>{l('M12 1V23M1 12H23M4 4L20 20M20 4L4 20', 2.2)}{dot(12, 12, 7.6)}{ring(12, 12, 4.2, 1.6)}</>,
  queen_wasp: <>{f(WASP)}{f('M9 9C6 3 11 1 14 8Z', 0.7)}{f('M9 15C6 21 11 23 14 16Z', 0.7)}{f('M10 3L12 1L14 3L12 5Z')}</>,
  // Modifiers
  heavy_brass: <>{f('M4 21L7 9H17L20 21Z')}{ring(12, 6, 3)}</>,
  rapid_breech: l('M3 5L9 12L3 19M9 5L15 12L9 19M15 5L21 12L15 19', 2.6),
  deadeye_lens: <>{ring(12, 12, 8)}{l('M12 1V7M12 17V23M1 12H7M17 12H23', 2)}{dot(12, 12, 1.8)}</>,
  pierce_choke: <>{l('M9 3V8M9 16V21M14 3V8M14 16V21', 2.6)}{l('M1 12H17', 2.4)}{f('M16 7.500L23 12L16 16.500Z')}</>,
  ricochet_fins: <>{l('M2 5L10 18L16 7L22 16', 2.4)}{l('M1 21H23', 2)}{l('M22 11V16H17', 2.2)}</>,
  homing_vane: <>{l('M3 21C3 11 9 7 17 7', 2.4)}{f('M15 2L23 7L15 12Z')}{ring(6, 5, 2.500, 1.6)}</>,
  thermal_overpressure: <>{f(FLAME, 0.6)}{l('M12 20V11M8 14.500L12 10.500L16 14.500', 2.2)}</>,
  armor_shredder: <>{f('M12 2L20 5V12C20 17 16 20 12 22C8 20 4 17 4 12V5Z', 0.55)}{l('M8 5L11 11L8 13L12 20M15 5L13.500 9', 2)}</>,
  voltaic_choke: <>{ring(12, 12, 9.500, 2)}{f('M13 5L7.500 13H11.500L10 19L16.500 11H12.500Z')}</>,
  cryo_choke: l('M12 2V22M3.300 7L20.700 17M20.700 7L3.300 17M9 3.500L12 6L15 3.500M9 20.500L12 18L15 20.500', 2),
  alkahest_catalyst: <>{f(DROP, 0.6)}{l('M12 10V18M8 14H16', 2.4)}</>,
  orbit_gimbal: <>{dot(12, 12, 3.4)}{l('M3 14C1 6 12 1 19 6M21 10C23 18 12 23 5 18', 2.2)}{dot(20, 8, 2.4)}{dot(4, 16, 2.4)}</>,
  boomerang_vane: <>{f('M3 3C13 3 21 11 21 21L16 21C15 14 10 9 3 8Z')}{l('M4 13V20H11M4 20L10 14', 2)}</>,
  counterweight: <>{l('M3 12H21M12 12V21M8 21H16', 2.2)}{f('M2 12L5 18H8L5 12Z')}{f('M15 6H22V12H15Z')}</>,
  y_pipe: <>{l('M3 12H11L19 5M11 12L19 19', 2.6)}{dot(19, 5, 2.2)}{dot(19, 19, 2.2)}{dot(3, 12, 2)}</>,
  hand_me_down: <>{l('M2 12H13L21 6M13 12L21 18', 2.2)}{f('M9 8L15 12L9 16Z')}{dot(20, 6, 1.8)}{dot(20, 18, 1.8)}</>,
  funnel: <>{f('M3 4H21L14 13V20L10 18V13Z')}{l('M12 20V22', 2)}</>,
  crossfeed: <>{l('M4 8H20M16 4L20 8L16 12M20 16H4M8 12L4 16L8 20', 2.2)}</>,
  chain_letter: <>{ring(7, 12, 4, 2.2)}{ring(17, 12, 4, 2.2)}{l('M10 12H14', 2.4)}</>,
  alternator: <>{l('M4 7H14L11 4M20 17H10L13 20', 2.2)}{dot(19, 7, 2.4)}{dot(5, 17, 2.4)}</>,
  slow_burn: <>{f(FLAME, 0.7)}{ring(12, 15, 3, 1.8)}{l('M12 12V15L14 16', 1.6)}</>,
  copy_press: <>{f('M4 4H14V14H4Z', 0.5)}{f('M10 10H20V20H10Z')}</>,
  open_circuit: <>{l('M2 12H8L15 6M16 12H22', 2.4)}{dot(8, 12, 2)}{dot(16, 12, 2)}</>,
  // Multicast
  twin_barrel: <>{f('M2 5H20V10H2Z')}{f('M2 14H20V19H2Z')}{l('M22 7.500H23M22 16.500H23', 2)}</>,
  tri_fan: <>{l('M3 12L18 4M3 12H20M3 12L18 20', 2.2)}{dot(19, 3.500, 2)}{dot(21, 12, 2)}{dot(19, 20.500, 2)}</>,
  ring_volley: <>{ring(12, 12, 4, 1.8)}{[0, 60, 120, 180, 240, 300].map((a) => <g key={a} transform={`rotate(${a} 12 12)`}>{dot(12, 3, 2)}</g>)}</>,
  burst_clock: <>{ring(12, 13, 8.500)}{l('M12 8V13L16 15', 2.2)}{l('M9 2H15', 2.4)}</>,
  // Triggers: a relay link into the event that fires it
  on_hit_trigger: <>{ring(15, 12, 7)}{ring(15, 12, 2.500, 1.6)}{l('M1 12H12', 2.4)}</>,
  on_kill_trigger: <>{f('M12 2C6 2 3 6 3 11C3 14 5 16 7 17V21H17V17C19 16 21 14 21 11C21 6 18 2 12 2Z')}<circle cx="8.500" cy="11" r="2.200" fill={INK} /><circle cx="15.500" cy="11" r="2.200" fill={INK} /></>,
  on_crit_trigger: f('M12 1L14.500 8.500L22.500 8.500L16 13.500L18.500 21.500L12 16.500L5.500 21.500L8 13.500L1.500 8.500L9.500 8.500Z'),
  on_bounce_trigger: <>{l('M3 3L10 17L18 6', 2.4)}{f('M14 3L21 2L20 10Z')}{l('M3 21H19', 2.4)}</>,
  on_expire_trigger: <>{f('M5 2H19V5L13.500 12L19 19V22H5V19L10.500 12L5 5Z', 0.5)}{f('M8 20C9 17 15 17 16 20Z')}</>,
  on_shatter_trigger: <>{f('M11 2L4 8L8 13Z')}{f('M14 2L21 9L15 12Z')}{f('M9 15L3 15L8 22Z', 0.75)}{f('M13 15L21 14L15 22Z', 0.75)}</>,
  in_flight_trigger: <>{l('M1 8H17', 2.2)}{f('M15 4L23 8L15 12Z')}{l('M4 11V18M9 11V18M14 14V20', 2)}{dot(4, 20, 1.6)}{dot(9, 20, 1.6)}{dot(14, 21, 1.6)}</>,
};

export { RelicCharm, type RelicCharmProps } from './RelicIcon';

function Glyph({ children, className }: { children: ReactNode; className: string }) {
  return (
    <svg viewBox="0 0 24 24" className={`shrink-0 ${className}`} aria-hidden="true">
      {children}
    </svg>
  );
}

export function ModuleIcon({ id, className = 'w-6 h-6' }: { id: ModuleArchetypeId; className?: string }) {
  return (
    <span className="inline-flex shrink-0" style={{ color: MODULE_BLUEPRINTS[id].accentColor }}>
      <Glyph className={className}>{MODULE_ART[id]}</Glyph>
    </span>
  );
}
