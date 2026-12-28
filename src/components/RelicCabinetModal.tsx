import { X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { RELIC_CATALOG } from '../game/relics/relicCatalog';
import { getBossEntry } from '../game/runMap/mapGenerator';
import { RELIC_LORE } from '../game/story/relicLore';
import type { MetaSaveState, RelicBucket, RelicDef, RelicId } from '../game/types';
import { BrassScripIcon } from './BrassScripIcon';
import { RelicCharm } from './RelicIcon';
import { BrassCornerRivets } from './TactileChrome';

interface RelicCabinetModalProps {
  onClose: () => void;
  /** The story has told what relics are, so each one gives up its clue. */
  showsLore: boolean;
  /** A boss's relic can only be found once that boss has been beaten. */
  bossKills: MetaSaveState['bossKills'];
}

type BucketFilter = 'all' | RelicBucket;
type PreviewScale = 'strip' | 'card' | 'loupe';

const BUCKET_ORDER: readonly RelicBucket[] = [
  'starter',
  'barrel_roll',
  'barrel_order',
  'elemental_crit',
  'sustain',
  'map_economy',
  'boss',
];

const BUCKET_LABELS: Record<RelicBucket, string> = {
  starter: 'Starter',
  barrel_roll: 'Roll & Flight',
  barrel_order: 'Barrel Order',
  elemental_crit: 'Elemental',
  sustain: 'Sustain',
  map_economy: 'Economy',
  boss: 'Boss',
};

const SCALE_CLASSES: Record<PreviewScale, string> = {
  strip: 'w-9 h-9',
  card: 'w-12 h-12',
  loupe: 'w-16 h-16',
};

const ALL_RELICS: readonly RelicDef[] = Object.values(RELIC_CATALOG);

export function RelicCabinetModal({ onClose, showsLore, bossKills }: RelicCabinetModalProps) {
  const [bucketFilter, setBucketFilter] = useState<BucketFilter>('all');
  const [scale, setScale] = useState<PreviewScale>('card');
  const [selectedId, setSelectedId] = useState<RelicId>('lucky_aviator_scarf');

  const visibleRelics = useMemo(
    () =>
      bucketFilter === 'all'
        ? ALL_RELICS
        : ALL_RELICS.filter((relic) => relic.bucket === bucketFilter),
    [bucketFilter]
  );

  const selectedRelic = RELIC_CATALOG[selectedId];

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const groupedSections = useMemo(() => {
    const buckets = bucketFilter === 'all' ? BUCKET_ORDER : [bucketFilter];
    return buckets
      .map((bucket) => ({
        bucket,
        label: BUCKET_LABELS[bucket],
        relics: visibleRelics.filter((r) => r.bucket === bucket),
      }))
      .filter((section) => section.relics.length > 0);
  }, [bucketFilter, visibleRelics]);

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#0C0704]/86 p-3 sm:p-5 select-none"
      role="dialog"
      aria-modal="true"
      aria-label="Relic Cabinet"
    >
      <div className="wh-walnut-panel relative w-full max-w-[1040px] max-h-[92vh] flex flex-col rounded-2xl overflow-hidden">
        <BrassCornerRivets inset="inset-2" />

        {/* Header */}
        <header className="px-4 sm:px-6 py-3.5 border-b border-[#9B6E2A]/45 flex items-center justify-between gap-3 bg-[#1E130B]/75 shrink-0">
          <div className="min-w-0">
            <h2 className="font-display text-xl sm:text-2xl font-bold text-[#FFF6E0] leading-tight">
              Relic Cabinet
            </h2>
            <p className="text-xs text-[#D9C49E] mt-0.5">
              {ALL_RELICS.length} aviation charms across {BUCKET_ORDER.length} families
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Relic Cabinet"
            className="wh-brass-dial w-11 h-11 rounded-full shrink-0 inline-flex items-center justify-center text-[#241304] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </header>

        {/* Inspection Loupe + Controls */}
        <div className="px-4 sm:px-6 py-3.5 border-b border-[#9B6E2A]/35 bg-[#191009]/70 space-y-3 shrink-0">
          <div className="wh-parchment-card rounded-xl px-4 py-3 flex flex-col sm:flex-row sm:items-center gap-4">
            <div className="flex items-center gap-3 shrink-0">
              <div className="rounded-xl bg-[#1E120A] border border-[#9B6E2A]/60 px-3 py-2 flex items-center gap-3">
                <RelicCharm id={selectedRelic.id} className="w-8 h-8" />
                <RelicCharm id={selectedRelic.id} className="w-11 h-11" />
                <RelicCharm id={selectedRelic.id} className="w-16 h-16" />
              </div>
              <div className="hidden md:flex items-center justify-center rounded-xl bg-[#F4E6C5] border border-[#B88B44]/50 px-3 py-2">
                <RelicCharm id={selectedRelic.id} className="w-14 h-14" />
              </div>
            </div>

            <div className="min-w-0 flex-1">
              <div className="font-display text-lg font-bold text-[#2B190B] leading-tight">
                {selectedRelic.name}
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#6B461B] mt-0.5">
                <span>{BUCKET_LABELS[selectedRelic.bucket]}</span>
                <span aria-hidden="true">·</span>
                {selectedRelic.isStarter ? (
                  <span>Starter Airframe Charm</span>
                ) : selectedRelic.boss && !bossKills[selectedRelic.boss] ? (
                  <span>Beat {getBossEntry(selectedRelic.boss).name} to unlock</span>
                ) : (
                  <span className="inline-flex items-center gap-1 font-mono-tabular">
                    <BrassScripIcon size={13} />
                    {selectedRelic.price} Scrip
                  </span>
                )}
              </div>
              <p className="text-sm text-[#3E2610] leading-snug mt-1">
                {selectedRelic.summary}
              </p>
              {showsLore && (
                <p className="font-display italic text-sm text-[#5E3A12] leading-snug mt-1">
                  {RELIC_LORE[selectedRelic.id]}
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2.5">
            {/* Family Filter Tabs */}
            <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#120A05] border border-[#9B6E2A]/40">
              <button
                type="button"
                onClick={() => setBucketFilter('all')}
                className={`px-2.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  bucketFilter === 'all'
                    ? 'bg-[#D4A048] text-[#1E1106]'
                    : 'text-[#DFC89F] hover:text-[#FFF7E4]'
                }`}
              >
                All ({ALL_RELICS.length})
              </button>
              {BUCKET_ORDER.map((bucket) => (
                <button
                  key={bucket}
                  type="button"
                  onClick={() => setBucketFilter(bucket)}
                  className={`px-2.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    bucketFilter === bucket
                      ? 'bg-[#D4A048] text-[#1E1106]'
                      : 'text-[#DFC89F] hover:text-[#FFF7E4]'
                  }`}
                >
                  {BUCKET_LABELS[bucket]}
                </button>
              ))}
            </div>

            {/* Grid Size Selector */}
            <div className="flex items-center gap-1 p-1 rounded-lg bg-[#120A05] border border-[#9B6E2A]/40">
              {(
                [
                  ['strip', '36px'],
                  ['card', '48px'],
                  ['loupe', '64px'],
                ] as const
              ).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setScale(value)}
                  className={`px-2.5 py-1.5 text-xs font-mono-tabular font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    scale === value
                      ? 'bg-[#D4A048] text-[#1E1106]'
                      : 'text-[#DFC89F] hover:text-[#FFF7E4]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Scrollable Cabinet Grid */}
        <div className="flex-1 overflow-y-auto hangar-scroll px-4 sm:px-6 py-4 space-y-6">
          {groupedSections.map((section) => (
            <section key={section.bucket} className="space-y-2.5">
              <div className="flex items-baseline justify-between border-b border-[#9B6E2A]/35 pb-1">
                <h3 className="font-display text-base font-bold text-[#F5CB72]">
                  {section.label}
                </h3>
                <span className="text-xs font-mono-tabular text-[#C9B38C]">
                  {section.relics.length}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2.5">
                {section.relics.map((relic) => {
                  const isSelected = relic.id === selectedId;
                  return (
                    <button
                      key={relic.id}
                      type="button"
                      onClick={() => setSelectedId(relic.id)}
                      className={`group rounded-xl p-3 text-left flex flex-col items-center gap-2 transition-colors cursor-pointer border ${
                        isSelected
                          ? 'bg-[#362210] border-[#FDE047] shadow-[0_0_0_1px_rgba(253,224,71,0.45)]'
                          : 'bg-[#1D1209]/80 border-[#9B6E2A]/35 hover:border-[#D4A048]/80 hover:bg-[#2A1A0D]'
                      }`}
                    >
                      <RelicCharm
                        id={relic.id}
                        className={`${SCALE_CLASSES[scale]} transition-transform group-hover:scale-105`}
                      />
                      <span className="font-display text-xs sm:text-[13px] font-bold text-[#FFF6E0] text-center leading-tight">
                        {relic.name}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
