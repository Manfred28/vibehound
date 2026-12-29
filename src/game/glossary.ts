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
  | 'crowded_hits'
  | 'reload'
  | 'recharge';

export interface GlossaryEntry {
  title: string;
  body: string;
}

export const GLOSSARY: Record<GlossaryTermId, GlossaryEntry> = {
  barrel_roll: {
    title: 'Barrel-Roll',
    body: 'Press Space or Shift to dash. Bullets cannot hurt you for 0.22s. Ready again after about 0.9s.',
  },
  fusion: {
    title: 'Duplicate Fusion',
    body: 'Drafting or buying a module you already own turns it into its stronger + version.',
  },
  reserve: {
    title: 'Wing Reserve',
    body: 'Pouches under your barrel for modules you want to keep for later. They do not fire on their own.',
  },
  tune_up: {
    title: 'Field Tune-Up',
    body: 'A small upgrade for one chamber or for the plane. Earned at Sky Events, and at some Field Hangars until you have one on a chamber.',
  },
  retrofit: {
    title: 'Refit',
    body: 'A big, permanent change to how your barrel works. You get one, and 2 more slots, for beating an Act Boss.',
  },
  overcharge: {
    title: 'Overcharge Compression',
    body: 'When there would be too many shots at once, some are merged into fewer, glowing shots that hit harder.',
  },
  armor_shell: {
    title: 'Armor Shell',
    body: 'Heavy foes wear armor that weakens your hits until it breaks. Piercing shots and Acid break it fast.',
  },
  armor_broken: {
    title: 'Armor Broken',
    body: 'A foe whose armor just broke takes +25% damage for 4s.',
  },
  crowded_hits: {
    title: 'Crowded Hits',
    body: 'After 12 hits from one volley, more hits on the same foe deal half damage, and after 24 a quarter.',
  },
  reload: {
    title: 'Reload',
    body: 'How often a gun fires. Lower reload means more volleys per second.',
  },
  recharge: {
    title: 'Recharge',
    body: 'How long a linked gun needs to get back to full power (half its reload). Firing sooner still shoots, at the share it has recharged.',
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
  { token: 'Reload', label: 'Reload', id: 'reload' },
  { token: 'reload', label: 'reload', id: 'reload' },
  { token: 'Recharge', label: 'Recharge', id: 'recharge' },
  { token: 'recharges', label: 'recharges', id: 'recharge' },
  { token: 'recharge', label: 'recharge', id: 'recharge' },
];

export const HANGAR_GLOSSARY: Record<string, GlossaryEntry> = GLOSSARY;
