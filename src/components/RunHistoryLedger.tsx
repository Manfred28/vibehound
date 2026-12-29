import { Clock, ScrollText, Skull, Trophy } from 'lucide-react';
import { STARTER_PLANES } from '../game/airframes/starterPlanes';
import { getBossName } from '../game/meta/chartPages';
import { MODULE_BLUEPRINTS } from '../game/ordnance/moduleCatalog';
import { getRelicDef } from '../game/relics/relicCatalog';
import type { MetaSaveState, RunEndOutcome, RunHistoryEntry } from '../game/types';
import { ModuleIcon, RelicCharm } from './ModuleIcon';
import { BrassCornerRivets, PilotPortraitMedallion } from './TactileChrome';

export function formatRunDuration(sec: number): string {
  const safe = Math.max(0, Math.round(sec));
  const mins = Math.floor(safe / 60);
  const rem = safe % 60;
  return `${mins}:${rem.toString().padStart(2, '0')}`;
}

function outcomeStyle(outcome: RunEndOutcome): { label: string; cls: string } {
  switch (outcome) {
    case 'won':
      return {
        label: 'Victory',
        cls: 'bg-[#1D5C34] text-[#F5FFF5] border-[#0E3A1E]',
      };
    case 'lost':
      return {
        label: 'Downed',
        cls: 'bg-[#7F1D1D] text-[#FFF1F2] border-[#4C0D0D]',
      };
    case 'quit':
      return {
        label: 'Retired',
        cls: 'bg-[#5E4934] text-[#FFF8E4] border-[#3B2B1C]',
      };
  }
}

function RunHistoryCard({ entry }: { entry: RunHistoryEntry }) {
  const plane = STARTER_PLANES[entry.planeId];
  const badge = outcomeStyle(entry.outcome);
  const filledSlots = entry.barrel.filter((s): s is NonNullable<typeof s> => s !== null);
  const lastBoss = entry.bossesBeaten[entry.bossesBeaten.length - 1] ?? null;

  return (
    <article className="rounded-lg border-2 border-[#8A5E22]/55 bg-[#FFF8E4] p-3 text-[#2B180A] space-y-2 shadow-[0_2px_0_rgba(68,38,10,0.12)]">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <PilotPortraitMedallion planeId={entry.planeId} sizeClass="w-10 h-10 shrink-0" />
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="font-display text-base font-bold leading-tight truncate">
                {plane?.pilotName ?? entry.planeId}
              </span>
              <span
                className={`text-[11px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded border ${badge.cls}`}
              >
                {badge.label}
              </span>
              {entry.ascension > 0 && (
                <span className="text-[11px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded border border-[#B45309]/50 bg-[#FEF3C7] text-[#92400E]">
                  Alt {entry.ascension}
                </span>
              )}
              {entry.chillMode && (
                <span className="text-[11px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded border border-[#1D4E7A]/50 bg-[#E6F4FE] text-[#1D4E7A]">
                  Chill
                </span>
              )}
            </div>
            <div className="text-xs text-[#6B461B] flex items-center gap-2 flex-wrap mt-0.5">
              <span>Act {entry.actReached}</span>
              <span>·</span>
              <span className="inline-flex items-center gap-0.5">
                <Clock className="w-3 h-3" />
                {formatRunDuration(entry.clearTimeSec)}
              </span>
              <span>·</span>
              <span>{entry.kills} kills</span>
              <span>·</span>
              <span>{entry.score.toLocaleString()} pts</span>
            </div>
          </div>
        </div>
        <span className="text-[11px] font-mono text-[#7C5A2C] shrink-0">
          #{entry.seed}
        </span>
      </div>

      {(entry.outcome === 'won' && lastBoss) || entry.lostTo ? (
        <div className="text-xs text-[#5E3A12] flex items-center gap-1.5">
          {entry.outcome === 'won' && lastBoss ? (
            <>
              <Trophy className="w-3.5 h-3.5 text-[#B45309] shrink-0" />
              <span>Cleared {getBossName(lastBoss)}</span>
            </>
          ) : entry.lostTo ? (
            <>
              <Skull className="w-3.5 h-3.5 text-[#991B1B] shrink-0" />
              <span>Fell to {getBossName(entry.lostTo)}</span>
            </>
          ) : null}
        </div>
      ) : null}

      {filledSlots.length > 0 && (
        <div className="space-y-1">
          <div className="text-[11px] font-bold uppercase tracking-wider text-[#7A511D]">
            Final Barrel
          </div>
          <div className="flex flex-wrap items-center gap-1">
            {entry.barrel.map((slot, idx) => {
              if (!slot) {
                return (
                  <span
                    key={idx}
                    title={`Slot ${idx + 1}: Empty`}
                    className="w-7 h-7 rounded border border-dashed border-[#B78B4A]/60 bg-[#F3E4BE]/50 inline-flex items-center justify-center text-[11px] text-[#9C7640]"
                  >
                    ·
                  </span>
                );
              }
              const bp = MODULE_BLUEPRINTS[slot.archetypeId];
              return (
                <span
                  key={idx}
                  title={`${bp?.name ?? slot.archetypeId}${slot.upgraded ? ' +' : ''}`}
                  className="relative inline-flex items-center justify-center rounded border border-[#8A5E22]/55 bg-[#2A190B] p-0.5"
                >
                  <ModuleIcon id={slot.archetypeId} className="w-5 h-5" />
                  {slot.upgraded && (
                    <span className="absolute -top-1 -right-1 text-[11px] leading-none font-black bg-[#F59E0B] text-[#1C0F04] rounded-full w-3.5 h-3.5 inline-flex items-center justify-center border border-[#FFFBEB]">
                      +
                    </span>
                  )}
                </span>
              );
            })}
          </div>
        </div>
      )}

      {entry.relicIds.length > 0 && (
        <div className="space-y-1">
          <div className="text-[11px] font-bold uppercase tracking-wider text-[#7A511D]">
            Relics ({entry.relicIds.length})
          </div>
          <div className="flex flex-wrap items-center gap-1">
            {entry.relicIds.map((relicId, idx) => {
              const relic = getRelicDef(relicId);
              return (
                <span
                  key={`${relicId}_${idx}`}
                  title={relic ? `${relic.name}: ${relic.summary}` : relicId}
                >
                  <RelicCharm id={relicId} className="w-6 h-6" />
                </span>
              );
            })}
          </div>
        </div>
      )}
    </article>
  );
}

export function RunHistoryList({ history }: { history: readonly RunHistoryEntry[] }) {
  if (history.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-[#8A5E22]/50 bg-[#FFF8E4]/70 p-4 text-center text-sm text-[#6B461B] space-y-1">
        <ScrollText className="w-6 h-6 mx-auto text-[#8A5E22]/70" />
        <p className="font-semibold">No sorties logged yet.</p>
        <p className="text-xs">Finished runs will be recorded here with your final barrel and relics.</p>
      </div>
    );
  }

  return (
    <div className="space-y-2.5">
      {history.map((entry) => (
        <RunHistoryCard key={`${entry.id}_${entry.endedAt}`} entry={entry} />
      ))}
    </div>
  );
}

export function RunHistoryModal({
  meta,
  onClose,
}: {
  meta: MetaSaveState;
  onClose: () => void;
}) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Run History Ledger"
      className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-black/65"
    >
      <div className="wh-parchment-card relative w-full max-w-[540px] max-h-[88vh] flex flex-col rounded-xl p-5 short:p-4 text-[#2B180A]">
        <BrassCornerRivets inset="inset-1.5" />
        <div className="flex items-center justify-between gap-2 pb-3 shrink-0">
          <div>
            <h2 className="font-display text-2xl font-bold leading-tight">Run Ledger</h2>
            <p className="text-xs text-[#6B461B]">
              Last {meta.runHistory.length} of 10 recorded sorties · {meta.totalWins}W / {meta.totalRuns} flown
            </p>
          </div>
          <button
            type="button"
            autoFocus
            onClick={onClose}
            className="wh-btn-steel min-h-[40px] px-4 rounded-lg text-sm font-bold cursor-pointer"
          >
            Close
          </button>
        </div>
        <div className="flex-1 min-h-0 overflow-y-auto hangar-scroll pr-1">
          <RunHistoryList history={meta.runHistory} />
        </div>
      </div>
    </div>
  );
}
