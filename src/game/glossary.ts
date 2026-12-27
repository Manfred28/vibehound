/**
 * Roguelike Inline Glossary Terms & Tooltips.
 */

export type GlossaryTermId =
  | 'barrel_roll'
  | 'fusion'
  | 'reserve'
  | 'tune_up'
  | 'retrofit'
  | 'overcharge'
  | 'armor_shell'
  | 'armor_broken'
  | 'crowded_hits';

export interface GlossaryEntry {
  title: string;
  body: string;
}

export const GLOSSARY: Record<GlossaryTermId, GlossaryEntry> = {
  barrel_roll: {
    title: 'Barrel-Roll',
    body: 'Press Space or Shift for a quick boost dash with 0.22s of full bullet invulnerability (~0.9s cooldown).',
  },
  fusion: {
    title: 'Duplicate Fusion',
    body: 'Drafting or buying a module you already own fuses it into its + version with mechanical upgrades.',
  },
  reserve: {
    title: 'Wing Reserve',
    body: '2 spare clamp slots beneath your barrel for banking combo pieces until you unlock more slots or partners.',
  },
  tune_up: {
    title: 'Field Tune-Up',
    body: 'Lightweight per-slot enchantments or airframe tweaks earned at Sky Events, and at some Field Hangars until you have one on a chamber.',
  },
  retrofit: {
    title: 'Airframe Retrofit',
    body: 'Run-defining barrel architecture upgrades awarded alongside +2 Barrel Slots after beating an Act Boss.',
  },
  overcharge: {
    title: 'Overcharge Compression',
    body: 'When huge trigger chains exceed frame limits, excess shots fold into fewer, glowing Overcharged shots with bonus damage.',
  },
  armor_shell: {
    title: 'Armor Shell',
    body: 'Heavy foes wear riveted plating that softens hits until broken. Piercing and Corrosive rounds crack armor fast.',
  },
  armor_broken: {
    title: 'Armor Broken',
    body: 'Shattering an Armor Shell leaves the target exposed to +25% bonus damage for 4 seconds.',
  },
  crowded_hits: {
    title: 'Crowded Hits',
    body: 'After 12 hits from one volley, more hits on the same foe deal 35%.',
  },
};

export const GLOSSARY_INLINE_TOKENS: ReadonlyArray<{
  token: string;
  label: string;
  id: GlossaryTermId;
}> = [
  { token: 'Barrel-Roll', label: 'Barrel-Roll', id: 'barrel_roll' },
  { token: 'Overcharge Compression', label: 'Overcharge Compression', id: 'overcharge' },
  { token: 'Overcharge', label: 'Overcharge', id: 'overcharge' },
  { token: 'Wing Reserve', label: 'Wing Reserve', id: 'reserve' },
  { token: 'Field Tune-Up', label: 'Field Tune-Up', id: 'tune_up' },
  { token: 'Airframe Retrofit', label: 'Airframe Retrofit', id: 'retrofit' },
  { token: 'Armor Broken', label: 'Armor Broken', id: 'armor_broken' },
  { token: 'Armor Shell', label: 'Armor Shell', id: 'armor_shell' },
  { token: 'Crowded Hits', label: 'Crowded Hits', id: 'crowded_hits' },
];

export const HANGAR_GLOSSARY: Record<string, GlossaryEntry> = GLOSSARY;
