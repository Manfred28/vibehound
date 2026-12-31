/**
 * Bespoke 1930s aviation brass-and-enamel medallions for all 46 Winghound relics.
 * Every relic has its own silhouette and cloisonne palette so charms read at a glance
 * from the 32px Flight Strip up to 56px reward plaques.
 */
import { useId, type ReactNode } from 'react';
import { getRelicDef } from '../game/relics/relicCatalog';
import type { RelicBucket, RelicId } from '../game/types';

const INK = '#1A0F06';
const IVORY = '#FFF7E4';
const CREAM = '#F5E4BE';
const BRASS_HI = '#FCE19D';
const BRASS = '#D9A443';
const BRASS_LO = '#8E5A17';
const STEEL_HI = '#E6EEF8';
const STEEL = '#93A6BC';
const STEEL_LO = '#4B5D72';

/** Deep cloisonne enamel well gradient stops per relic family. */
const BUCKET_WELL: Record<RelicBucket, { mid: string; edge: string }> = {
  starter: { mid: '#3B2310', edge: '#170B04' },
  barrel_roll: { mid: '#142A3E', edge: '#09121D' },
  barrel_order: { mid: '#331F10', edge: '#140B05' },
  elemental_crit: { mid: '#2B1624', edge: '#120810' },
  sustain: { mid: '#132D22', edge: '#081510' },
  map_economy: { mid: '#34240D', edge: '#160E04' },
  boss: { mid: '#3A0F18', edge: '#170509' },
};

/** Subtle engraved rim markings on the brass bezel to signal each relic family. */
function BucketRimDetail({ bucket }: { bucket: RelicBucket }) {
  switch (bucket) {
    case 'starter':
      // Twin wing notches at 3 and 9 o'clock + top crown pip
      return (
        <g>
          <path d="M1.6 18.4L4.2 20L1.6 21.6Z" fill={BRASS_HI} stroke={INK} strokeWidth="0.6" />
          <path d="M38.4 18.4L35.8 20L38.4 21.6Z" fill={BRASS_HI} stroke={INK} strokeWidth="0.6" />
          <polygon points="20,0.8 21.5,3 20,4.2 18.5,3" fill={IVORY} stroke={INK} strokeWidth="0.55" />
        </g>
      );
    case 'barrel_roll':
      // Swept slipstream notches at 45-degree diagonals
      return (
        <g stroke={BRASS_HI} strokeWidth="1.15" strokeLinecap="round" opacity="0.85">
          <path d="M7.2 7.2L8.8 8.8" />
          <path d="M32.8 7.2L31.2 8.8" />
          <path d="M7.2 32.8L8.8 31.2" />
          <path d="M32.8 32.8L31.2 31.2" />
        </g>
      );
    case 'barrel_order':
      // Six revolver chamber index pins around the bezel
      return (
        <g>
          {[0, 60, 120, 180, 240, 300].map((deg) => (
            <circle
              key={deg}
              cx="20"
              cy="2.7"
              r="0.9"
              fill={IVORY}
              stroke={INK}
              strokeWidth="0.45"
              transform={`rotate(${deg} 20 20)`}
            />
          ))}
        </g>
      );
    case 'elemental_crit':
      // Four cardinal diamond facets
      return (
        <g>
          {[0, 90, 180, 270].map((deg) => (
            <polygon
              key={deg}
              points="20,1.2 21.4,2.8 20,4.3 18.6,2.8"
              fill={IVORY}
              stroke={INK}
              strokeWidth="0.5"
              transform={`rotate(${deg} 20 20)`}
            />
          ))}
        </g>
      );
    case 'sustain':
      // Four heavy bolted corner rivets
      return (
        <g>
          {[45, 135, 225, 315].map((deg) => (
            <circle
              key={deg}
              cx="20"
              cy="2.8"
              r="1.15"
              fill={BRASS_HI}
              stroke={INK}
              strokeWidth="0.55"
              transform={`rotate(${deg} 20 20)`}
            />
          ))}
        </g>
      );
    case 'map_economy':
      // Milled coin-edge compass ticks
      return (
        <g stroke={INK} strokeWidth="0.7" opacity="0.55">
          {[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((deg) => (
            <line
              key={deg}
              x1="20"
              y1="1.6"
              x2="20"
              y2="3.5"
              transform={`rotate(${deg} 20 20)`}
            />
          ))}
        </g>
      );
    case 'boss':
      // A three-point crown over crimson enamel
      return (
        <path
          d="M14.6 4.6L13.8 0.4L17.4 2.4L20 -0.8L22.6 2.4L26.2 0.4L25.4 4.6Z"
          fill={BRASS_HI}
          stroke={INK}
          strokeWidth="0.8"
          strokeLinejoin="round"
        />
      );
  }
}

/**
 * 46 unique bespoke relic illustrations on a centered 32x32 artboard
 * (safe drawing zone: roughly x/y in 4..28 so circular bezel never clips).
 */
export const RELIC_ART: Record<RelicId, ReactNode> = {
  // ===========================================================================
  // STARTER RELICS (5)
  // ===========================================================================
  lucky_aviator_scarf: (
    <g>
      {/* Back trailing scarf tail */}
      <path
        d="M11 16C15 19 20 21 27 19L25.5 24.5C19 26 13.5 23.5 9.5 19.5Z"
        fill="#D97706"
        stroke={INK}
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      {/* Upper billowing scarf tail */}
      <path
        d="M11 11C16 9 21 11.5 28 8.5L27 15.5C20.5 18 15.5 15.5 10.5 17Z"
        fill="#F59E0B"
        stroke={INK}
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      {/* Cream aviator stripes on upper tail */}
      <path d="M23.5 10.3L22.9 16.5M25.8 9.5L25.2 15.8" stroke={IVORY} strokeWidth="1.35" strokeLinecap="round" />
      {/* Fringe cuts */}
      <path d="M27.3 10.5L29 10M27 13L28.8 12.8M26 21.5L27.8 21.5" stroke={BRASS_HI} strokeWidth="1.1" strokeLinecap="round" />
      {/* Neck wrap & chunky knot */}
      <path
        d="M6.5 10.5C8.5 7.5 13 8 14 11.5C14.8 14.5 12.2 18.5 8.5 18C5.8 17.6 5 13 6.5 10.5Z"
        fill="#FBBF24"
        stroke={INK}
        strokeWidth="1.25"
      />
      <path d="M8.5 11C10 11 11.2 12.5 10.5 14.8" fill="none" stroke={IVORY} strokeWidth="1.2" strokeLinecap="round" />
    </g>
  ),

  riveted_cowling: (
    <g>
      {/* Heavy armored cowling outer shell */}
      <path
        d="M7 22V13.5C7 8.5 11 5.5 16 5.5C21 5.5 25 8.5 25 13.5V22L21.5 25.5H10.5Z"
        fill="#DC2626"
        stroke={INK}
        strokeWidth="1.3"
        strokeLinejoin="round"
      />
      {/* Upper metallic crown highlight */}
      <path
        d="M9 12.5C9.5 9 12.4 7.5 16 7.5C19.6 7.5 22.5 9 23 12.5"
        fill="none"
        stroke="#FCA5A5"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
      {/* Radial engine intake opening */}
      <circle cx="16" cy="16" r="5.3" fill={STEEL_LO} stroke={INK} strokeWidth="1.2" />
      <circle cx="16" cy="16" r="3" fill={BRASS} stroke={INK} strokeWidth="1" />
      <circle cx="16" cy="16" r="1.2" fill={IVORY} />
      {/* Brass armor rivets around cowling lip */}
      <circle cx="9.6" cy="13" r="1.15" fill={BRASS_HI} stroke={INK} strokeWidth="0.65" />
      <circle cx="22.4" cy="13" r="1.15" fill={BRASS_HI} stroke={INK} strokeWidth="0.65" />
      <circle cx="9.6" cy="20.5" r="1.15" fill={BRASS_HI} stroke={INK} strokeWidth="0.65" />
      <circle cx="22.4" cy="20.5" r="1.15" fill={BRASS_HI} stroke={INK} strokeWidth="0.65" />
      <circle cx="16" cy="7.8" r="1.1" fill={BRASS_HI} stroke={INK} strokeWidth="0.65" />
    </g>
  ),

  slipstream_coil: (
    <g>
      {/* Sweeping cyan slipstream wake behind coil */}
      <path
        d="M5 20.5C8 26 21 26.5 26.5 18.5"
        fill="none"
        stroke="#38BDF8"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <path
        d="M7 9.5C12.5 5 22 5.5 26.5 11.5"
        fill="none"
        stroke="#BAE6FD"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      {/* Central core rod */}
      <rect x="13.5" y="7" width="5" height="18" rx="2" fill={STEEL} stroke={INK} strokeWidth="1.1" />
      {/* Copper-brass helical windings */}
      <path
        d="M9.5 11.2L22.5 9.2M9.5 15L22.5 13M9.5 18.8L22.5 16.8M9.5 22.4L22.5 20.4"
        stroke={INK}
        strokeWidth="3.6"
        strokeLinecap="round"
      />
      <path
        d="M9.5 11.2L22.5 9.2M9.5 15L22.5 13M9.5 18.8L22.5 16.8M9.5 22.4L22.5 20.4"
        stroke={BRASS_HI}
        strokeWidth="2"
        strokeLinecap="round"
      />
      {/* Electric glint */}
      <circle cx="25.8" cy="12" r="1.6" fill={IVORY} />
    </g>
  ),

  alchemical_condenser: (
    <g>
      {/* Curved brass condenser swan-neck */}
      <path
        d="M12.5 10.5C13 6.5 19 6 22.5 9.5L25.5 13"
        fill="none"
        stroke={INK}
        strokeWidth="3.8"
        strokeLinecap="round"
      />
      <path
        d="M12.5 10.5C13 6.5 19 6 22.5 9.5L25.5 13"
        fill="none"
        stroke={BRASS}
        strokeWidth="2.1"
        strokeLinecap="round"
      />
      {/* Glass retort bulb */}
      <circle cx="12.5" cy="18.5" r="7" fill="#14532D" stroke={INK} strokeWidth="1.3" />
      {/* Glowing green alchemical fluid */}
      <path
        d="M6.4 18.8C8.8 17.4 12.2 19.8 18.6 18.5A6.3 6.3 0 0 1 6.4 18.8Z"
        fill="#4ADE80"
      />
      <circle cx="10.2" cy="15.5" r="1.3" fill={IVORY} opacity="0.85" />
      <circle cx="13.5" cy="21" r="1.1" fill="#DCFCE7" />
      {/* Brass collar */}
      <rect x="9.5" y="10" width="6" height="2.4" rx="1" fill={BRASS_HI} stroke={INK} strokeWidth="0.9" />
      {/* Dripping distillate droplet */}
      <path
        d="M25.5 16.5C27.2 19.2 28 20.8 28 22.2A2.5 2.5 0 0 1 23 22.2C23 20.8 23.8 19.2 25.5 16.5Z"
        fill="#4ADE80"
        stroke={INK}
        strokeWidth="1.1"
      />
      <circle cx="24.8" cy="21.5" r="0.85" fill={IVORY} />
    </g>
  ),

  twin_mainspring: (
    <g>
      {/* Two coiled springs in one brass drum, the second one smaller */}
      <rect x="4.5" y="8" width="23" height="16" rx="8" fill={BRASS_LO} stroke={INK} strokeWidth="1.3" />
      <circle cx="12" cy="16" r="6.6" fill="#2E1F5E" stroke={BRASS_HI} strokeWidth="1.1" />
      <path
        d="M12 16C12 14.6 14.2 14.8 14.2 16.4C14.2 18.6 10.2 18.8 9.8 16C9.4 12.8 14 11.6 16 14C18 16.8 15.4 21 11.6 20.8"
        fill="none"
        stroke="#C4B5FD"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <circle cx="22" cy="16" r="4.4" fill="#2E1F5E" stroke={BRASS_HI} strokeWidth="1" />
      <path
        d="M22 16C22 15 23.6 15.2 23.5 16.4C23.3 18 20.6 17.8 20.5 15.8C20.5 13.6 23.6 13 24.8 14.8"
        fill="none"
        stroke="#A78BFA"
        strokeWidth="1.3"
        strokeLinecap="round"
      />
      {/* Ticking hands above the drum */}
      <path d="M16 8V4.6M16 8L18.8 5.8" stroke={INK} strokeWidth="2.6" strokeLinecap="round" />
      <path d="M16 8V4.6M16 8L18.8 5.8" stroke={BRASS_HI} strokeWidth="1.2" strokeLinecap="round" />
      <circle cx="16" cy="8.2" r="1.4" fill={IVORY} stroke={INK} strokeWidth="0.7" />
    </g>
  ),

  // ===========================================================================
  // BARREL-ROLL & MOBILITY (5)
  // ===========================================================================
  afterburn_trail: (
    <g>
      {/* Sweeping curved flame plume */}
      <path
        d="M13 18.5C15 11.5 21 8.5 27.5 7C26.5 13.5 23.5 19.5 16.5 22.5Z"
        fill="#F97316"
        stroke={INK}
        strokeWidth="1.25"
        strokeLinejoin="round"
      />
      <path
        d="M13.8 19C16 14 20 11.5 24.5 10.5C23.5 15 20.5 18.5 15.8 20.8Z"
        fill="#FDE047"
      />
      <path
        d="M14 19.2C16 16.2 18.5 14.6 21 14C20 16.8 18 18.6 15.4 19.8Z"
        fill={IVORY}
      />
      {/* Brass jet exhaust nozzle at bottom-left */}
      <path
        d="M5.5 21.5L11.5 15.5L16.5 20.5L10.5 26.5Z"
        fill={STEEL}
        stroke={INK}
        strokeWidth="1.25"
        strokeLinejoin="round"
      />
      <path
        d="M10 17L15 22"
        stroke={BRASS_HI}
        strokeWidth="2.1"
        strokeLinecap="round"
      />
      {/* Trailing spark embers */}
      <circle cx="24.5" cy="21" r="1.2" fill="#FDBA74" />
      <circle cx="19" cy="7.5" r="1.1" fill="#FDE047" />
    </g>
  ),

  slipstream_spark: (
    <g>
      {/* Twin swooping wind arcs */}
      <path
        d="M5.5 13.5C8 7 17.5 5 24 8.5"
        fill="none"
        stroke="#38BDF8"
        strokeWidth="2.3"
        strokeLinecap="round"
      />
      <path
        d="M26.5 18.5C24 25 14.5 27 8 23.5"
        fill="none"
        stroke="#38BDF8"
        strokeWidth="2.3"
        strokeLinecap="round"
      />
      {/* Arrow tips on slipstream arcs */}
      <polygon points="26.5,10 22,6 21.5,10.5" fill="#7DD3FC" stroke={INK} strokeWidth="0.7" />
      <polygon points="5.5,22 10,26 10.5,21.5" fill="#7DD3FC" stroke={INK} strokeWidth="0.7" />
      {/* Sharp central lightning spark */}
      <path
        d="M18.2 7.5L10.8 16.8H15.6L13.5 24.5L21.5 14.6H16.6Z"
        fill="#E0F2FE"
        stroke={INK}
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      <path d="M16.8 10.8L13.3 15.6H16.8L15.4 20.5" fill="none" stroke="#38BDF8" strokeWidth="1" />
    </g>
  ),

  aerobatic_reserve: (
    <g>
      {/* Small golden wing behind tank */}
      <path
        d="M17 12L27.5 8.5L25.5 14.5L17 16Z"
        fill={BRASS_HI}
        stroke={INK}
        strokeWidth="1.15"
        strokeLinejoin="round"
      />
      <path d="M19 13.5L24.5 11.8" stroke={BRASS_LO} strokeWidth="1" strokeLinecap="round" />
      {/* Pressurized air/boost canister */}
      <rect
        x="8"
        y="9.5"
        width="10.5"
        height="16.5"
        rx="4.8"
        fill="#38BDF8"
        stroke={INK}
        strokeWidth="1.3"
      />
      {/* Brass shoulder & valve cap */}
      <path d="M10.5 9.5V6.5H16V9.5Z" fill={BRASS} stroke={INK} strokeWidth="1.1" />
      <rect x="9.5" y="5.5" width="7.5" height="2" rx="0.8" fill={BRASS_HI} stroke={INK} strokeWidth="0.9" />
      {/* Specular shine & pressure strap */}
      <line x1="10.5" y1="12.5" x2="10.5" y2="22.5" stroke={IVORY} strokeWidth="1.5" strokeLinecap="round" opacity="0.85" />
      <rect x="7.8" y="16" width="11" height="2.6" fill={BRASS} stroke={INK} strokeWidth="0.95" />
      {/* Small pressure gauge dial */}
      <circle cx="13.2" cy="17.3" r="2.2" fill={IVORY} stroke={INK} strokeWidth="0.9" />
      <line x1="13.2" y1="17.3" x2="14.5" y2="16.1" stroke="#DC2626" strokeWidth="1" strokeLinecap="round" />
    </g>
  ),

  gyro_stabilizer: (
    <g>
      {/* Outer brass gimbal ring */}
      <circle cx="16" cy="16" r="10.2" fill="none" stroke={INK} strokeWidth="3.6" />
      <circle cx="16" cy="16" r="10.2" fill="none" stroke={BRASS} strokeWidth="2" />
      {/* Diagonal stabilizer axle */}
      <line x1="8.5" y1="8.5" x2="23.5" y2="23.5" stroke={INK} strokeWidth="3.2" strokeLinecap="round" />
      <line x1="8.5" y1="8.5" x2="23.5" y2="23.5" stroke={STEEL_HI} strokeWidth="1.5" strokeLinecap="round" />
      {/* Tilted spinning gyroscope flywheel disc */}
      <ellipse
        cx="16"
        cy="16"
        rx="8.2"
        ry="3.8"
        transform="rotate(-45 16 16)"
        fill="#60A5FA"
        stroke={INK}
        strokeWidth="1.25"
      />
      <ellipse
        cx="16"
        cy="16"
        rx="5.2"
        ry="2"
        transform="rotate(-45 16 16)"
        fill="none"
        stroke={IVORY}
        strokeWidth="1.1"
      />
      {/* Central bearing hub */}
      <circle cx="16" cy="16" r="2.5" fill={BRASS_HI} stroke={INK} strokeWidth="1" />
      <circle cx="16" cy="16" r="0.9" fill={INK} />
    </g>
  ),

  windshear_magnet: (
    <g>
      {/* Magnetic pull field arcs */}
      <path d="M19.5 12.5C22.2 12.5 23.5 14 23.5 16C23.5 18 22.2 19.5 19.5 19.5" fill="none" stroke={BRASS_HI} strokeWidth="1.3" strokeLinecap="round" />
      <path d="M22.5 9.5C26.2 10.5 27.5 13.2 27.5 16C27.5 18.8 26.2 21.5 22.5 22.5" fill="none" stroke="#FBBF24" strokeWidth="1.2" strokeLinecap="round" opacity="0.8" />
      {/* Horseshoe magnet U-body facing right */}
      <path
        d="M19 8.5H13.5C8.5 8.5 5.5 11.8 5.5 16C5.5 20.2 8.5 23.5 13.5 23.5H19V19.2H13.8C11.3 19.2 9.8 17.8 9.8 16C9.8 14.2 11.3 12.8 13.8 12.8H19Z"
        fill="#DC2626"
        stroke={INK}
        strokeWidth="1.3"
        strokeLinejoin="round"
      />
      {/* Machined silver-brass pole tips */}
      <rect x="16.2" y="8.5" width="4.2" height="4.3" rx="0.6" fill={STEEL_HI} stroke={INK} strokeWidth="1.1" />
      <rect x="16.2" y="19.2" width="4.2" height="4.3" rx="0.6" fill={STEEL_HI} stroke={INK} strokeWidth="1.1" />
      {/* Pulled brass scrip sparks */}
      <circle cx="26.5" cy="12.5" r="1.35" fill="#FDE047" stroke={INK} strokeWidth="0.6" />
      <circle cx="26.5" cy="19.5" r="1.35" fill="#FDE047" stroke={INK} strokeWidth="0.6" />
    </g>
  ),

  // ===========================================================================
  // BARREL ORDER & TRIGGER BENDERS (8)
  // ===========================================================================
  hairpin_capacitor: (
    <g>
      {/* Tall inverted-U brass hairpin coil */}
      <path
        d="M10.5 23.5V12C10.5 8 13 6 16 6C19 6 21.5 8 21.5 12V23.5"
        fill="none"
        stroke={INK}
        strokeWidth="4.4"
        strokeLinecap="round"
      />
      <path
        d="M10.5 23.5V12C10.5 8 13 6 16 6C19 6 21.5 8 21.5 12V23.5"
        fill="none"
        stroke={BRASS_HI}
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      {/* Twin capacitor base plates */}
      <rect x="6.5" y="21.5" width="7.2" height="3.6" rx="1" fill="#F59E0B" stroke={INK} strokeWidth="1.1" />
      <rect x="18.3" y="21.5" width="7.2" height="3.6" rx="1" fill="#F59E0B" stroke={INK} strokeWidth="1.1" />
      {/* Glowing gap discharge arc between legs */}
      <path
        d="M11.8 15.5L15 13.5L14.5 16.5L17.5 14.5L20.2 16"
        fill="none"
        stroke={IVORY}
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="16" cy="15" r="1.3" fill="#FEF08A" />
    </g>
  ),

  shrapnel_fuse: (
    <g>
      {/* Curly burning fuse cord */}
      <path
        d="M16 10.5C16.5 7 20.5 6.5 22.8 8.5"
        fill="none"
        stroke={CREAM}
        strokeWidth="2"
        strokeLinecap="round"
      />
      {/* Sizzling star-spark at fuse tip */}
      <polygon
        points="24.2,4.5 25.2,7.6 28.2,7.5 25.8,9.4 26.8,12.4 24.2,10.6 21.6,12.4 22.6,9.4 20.2,7.5 23.2,7.6"
        fill="#FDE047"
        stroke="#EA580C"
        strokeWidth="0.9"
      />
      <circle cx="24.2" cy="8.8" r="1.2" fill={IVORY} />
      {/* Brass timed artillery nose-fuse cone */}
      <path
        d="M10.5 11.5H19.5L22.5 23.5H7.5Z"
        fill="#F97316"
        stroke={INK}
        strokeWidth="1.25"
        strokeLinejoin="round"
      />
      {/* Machined brass timing rings */}
      <rect x="9.6" y="13.5" width="10.8" height="2.4" rx="0.6" fill={BRASS_HI} stroke={INK} strokeWidth="0.9" />
      <rect x="8.5" y="18.2" width="13" height="2.6" rx="0.6" fill={BRASS} stroke={INK} strokeWidth="0.9" />
      {/* Base flange */}
      <rect x="6.5" y="22.8" width="17" height="2.8" rx="1" fill={STEEL} stroke={INK} strokeWidth="1" />
    </g>
  ),

  lone_wolf: (
    <g>
      <circle cx="16" cy="16" r="11" fill="#2A1808" stroke={INK} strokeWidth="2.4" />
      <circle cx="16" cy="16" r="10.2" fill="none" stroke="#F59E0B" strokeWidth="1.6" />
      <path
        d="M10.5 19.5 L11.8 10.5 L14.8 13.4 L17.2 13.4 L20.2 10.5 L21.5 19.5 L16 23.2 Z"
        fill="#F59E0B"
        stroke={INK}
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <circle cx="13.8" cy="16.4" r="1.1" fill="#FFFBEB" />
      <circle cx="18.2" cy="16.4" r="1.1" fill="#FFFBEB" />
      <path d="M14.6 19.5 L16 20.8 L17.4 19.5" fill="none" stroke="#FFFBEB" strokeWidth="1.2" strokeLinecap="round" />
    </g>
  ),

  palindrome_feed: (
    <g>
      {/* Top forward arrow curving right */}
      <path
        d="M7.5 13.5C9 8.2 15.5 6.5 21.5 9.5"
        fill="none"
        stroke={INK}
        strokeWidth="4"
        strokeLinecap="round"
      />
      <path
        d="M7.5 13.5C9 8.2 15.5 6.5 21.5 9.5"
        fill="none"
        stroke="#C084FC"
        strokeWidth="2.3"
        strokeLinecap="round"
      />
      <polygon points="25.2,11.6 19.6,12.4 21.5,6.8" fill="#E9D5FF" stroke={INK} strokeWidth="1" strokeLinejoin="round" />
      {/* Bottom reverse arrow curving left */}
      <path
        d="M24.5 18.5C23 23.8 16.5 25.5 10.5 22.5"
        fill="none"
        stroke={INK}
        strokeWidth="4"
        strokeLinecap="round"
      />
      <path
        d="M24.5 18.5C23 23.8 16.5 25.5 10.5 22.5"
        fill="none"
        stroke={BRASS_HI}
        strokeWidth="2.3"
        strokeLinecap="round"
      />
      <polygon points="6.8,20.4 12.4,19.6 10.5,25.2" fill={IVORY} stroke={INK} strokeWidth="1" strokeLinejoin="round" />
      {/* Central chamber jewel */}
      <circle cx="16" cy="16" r="3.6" fill="#581C87" stroke={BRASS_HI} strokeWidth="1.2" />
      <circle cx="16" cy="16" r="1.4" fill={IVORY} />
    </g>
  ),

  first_strike_primer: (
    <g>
      {/* Double symmetrical muzzle-flash starburst prongs */}
      <path
        d="M16 14L10 6L14 12.5L6.5 11.5L13 15.8L16 14ZM16 14L22 6L18 12.5L25.5 11.5L19 15.8L16 14Z"
        fill="#FDE047"
        stroke={INK}
        strokeWidth="1.1"
        strokeLinejoin="round"
      />
      <path d="M16 14L13.5 8.5M16 14L18.5 8.5" stroke={IVORY} strokeWidth="1.4" strokeLinecap="round" />
      {/* Twin brass percussion primer casings at base */}
      <rect x="8.5" y="16.5" width="6.2" height="9" rx="1.2" fill="#F59E0B" stroke={INK} strokeWidth="1.2" />
      <rect x="17.3" y="16.5" width="6.2" height="9" rx="1.2" fill="#F59E0B" stroke={INK} strokeWidth="1.2" />
      {/* Primer caps */}
      <circle cx="11.6" cy="21.5" r="1.7" fill={BRASS_HI} stroke={INK} strokeWidth="0.85" />
      <circle cx="20.4" cy="21.5" r="1.7" fill={BRASS_HI} stroke={INK} strokeWidth="0.85" />
    </g>
  ),

  brass_metronome: (
    <g>
      {/* Golden acoustic beat arcs */}
      <path d="M6.5 11C5.2 13 5.2 15.5 6.5 17.5" fill="none" stroke="#FDE047" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M25.5 11C26.8 13 26.8 15.5 25.5 17.5" fill="none" stroke="#FDE047" strokeWidth="1.5" strokeLinecap="round" />
      {/* Pyramid brass-bound housing */}
      <path
        d="M13 6.5H19L23.5 25.5H8.5Z"
        fill="#B45309"
        stroke={INK}
        strokeWidth="1.3"
        strokeLinejoin="round"
      />
      {/* Ivory scale plate inside */}
      <path d="M14 9.5H18L19.5 21H12.5Z" fill={CREAM} stroke={INK} strokeWidth="0.9" />
      {/* Base trim */}
      <rect x="7.5" y="22.8" width="17" height="3" rx="0.9" fill={BRASS_HI} stroke={INK} strokeWidth="1" />
      {/* Swinging pendulum wand + sliding brass weight */}
      <line x1="16" y1="22.2" x2="22.8" y2="8.5" stroke={INK} strokeWidth="2.8" strokeLinecap="round" />
      <line x1="16" y1="22.2" x2="22.8" y2="8.5" stroke={IVORY} strokeWidth="1.3" strokeLinecap="round" />
      <polygon points="18.2,13.2 21.8,11.6 22.8,14.8 19.2,16.4" fill="#FBBF24" stroke={INK} strokeWidth="0.95" />
    </g>
  ),

  deadeye_hover: (
    <g>
      {/* Stabilized hover wing-bars */}
      <path
        d="M4.5 14.5H10.5V17.5H5.5L4.5 14.5ZM27.5 14.5H21.5V17.5H26.5L27.5 14.5Z"
        fill={BRASS_HI}
        stroke={INK}
        strokeWidth="1.1"
        strokeLinejoin="round"
      />
      {/* Optical gunsight ring */}
      <circle cx="16" cy="16" r="7.5" fill="#3B0D18" stroke={INK} strokeWidth="2.6" />
      <circle cx="16" cy="16" r="7.5" fill="none" stroke={BRASS} strokeWidth="1.4" />
      {/* Precision crosshair lines */}
      <path d="M16 5.5V11.2M16 20.8V26.5M9.5 16H11.5M20.5 16H22.5" stroke={IVORY} strokeWidth="1.4" strokeLinecap="round" />
      {/* Luminous ruby deadeye center */}
      <circle cx="16" cy="16" r="2.7" fill="#F43F5E" stroke={INK} strokeWidth="0.9" />
      <circle cx="15.2" cy="15.1" r="0.95" fill={IVORY} />
    </g>
  ),

  split_manifold: (
    <g>
      {/* Y-shaped twin brass manifold pipe */}
      <path
        d="M16 25V16.5L9.5 9.5M16 16.5L22.5 9.5"
        fill="none"
        stroke={INK}
        strokeWidth="6.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M16 25V16.5L9.5 9.5M16 16.5L22.5 9.5"
        fill="none"
        stroke="#34D399"
        strokeWidth="3.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M16 24V16.5L10.3 10.3M16 16.5L21.7 10.3"
        fill="none"
        stroke="#A7F3D0"
        strokeWidth="1.1"
        strokeLinecap="round"
      />
      {/* Brass pipe flanges on all three ports */}
      <rect x="12.2" y="23.2" width="7.6" height="2.8" rx="0.8" fill={BRASS_HI} stroke={INK} strokeWidth="1" />
      <rect x="6.5" y="7.8" width="6.2" height="2.8" rx="0.8" transform="rotate(-45 9.6 9.2)" fill={BRASS_HI} stroke={INK} strokeWidth="1" />
      <rect x="19.3" y="7.8" width="6.2" height="2.8" rx="0.8" transform="rotate(45 22.4 9.2)" fill={BRASS_HI} stroke={INK} strokeWidth="1" />
      {/* Center split bolt */}
      <circle cx="16" cy="16.8" r="1.5" fill={IVORY} stroke={INK} strokeWidth="0.7" />
    </g>
  ),

  spring_loaded_breech: (
    <g>
      {/* Coiled compression spring on left */}
      <path
        d="M6 12L9.5 20L12.5 12L15.5 20L18 13.5"
        fill="none"
        stroke={INK}
        strokeWidth="3.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M6 12L9.5 20L12.5 12L15.5 20L18 13.5"
        fill="none"
        stroke="#7DD3FC"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Left spring backplate */}
      <rect x="5" y="10.5" width="2.4" height="11" rx="0.8" fill={STEEL} stroke={INK} strokeWidth="1" />
      {/* Notched heavy brass breech block */}
      <path
        d="M17.5 9.5H23.5L26.8 16L23.5 22.5H17.5V19H19.8V13H17.5Z"
        fill={BRASS}
        stroke={INK}
        strokeWidth="1.25"
        strokeLinejoin="round"
      />
      {/* Snap highlight on breech nose */}
      <path d="M21.8 12.2L24.2 16L21.8 19.8" fill="none" stroke={IVORY} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </g>
  ),

  // ===========================================================================
  // ELEMENTAL & CRIT (6)
  // ===========================================================================
  thermal_shock: (
    <g>
      {/* Left half: curling hot flame */}
      <path
        d="M15.2 25.5C9.5 25.2 6.5 21 6.8 15.8C7 11.8 10 9.5 13 6.2C12.8 10.2 15.2 12 15.2 16Z"
        fill="#FB923C"
        stroke={INK}
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      <path d="M13.5 22.5C10.5 21.8 9.4 19 10.5 15.5C11.5 17.5 13.2 18.2 13.8 20.5Z" fill="#FEF08A" />
      {/* Right half: sharp jagged ice shard */}
      <path
        d="M16.8 6.2L24.5 12L21.8 16.2L25.2 20L16.8 25.5Z"
        fill="#38BDF8"
        stroke={INK}
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      <path d="M18.2 9.8L22.2 12.8L18.2 16.5Z" fill="#E0F2FE" />
      {/* Central explosive steam-clash cloud */}
      <circle cx="16" cy="15.8" r="3.6" fill={IVORY} stroke={INK} strokeWidth="1.1" />
      <circle cx="13.8" cy="14" r="1.8" fill={IVORY} />
      <circle cx="18.3" cy="17.4" r="1.6" fill={IVORY} />
    </g>
  ),

  conductive_coupling: (
    <g>
      {/* Forked lightning arc connecting the two copper pylons */}
      <path
        d="M10.5 10.5L16.5 13.5L14.2 17.5L21.5 21.5"
        fill="none"
        stroke={INK}
        strokeWidth="4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M10.5 10.5L16.5 13.5L14.2 17.5L21.5 21.5"
        fill="none"
        stroke="#7DD3FC"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Secondary branch spark */}
      <path d="M15.8 14L20.5 11.2M15.2 17.2L11.5 21" fill="none" stroke={IVORY} strokeWidth="1.3" strokeLinecap="round" />
      {/* Top-left brass-copper conduit node */}
      <circle cx="9.8" cy="9.8" r="3.8" fill={BRASS} stroke={INK} strokeWidth="1.2" />
      <circle cx="9.8" cy="9.8" r="1.5" fill={IVORY} />
      {/* Bottom-right brass-copper conduit node */}
      <circle cx="22.2" cy="22.2" r="3.8" fill={BRASS} stroke={INK} strokeWidth="1.2" />
      <circle cx="22.2" cy="22.2" r="1.5" fill={IVORY} />
    </g>
  ),

  cryo_prism: (
    <g>
      {/* Four outward frost shards */}
      <polygon points="6.2,6.2 11.5,9.2 9.2,11.5" fill="#A5F3FC" stroke={INK} strokeWidth="0.9" />
      <polygon points="25.8,6.2 22.8,11.5 20.5,9.2" fill="#A5F3FC" stroke={INK} strokeWidth="0.9" />
      <polygon points="6.2,25.8 9.2,20.5 11.5,22.8" fill="#A5F3FC" stroke={INK} strokeWidth="0.9" />
      <polygon points="25.8,25.8 20.5,22.8 22.8,20.5" fill="#A5F3FC" stroke={INK} strokeWidth="0.9" />
      {/* Central faceted hexagonal ice prism */}
      <polygon
        points="16,5.8 22.2,11.5 22.2,20.5 16,26.2 9.8,20.5 9.8,11.5"
        fill="#22D3EE"
        stroke={INK}
        strokeWidth="1.25"
        strokeLinejoin="round"
      />
      {/* Lit left crystal facet */}
      <polygon points="16,5.8 16,26.2 9.8,20.5 9.8,11.5" fill="#CFFAFE" fillOpacity="0.65" />
      <polygon points="16,10 19.2,16 16,22 12.8,16" fill={IVORY} fillOpacity="0.85" />
    </g>
  ),

  volatile_primer: (
    <g>
      {/* Sharp 8-point crimson-gold splash detonation burst */}
      <polygon
        points="16,4.2 18.4,10.5 24.8,7.2 21.5,13.6 27.8,16 21.5,18.4 24.8,24.8 18.4,21.5 16,27.8 13.6,21.5 7.2,24.8 10.5,18.4 4.2,16 10.5,13.6 7.2,7.2 13.6,10.5"
        fill="#F43F5E"
        stroke={INK}
        strokeWidth="1.15"
        strokeLinejoin="round"
      />
      {/* Brass percussion cap ring */}
      <circle cx="16" cy="16" r="5" fill={BRASS_HI} stroke={INK} strokeWidth="1.15" />
      {/* White-hot primer core */}
      <circle cx="16" cy="16" r="2.5" fill={IVORY} />
    </g>
  ),

  static_siphon: (
    <g>
      {/* Heraldic brass-rimmed shield in lower half */}
      <path
        d="M8.5 12.5H23.5V18C23.5 22.2 19.8 25 16 26.8C12.2 25 8.5 22.2 8.5 18Z"
        fill="#0284C7"
        stroke={INK}
        strokeWidth="1.3"
        strokeLinejoin="round"
      />
      <path
        d="M10.4 14.3H21.6V17.9C21.6 21 18.8 23.2 16 24.6C13.2 23.2 10.4 21 10.4 17.9Z"
        fill="none"
        stroke={BRASS_HI}
        strokeWidth="1"
      />
      {/* Lightning siphon feeding directly into the shield core */}
      <path
        d="M18.2 4.8L12.2 13.8H16.2L14 21.2L20.5 12H16.5Z"
        fill="#FEF08A"
        stroke={INK}
        strokeWidth="1.15"
        strokeLinejoin="round"
      />
    </g>
  ),

  acid_reservoir: (
    <g>
      {/* Glass sight-cylinder housing */}
      <rect x="9.2" y="8.5" width="13.6" height="15" rx="2.2" fill="#0A2E1A" stroke={INK} strokeWidth="1.25" />
      {/* Bubbling acid green fill */}
      <path
        d="M10 14.2C12.4 13.2 15.2 15.2 22 13.8V22.7H10Z"
        fill="#4ADE80"
      />
      {/* Rising acid bubbles */}
      <circle cx="13.5" cy="18.8" r="1.45" fill="#DCFCE7" />
      <circle cx="18" cy="16.8" r="1.15" fill="#DCFCE7" />
      <circle cx="16.2" cy="11.5" r="1.1" fill="#86EFAC" />
      {/* Glass highlight bar */}
      <line x1="11.6" y1="10.2" x2="11.6" y2="21.8" stroke={IVORY} strokeWidth="1.2" strokeLinecap="round" opacity="0.7" />
      {/* Heavy riveted brass end-caps */}
      <rect x="7.8" y="6.2" width="16.4" height="3.2" rx="1" fill={BRASS} stroke={INK} strokeWidth="1.1" />
      <rect x="7.8" y="22.6" width="16.4" height="3.2" rx="1" fill={BRASS} stroke={INK} strokeWidth="1.1" />
      <circle cx="10.2" cy="7.8" r="0.7" fill={IVORY} />
      <circle cx="21.8" cy="7.8" r="0.7" fill={IVORY} />
      <circle cx="10.2" cy="24.2" r="0.7" fill={IVORY} />
      <circle cx="21.8" cy="24.2" r="0.7" fill={IVORY} />
    </g>
  ),

  // ===========================================================================
  // SUSTAIN & SURVIVABILITY (6)
  // ===========================================================================
  salvage_rivets: (
    <g>
      {/* Top-left flanking brass rivet */}
      <path d="M9 12H12V16.5H9Z" fill={BRASS_LO} stroke={INK} strokeWidth="1" />
      <path d="M6.2 12.2C6.2 9.2 8.2 7.5 10.5 7.5C12.8 7.5 14.8 9.2 14.8 12.2Z" fill={BRASS} stroke={INK} strokeWidth="1.15" />
      {/* Top-right flanking brass rivet */}
      <path d="M20 12H23V16.5H20Z" fill={BRASS_LO} stroke={INK} strokeWidth="1" />
      <path d="M17.2 12.2C17.2 9.2 19.2 7.5 21.5 7.5C23.8 7.5 25.8 9.2 25.8 12.2Z" fill={BRASS} stroke={INK} strokeWidth="1.15" />
      {/* Foreground hero repair rivet */}
      <rect x="13.5" y="18.2" width="5" height="7" rx="1.2" fill={STEEL} stroke={INK} strokeWidth="1.2" />
      <path
        d="M9.6 18.8C9.6 14.5 12.4 12.2 16 12.2C19.6 12.2 22.4 14.5 22.4 18.8Z"
        fill="#34D399"
        stroke={INK}
        strokeWidth="1.3"
        strokeLinejoin="round"
      />
      {/* Specular gleam on dome */}
      <path d="M12.5 16.4C13.2 14.8 14.4 14 16 14" fill="none" stroke={IVORY} strokeWidth="1.5" strokeLinecap="round" />
    </g>
  ),

  brass_bulkhead: (
    <g>
      {/* Heavy vaulted armored bulkhead door */}
      <rect x="7" y="6.5" width="18" height="19" rx="3.2" fill={BRASS} stroke={INK} strokeWidth="1.35" />
      {/* Inner recessed armor plate */}
      <rect x="9.6" y="9.1" width="12.8" height="13.8" rx="1.6" fill="#92400E" stroke={INK} strokeWidth="1" />
      {/* Diagonal reinforcement cross-braces */}
      <path d="M10.4 10L21.6 22M21.6 10L10.4 22" stroke={BRASS_HI} strokeWidth="1.5" strokeLinecap="round" />
      {/* Central bulkhead wheel-lock */}
      <circle cx="16" cy="16" r="3.2" fill={BRASS_HI} stroke={INK} strokeWidth="1.1" />
      <circle cx="16" cy="16" r="1.2" fill={INK} />
      {/* Four corner frame bolts */}
      <circle cx="8.6" cy="8.2" r="0.9" fill={IVORY} />
      <circle cx="23.4" cy="8.2" r="0.9" fill={IVORY} />
      <circle cx="8.6" cy="23.8" r="0.9" fill={IVORY} />
      <circle cx="23.4" cy="23.8" r="0.9" fill={IVORY} />
    </g>
  ),

  gilded_plating: (
    <g>
      {/* Bottom overlapping gilded chevron plate */}
      <path
        d="M6.5 18.8L16 24.8L25.5 18.8L24.2 15.2L16 20.4L7.8 15.2Z"
        fill="#B45309"
        stroke={INK}
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      {/* Middle gilded chevron plate */}
      <path
        d="M6 14L16 20L26 14L24.5 10.4L16 15.6L7.5 10.4Z"
        fill="#F59E0B"
        stroke={INK}
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      {/* Top gleaming gilded crown plate */}
      <path
        d="M6.5 9.2L16 15.2L25.5 9.2L23.2 6.4L16 11L8.8 6.4Z"
        fill="#FDE047"
        stroke={INK}
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      {/* Beveled glint */}
      <path d="M10 8.5L16 12.4L19 10.5" fill="none" stroke={IVORY} strokeWidth="1.2" strokeLinecap="round" />
    </g>
  ),

  field_canteen: (
    <g>
      {/* Threaded brass neck & screw-cap */}
      <rect x="13.2" y="5.2" width="5.6" height="3.2" rx="0.9" fill={BRASS_HI} stroke={INK} strokeWidth="1.1" />
      <path d="M19 6.8C21 6.8 21.8 8.2 21.4 10" fill="none" stroke={BRASS_HI} strokeWidth="1.2" strokeLinecap="round" />
      {/* Round field flask body */}
      <circle cx="16" cy="17.2" r="8.4" fill="#10B981" stroke={INK} strokeWidth="1.35" />
      {/* Crossed leather harness straps */}
      <path d="M9.6 11.8L22.4 22.6M22.4 11.8L9.6 22.6" stroke="#78350F" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M9.6 11.8L22.4 22.6M22.4 11.8L9.6 22.6" stroke={BRASS} strokeWidth="0.9" strokeDasharray="1.8 1.8" />
      {/* Center brass medallion with medic cross */}
      <circle cx="16" cy="17.2" r="3.4" fill={IVORY} stroke={INK} strokeWidth="1" />
      <path d="M16 15.1V19.3M13.9 17.2H18.1" stroke="#059669" strokeWidth="1.7" strokeLinecap="round" />
    </g>
  ),

  emergency_chute: (
    <g>
      {/* Taut shroud lines converging to harness ring */}
      <path
        d="M7 15.2L15 24M12.5 14.5L15.6 24M19.5 14.5L16.4 24M25 15.2L17 24"
        stroke={CREAM}
        strokeWidth="1.15"
        strokeLinecap="round"
      />
      {/* Billowing crimson & ivory silk canopy */}
      <path
        d="M5.5 15.5C5.5 9.2 10 5.8 16 5.8C22 5.8 26.5 9.2 26.5 15.5C24.2 14.2 22 14.2 20 15.5C18.2 14.2 13.8 14.2 12 15.5C10 14.2 7.8 14.2 5.5 15.5Z"
        fill="#F43F5E"
        stroke={INK}
        strokeWidth="1.3"
        strokeLinejoin="round"
      />
      {/* Ivory center gore panel */}
      <path
        d="M12.2 15.2C12.5 10.2 14 6.5 16 6.2C18 6.5 19.5 10.2 19.8 15.2C18 14.2 14 14.2 12.2 15.2Z"
        fill={IVORY}
        stroke={INK}
        strokeWidth="0.95"
      />
      {/* Brass D-ring harness clasp */}
      <circle cx="16" cy="24.5" r="2.2" fill="none" stroke={BRASS_HI} strokeWidth="1.8" />
    </g>
  ),

  rivet_patch_kit: (
    <g>
      {/* Tilted stitched saddle-leather backing */}
      <rect
        x="7"
        y="7.5"
        width="18"
        height="17"
        rx="2.6"
        transform="rotate(-8 16 16)"
        fill="#78350F"
        stroke={INK}
        strokeWidth="1.25"
      />
      {/* Riveted steel-blue hull patch plate */}
      <rect
        x="8.2"
        y="8.8"
        width="15.6"
        height="14.4"
        rx="1.8"
        transform="rotate(6 16 16)"
        fill="#60A5FA"
        stroke={INK}
        strokeWidth="1.25"
      />
      {/* Corner rivets */}
      <circle cx="10.8" cy="11" r="1" fill={BRASS_HI} stroke={INK} strokeWidth="0.6" />
      <circle cx="21.5" cy="12" r="1" fill={BRASS_HI} stroke={INK} strokeWidth="0.6" />
      <circle cx="10.4" cy="20" r="1" fill={BRASS_HI} stroke={INK} strokeWidth="0.6" />
      <circle cx="21" cy="21" r="1" fill={BRASS_HI} stroke={INK} strokeWidth="0.6" />
      {/* Bold ivory repair cross */}
      <path d="M16 12.2V19.8M12.2 16H19.8" stroke={IVORY} strokeWidth="2.5" strokeLinecap="round" />
    </g>
  ),

  // ===========================================================================
  // MAP & ECONOMY (5)
  // ===========================================================================
  barons_signet: (
    <g>
      {/* Chunky gold ring band */}
      <ellipse cx="16" cy="18.8" rx="8.6" ry="6.6" fill="none" stroke={INK} strokeWidth="5.4" />
      <ellipse cx="16" cy="18.8" rx="8.6" ry="6.6" fill="none" stroke="#F59E0B" strokeWidth="3.2" />
      <ellipse cx="16" cy="18.5" rx="8.6" ry="6.4" fill="none" stroke="#FDE047" strokeWidth="1" />
      {/* Wide signet bezel plaque at top */}
      <ellipse cx="16" cy="11.5" rx="7.6" ry="5.3" fill={BRASS_HI} stroke={INK} strokeWidth="1.25" />
      <ellipse cx="16" cy="11.5" rx="5.5" ry="3.6" fill="#B91C1C" stroke={INK} strokeWidth="0.85" />
      {/* Tiny stamped Baron feline crown */}
      <path
        d="M12.4 13L13.2 9.4L15 11.2L16 9L17 11.2L18.8 9.4L19.6 13Z"
        fill="#FEF08A"
        stroke={INK}
        strokeWidth="0.55"
        strokeLinejoin="round"
      />
    </g>
  ),

  scavengers_habit: (
    <g>
      {/* Gleaming brass scrip coin clutched in the hook */}
      <circle cx="19.5" cy="20.2" r="5.6" fill="#FBBF24" stroke={INK} strokeWidth="1.25" />
      <circle cx="19.5" cy="20.2" r="3.6" fill="none" stroke={IVORY} strokeWidth="0.95" />
      <path d="M17.5 20.5L19.5 18.6L21.5 20.5" fill="none" stroke={INK} strokeWidth="1.15" strokeLinecap="round" strokeLinejoin="round" />
      {/* Curved brass salvage grappling hook / claw */}
      <path
        d="M9.5 6.5V15.5C9.5 20 12.2 22.8 15.8 22.8"
        fill="none"
        stroke={INK}
        strokeWidth="4.2"
        strokeLinecap="round"
      />
      <path
        d="M9.5 6.5V15.5C9.5 20 12.2 22.8 15.8 22.8"
        fill="none"
        stroke={STEEL_HI}
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      {/* Upper claw prong + top ring eye */}
      <path d="M9.5 15.5C11.5 12.5 14.5 11.8 17.2 13.4" fill="none" stroke={STEEL_HI} strokeWidth="2" strokeLinecap="round" />
      <circle cx="9.5" cy="6.8" r="2.2" fill={BRASS_HI} stroke={INK} strokeWidth="1" />
    </g>
  ),

  ace_mechanic: (
    <g>
      {/* Gilded aviator wing-pin behind wrench */}
      <path
        d="M4.8 14.2L13 14.2L16 17.5L19 14.2L27.2 14.2L24.2 19L16 21.8L7.8 19Z"
        fill={BRASS_HI}
        stroke={INK}
        strokeWidth="1.15"
        strokeLinejoin="round"
      />
      {/* Diagonal mechanic's open-end spanner wrench */}
      <path
        d="M10.5 23.2L20.8 12.9"
        stroke={INK}
        strokeWidth="4.6"
        strokeLinecap="round"
      />
      <path
        d="M10.5 23.2L20.8 12.9"
        stroke={STEEL_HI}
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      {/* Open wrench jaw at top-right */}
      <path
        d="M19.2 9.4C20.8 7.8 23.5 7.8 25 9.4L22.5 11.9L24.2 13.6L26.7 11.1C27.2 13.2 26.2 15.4 24 16C21.8 16.5 19.5 15 19 12.8C18.7 11.6 18.8 10.3 19.2 9.4Z"
        fill={STEEL_HI}
        stroke={INK}
        strokeWidth="1.1"
        strokeLinejoin="round"
      />
      {/* Emerald center wing jewel */}
      <circle cx="16" cy="17.2" r="2.6" fill="#34D399" stroke={INK} strokeWidth="1" />
      <circle cx="15.3" cy="16.5" r="0.8" fill={IVORY} />
    </g>
  ),

  warrant_hunter: (
    <g>
      {/* Rolled parchment bounty scroll */}
      <path
        d="M8.5 7.2H22.5V23.2H8.5Z"
        fill={CREAM}
        stroke={INK}
        strokeWidth="1.25"
        strokeLinejoin="round"
      />
      {/* Top & bottom wooden scroll spindles */}
      <rect x="6.5" y="6" width="18" height="2.8" rx="1.2" fill={BRASS} stroke={INK} strokeWidth="1" />
      <rect x="6.5" y="22.4" width="18" height="2.8" rx="1.2" fill={BRASS} stroke={INK} strokeWidth="1" />
      {/* Ink warrant lines */}
      <path d="M11 11.2H20M11 14H17.5" stroke="#78350F" strokeWidth="1.3" strokeLinecap="round" />
      {/* Prominent crimson wax bounty seal with crosshair */}
      <circle cx="19.8" cy="19.2" r="4.6" fill="#E11D48" stroke={INK} strokeWidth="1.15" />
      <circle cx="19.8" cy="19.2" r="2.7" fill="none" stroke="#FDA4AF" strokeWidth="0.9" />
      <path d="M19.8 15.8V22.6M16.4 19.2H23.2" stroke={IVORY} strokeWidth="1.1" strokeLinecap="round" />
    </g>
  ),

  golden_compass: (
    <g>
      {/* Top pocket-watch suspension loop */}
      <circle cx="16" cy="5.6" r="2.1" fill="none" stroke={BRASS_HI} strokeWidth="1.6" />
      {/* Brass compass casing */}
      <circle cx="16" cy="17.2" r="9.4" fill={BRASS} stroke={INK} strokeWidth="1.3" />
      {/* Warm cream compass dial */}
      <circle cx="16" cy="17.2" r="7.2" fill={CREAM} stroke={INK} strokeWidth="0.95" />
      {/* Cardinal tick marks */}
      <path d="M16 10.6V12.2M16 22.2V23.8M9.4 17.2H11M21 17.2H22.6" stroke={INK} strokeWidth="1.2" strokeLinecap="round" />
      {/* Crimson north needle + dark south needle */}
      <polygon points="20.6,12.6 17.4,18.6 14.6,15.8" fill="#DC2626" stroke={INK} strokeWidth="0.9" strokeLinejoin="round" />
      <polygon points="11.4,21.8 14.6,15.8 17.4,18.6" fill={STEEL_LO} stroke={INK} strokeWidth="0.9" strokeLinejoin="round" />
      {/* Brass center pivot cap */}
      <circle cx="16" cy="17.2" r="1.5" fill={BRASS_HI} stroke={INK} strokeWidth="0.7" />
    </g>
  ),

  marked_card: (
    <g strokeLinejoin="round">
      {/* The card behind, crimson back showing */}
      <path d="M5.6 9.8L15.4 6.2L21.6 23.2L11.8 26.8Z" fill="#9F1239" stroke={INK} strokeWidth="1.2" />
      <path d="M8 11.2L14.6 8.8L19.2 21.8L12.6 24.2Z" fill="none" stroke="#FDA4AF" strokeWidth="0.8" />
      {/* The ace in front */}
      <path d="M14.2 6.4H26V25.6H14.2Z" fill={IVORY} stroke={INK} strokeWidth="1.25" />
      <path d="M20.1 10.4C22.6 13.4 24 14.6 24 16.6C24 18.8 21.4 19.2 20.7 17.8L21.6 21H18.6L19.5 17.8C18.8 19.2 16.2 18.8 16.2 16.6C16.2 14.6 17.6 13.4 20.1 10.4Z" fill={INK} />
      {/* The bent, brass-marked corner */}
      <path d="M26 6.4V11.4L21 6.4Z" fill={BRASS_HI} stroke={INK} strokeWidth="1" />
    </g>
  ),

  // ===========================================================================
  // BOSS RELICS (9)
  // ===========================================================================
  yarn_ball_cannon: (
    <g strokeLinecap="round" strokeLinejoin="round">
      <path d="M4.6 21.4L13.4 14.6L18 20.4L9.2 27.2Z" fill={BRASS} stroke={INK} strokeWidth="1.3" />
      <path d="M7.4 20.6L13 16.2" stroke={BRASS_HI} strokeWidth="1.1" />
      <circle cx="19.8" cy="12.4" r="7.6" fill="#F59E0B" stroke={INK} strokeWidth="1.3" />
      <path d="M13.6 10.4C17.4 7.4 22.4 7.4 26 10.4M12.8 14C17.2 10.4 22.6 10.6 26.8 14.2M15 17.8C18.4 14.8 22 14.8 24.8 17.4" fill="none" stroke="#7C2D12" strokeWidth="1.1" />
      <path d="M25.6 17.2C28.4 20.4 24.4 22.4 26.8 25.4" fill="none" stroke="#FCD34D" strokeWidth="1.4" />
    </g>
  ),

  ante_up: (
    <g>
      {[22.6, 18.6, 14.6, 10.6].map((cy, i) => (
        <g key={cy}>
          <path d={`M6.4 ${cy}V${cy + 2.8}A9.6 3.6 0 0 0 25.6 ${cy + 2.8}V${cy}Z`} fill={i % 2 ? IVORY : '#9F1239'} stroke={INK} strokeWidth="1.1" />
          <ellipse cx="16" cy={cy} rx="9.6" ry="3.6" fill={i % 2 ? IVORY : '#E11D48'} stroke={INK} strokeWidth="1.1" />
        </g>
      ))}
      <path d="M16 8.6L18.6 10.6L16 12.6L13.4 10.6Z" fill="#9F1239" />
    </g>
  ),

  silk_spinneret: (
    <g fill="none" strokeLinecap="round">
      <path d="M16 4.6V27.4M6 10.4L26 21.6M26 10.4L6 21.6" stroke="#E9D5FF" strokeWidth="1.1" />
      <path d="M16 8.4L22.6 12.2V19.8L16 23.6L9.4 19.8V12.2Z" stroke="#E9D5FF" strokeWidth="1.1" />
      <path d="M16 12.4L19.2 14.2V17.8L16 19.6L12.8 17.8V14.2Z" fill="#7E22CE" stroke={IVORY} strokeWidth="1.1" />
      <circle cx="16" cy="16" r="1.5" fill="#F5D0FE" stroke={INK} strokeWidth="0.7" />
    </g>
  ),

  crucible_heart: (
    <g strokeLinejoin="round">
      <path d="M6 14H26L23.4 24.6A3 3 0 0 1 20.4 27H11.6A3 3 0 0 1 8.6 24.6Z" fill={STEEL_LO} stroke={INK} strokeWidth="1.3" />
      <ellipse cx="16" cy="14" rx="10" ry="3" fill="#F97316" stroke={INK} strokeWidth="1.2" />
      <path d="M16 24.4C11.8 21.6 11 19.8 12 18.4C13.2 17 15.2 17.4 16 19C16.8 17.4 18.8 17 20 18.4C21 19.8 20.2 21.6 16 24.4Z" fill="#FB923C" stroke={INK} strokeWidth="0.9" />
      <path d="M12 12.8C10.6 9.6 13.6 8.8 13 5.4C16.4 7.2 15.8 9.4 17.2 9.8C18.4 9.4 18 7.8 18.6 7C21.2 9.6 21 11.4 19.8 13Z" fill="#FDE047" stroke="#C2410C" strokeWidth="1" />
    </g>
  ),

  cracked_bell: (
    <g strokeLinejoin="round" strokeLinecap="round">
      <circle cx="16" cy="6.4" r="2" fill="none" stroke={BRASS_HI} strokeWidth="1.5" />
      <path d="M16 8C21 8 22.4 12.4 22.6 17C22.8 20 24.2 21.4 25.6 22.8H6.4C7.8 21.4 9.2 20 9.4 17C9.6 12.4 11 8 16 8Z" fill={BRASS} stroke={INK} strokeWidth="1.3" />
      <path d="M12.4 12C11.6 14 11.6 16.4 11.4 18.6" fill="none" stroke={BRASS_HI} strokeWidth="1.3" />
      <circle cx="16" cy="25" r="2.2" fill={BRASS_LO} stroke={INK} strokeWidth="1" />
      <path d="M20 22.6L18.2 19L20.4 17L18.6 13.6" fill="none" stroke={INK} strokeWidth="1.5" />
    </g>
  ),

  vault_key: (
    <g strokeLinejoin="round">
      <path d="M14.4 13.4H17.6V27H14.4Z" fill={BRASS} stroke={INK} strokeWidth="1.2" />
      <path d="M17.6 19.4H22V22H20V23.4H22.6V26.4H17.6Z" fill={BRASS_HI} stroke={INK} strokeWidth="1.1" />
      <circle cx="16" cy="10" r="6" fill={BRASS_HI} stroke={INK} strokeWidth="1.3" />
      <circle cx="16" cy="10" r="3" fill="#7F1D1D" stroke={INK} strokeWidth="1" />
      <path d="M16 8.2V11.8M14.2 10H17.8" stroke={BRASS_HI} strokeWidth="1" />
    </g>
  ),

  phase_echo: (
    <g strokeLinejoin="round">
      <path d="M8 6.4L12 15.4L8 13.8L4 15.4Z" transform="translate(1 10)" fill="#4C1D95" stroke="#C4B5FD" strokeWidth="0.9" strokeDasharray="1.6 1.2" />
      <path d="M8 6.4L12 15.4L8 13.8L4 15.4Z" transform="translate(6.4 5)" fill="#7C3AED" stroke="#DDD6FE" strokeWidth="0.9" />
      <path d="M21 4.6L26.4 16.4L21 14.2L15.6 16.4Z" fill={IVORY} stroke={INK} strokeWidth="1.2" />
    </g>
  ),

  angler_lantern: (
    <g strokeLinecap="round" strokeLinejoin="round">
      <path d="M5.4 24C5.4 11 11 5 19.6 6.6" fill="none" stroke={STEEL_HI} strokeWidth="2" />
      <path d="M19.6 6.6V10" stroke={STEEL_HI} strokeWidth="1.4" />
      <circle cx="19.6" cy="17" r="7.2" fill="#5EEAD4" fillOpacity="0.3" />
      <path d="M15.6 12H23.6L24.4 21H14.8Z" fill="#99F6E4" stroke={INK} strokeWidth="1.2" />
      <path d="M14.8 10H24.4V12.4H14.8ZM14 21H25.2V23.6H14Z" fill={BRASS} stroke={INK} strokeWidth="1.1" />
      <circle cx="19.6" cy="16.8" r="2.3" fill={IVORY} stroke="#0F766E" strokeWidth="0.8" />
    </g>
  ),

  noon_prism: (
    <g strokeLinejoin="round" strokeLinecap="round">
      <path d="M4.4 18.6L12 16" stroke={IVORY} strokeWidth="1.8" />
      <path d="M20 15L27.6 11.6" stroke="#FB923C" strokeWidth="1.6" />
      <path d="M21 17H28" stroke="#A3E635" strokeWidth="1.6" />
      <path d="M22 19L27.6 22.4" stroke="#7DD3FC" strokeWidth="1.6" />
      <path d="M16 6.4L25 23.4H7Z" fill="#FEF9C3" fillOpacity="0.92" stroke={INK} strokeWidth="1.3" />
      <path d="M16 6.4L17.6 18.4L7 23.4M17.6 18.4L25 23.4" fill="none" stroke="#CA8A04" strokeWidth="0.9" />
    </g>
  ),
};

export interface RelicCharmProps {
  id: RelicId;
  className?: string;
}

/**
 * Stamped brass-and-cloisonne medallion for a specific Winghound relic.
 * Renders a bespoke emblem per relic inside a family-engraved brass bezel.
 */
export function RelicCharm({ id, className = 'w-11 h-11' }: RelicCharmProps) {
  const def = getRelicDef(id);
  const uid = useId().replace(/:/g, '');
  const well = BUCKET_WELL[def.bucket];
  const bezelGradId = `relic-bezel-${uid}`;
  const wellGradId = `relic-well-${uid}`;
  const shineGradId = `relic-shine-${uid}`;
  const clipId = `relic-clip-${uid}`;

  return (
    <span
      className={`inline-flex items-center justify-center shrink-0 rounded-full drop-shadow-[0_3px_6px_rgba(0,0,0,0.58)] ${className}`}
    >
      <svg viewBox="0 0 40 40" className="w-full h-full overflow-visible" aria-hidden="true">
        <defs>
          <linearGradient id={bezelGradId} x1="15%" y1="8%" x2="85%" y2="92%">
            <stop offset="0%" stopColor="#FFF2C2" />
            <stop offset="32%" stopColor="#E4B558" />
            <stop offset="72%" stopColor="#8F5C19" />
            <stop offset="100%" stopColor="#E9C26D" />
          </linearGradient>
          <radialGradient id={wellGradId} cx="34%" cy="28%" r="74%">
            <stop offset="0%" stopColor={def.accentColor} stopOpacity="0.58" />
            <stop offset="52%" stopColor={well.mid} stopOpacity="0.95" />
            <stop offset="100%" stopColor={well.edge} />
          </radialGradient>
          <linearGradient id={shineGradId} x1="20%" y1="0%" x2="80%" y2="100%">
            <stop offset="0%" stopColor="#FFFDF5" stopOpacity="0.34" />
            <stop offset="55%" stopColor="#FFFDF5" stopOpacity="0" />
          </linearGradient>
          <clipPath id={clipId}>
            <circle cx="20" cy="20" r="15.4" />
          </clipPath>
        </defs>

        {/* Outer stamped brass medallion bezel */}
        <circle cx="20" cy="20" r="18.6" fill={`url(#${bezelGradId})`} stroke={INK} strokeWidth="1.4" />
        {/* Inner engraved bezel recess */}
        <circle cx="20" cy="20" r="15.7" fill={well.edge} stroke={INK} strokeWidth="1" />
        {/* Family rim detail */}
        <BucketRimDetail bucket={def.bucket} />

        {/* Deep cloisonne enamel well + bespoke relic art */}
        <g clipPath={`url(#${clipId})`}>
          <circle cx="20" cy="20" r="15.5" fill={`url(#${wellGradId})`} />
          <ellipse cx="16.5" cy="11.5" rx="11.5" ry="6.2" fill={`url(#${shineGradId})`} />
          <g transform="translate(4 4)">{RELIC_ART[id]}</g>
        </g>

        {/* Crisp inner brass highlight lip */}
        <circle
          cx="20"
          cy="20"
          r="15.5"
          fill="none"
          stroke={BRASS_HI}
          strokeOpacity="0.55"
          strokeWidth="0.75"
        />
      </svg>
    </span>
  );
}
