import duskSkyUrl from '../assets/images/bg_act1_twilight_1797346950941.jpg';
import sunlitSkyUrl from '../assets/images/arena_eternal_light_cathedral_v2_1797244663388.jpg';
import { getStarterPlane } from '../game/airframes/starterPlanes';
import type { ChainReadoutSummary } from '../game/chainReadout';
import { getRelicDef } from '../game/relics/relicCatalog';
import type { PostLanding, RunState } from '../game/types';
import { GameMenu } from './GameMenu';
import { ModuleIcon, RelicCharm } from './ModuleIcon';
import { PlaneFigure } from './PlaneFigure';
import { LastWireStrip, type LastBossWire } from './RadioChatterOverlay';
import { BrassCornerRivets } from './TactileChrome';

interface EndModalProps {
  mode: 'victory' | 'defeat';
  run: RunState;
  chainReadout: ChainReadoutSummary | null;
  newlyUnlocked?: string[];
  landing?: PostLanding | null;
  lastBossWire?: LastBossWire | null;
  onNewSortie: () => void;
  onReturnTitle: () => void;
}

interface PauseMenuProps {
  subtitle: string;
  onResume: () => void;
  onOpenSettings: () => void;
  onRestart?: () => void;
  quit: { label: string; detail: string; onSelect: () => void };
}

export function PauseMenu({ subtitle, onResume, onOpenSettings, onRestart, quit }: PauseMenuProps) {
  return (
    <div
      className="fixed inset-0 z-30 flex items-center bg-[linear-gradient(95deg,rgba(12,7,3,0.93)_0%,rgba(12,7,3,0.78)_38%,rgba(12,7,3,0.35)_100%)] px-6 sm:px-16 select-none"
      role="dialog"
      aria-modal="true"
      aria-label="Flight paused"
    >
      <div className="space-y-5 short:space-y-2">
        <div>
          <h2 className="font-display text-4xl sm:text-6xl short:text-3xl font-bold text-[#FFE3A0]">
            Paused
          </h2>
          <p className="text-sm text-[#E6D6B4]">
            {subtitle}
          </p>
        </div>
        <GameMenu
          label="Pause menu"
          items={[
            { label: 'Resume', onSelect: onResume },
            ...(onRestart
              ? [{ label: 'Fly this stage again', detail: 'Counts as a loss', onSelect: onRestart }]
              : []),
            { label: 'Settings', onSelect: onOpenSettings },
            quit,
          ]}
        />
      </div>
    </div>
  );
}

function LedgerLine({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline gap-2 text-sm sm:text-base">
      <dt>{label}</dt>
      <span aria-hidden="true" className="flex-1 border-b-2 border-dotted border-[#8A5E22]/50" />
      <dd className="font-display text-lg sm:text-xl font-bold">{value}</dd>
    </div>
  );
}

export function EndModal({
  mode,
  run,
  chainReadout,
  newlyUnlocked = [],
  landing,
  lastBossWire = null,
  onNewSortie,
  onReturnTitle,
}: EndModalProps) {
  const isVictory = mode === 'victory';
  const plane = getStarterPlane(run.planeId);
  const fitted = run.barrel.slots.filter((m) => m !== null);

  return (
    <div
      className="fixed inset-0 z-30 overflow-hidden bg-[#0C0704] select-none"
      role="dialog"
      aria-modal="true"
      aria-label={isVictory ? 'Victory' : 'Shot down'}
    >
      <img
        src={isVictory ? sunlitSkyUrl : duskSkyUrl}
        alt=""
        className={`absolute inset-0 w-full h-full object-cover ${
          isVictory ? '' : 'saturate-[0.55] brightness-[0.6]'
        }`}
      />

      {/* The plane's last moment plays out on the left while the logbook slides in */}
      <div aria-hidden="true" className="absolute left-0 top-0 w-[48%] h-full hidden sm:block">
        <div className={`absolute inset-0 ${isVictory ? 'debrief-climb' : 'debrief-fall'}`}>
          {!isVictory &&
            [0, 1, 2, 3, 4, 5].map((i) => (
              <span
                key={i}
                className="debrief-smoke absolute left-1/2 top-[52%] w-24 h-24 -ml-12 rounded-full bg-[radial-gradient(circle,rgba(150,138,132,0.8),transparent_70%)]"
                style={{ animationDelay: `${i * 0.4}s` }}
              />
            ))}
          <PlaneFigure
            planeId={run.planeId}
            fit="height"
            className="!absolute left-1/2 top-1/2 h-[min(46vh,420px)] -translate-x-1/2 -translate-y-1/2 drop-shadow-[0_18px_16px_rgba(0,0,0,0.6)]"
          />
        </div>
      </div>

      <div className="relative h-full overflow-y-auto hangar-scroll flex sm:justify-end p-3 sm:p-10 short:p-3">
        <div className="logbook-in wh-parchment-card relative m-auto sm:mr-0 w-full max-w-[560px] rounded-xl p-5 sm:p-8 short:p-4 space-y-4 sm:space-y-5 short:space-y-2.5 text-[#2B180A]">
          <BrassCornerRivets inset="inset-2" />
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="font-display text-2xl sm:text-4xl short:text-2xl font-bold leading-tight">
                {isVictory ? 'The skies are yours' : `Lost over Act ${run.act}`}
              </h2>
              <p className="text-sm sm:text-base">
                {plane.pilotName} in {plane.name}
                {run.ascension > 0 && `, Altitude ${run.ascension}`}
              </p>
            </div>
            <span
              className={`stamp-hit shrink-0 px-3 py-1 border-4 rounded font-display text-xl sm:text-2xl font-bold ${
                isVictory ? 'border-[#14583D] text-[#14583D]' : 'border-[#A11C2B] text-[#A11C2B]'
              }`}
            >
              {isVictory ? 'Victory' : 'Downed'}
            </span>
          </div>

          {isVictory && lastBossWire && <LastWireStrip wire={lastBossWire} tone="parchment" />}

          <dl className="space-y-1 sm:space-y-1.5 short:grid short:grid-cols-2 short:gap-x-6 short:space-y-0">
            <LedgerLine label="Stops cleared" value={String(run.nodesCleared)} />
            <LedgerLine label="Cats downed" value={String(run.totalKills)} />
            <LedgerLine label="Bosses beaten" value={String(run.bossesSlain)} />
            <LedgerLine label="Score" value={run.score.toLocaleString()} />
            {landing && <LedgerLine label="Postmarks earned" value={`+${landing.total}`} />}
          </dl>

          <div className="space-y-1.5">
            <div className="flex flex-wrap gap-2">
              {fitted.map((m) => (
                <span
                  key={m.uid}
                  title={m.name}
                  className="wh-chamber-bore w-11 h-11 rounded-lg border-2 border-[#B88735] flex items-center justify-center"
                >
                  <ModuleIcon id={m.archetypeId} className="w-7 h-7" />
                </span>
              ))}
            </div>
            {chainReadout && <p className="text-[13px] leading-snug">{chainReadout.headline}</p>}
          </div>

          {run.relicIds.length > 0 && (
            <ul className="flex flex-wrap gap-2" aria-label="Relics carried">
              {run.relicIds.map((id) => (
                <li key={id} title={getRelicDef(id).name}>
                  <RelicCharm id={id} className="w-10 h-10" />
                  <span className="sr-only">{getRelicDef(id).name}</span>
                </li>
              ))}
            </ul>
          )}

          {newlyUnlocked.length > 0 && (
            <div className="rounded-lg bg-[#F9DE8C] border-2 border-[#B8811F] px-4 py-2.5">
              <h3 className="font-display text-lg font-bold">Unlocked</h3>
              {newlyUnlocked.map((u) => (
                <p key={u} className="text-sm font-semibold">
                  {u}
                </p>
              ))}
            </div>
          )}

          <div className="flex flex-col sm:flex-row gap-3 pt-1">
            <button
              type="button"
              onClick={onNewSortie}
              className="wh-ignition-btn flex-1 min-h-[52px] short:min-h-[44px] px-6 rounded-xl font-display font-bold text-lg cursor-pointer"
            >
              To the Post
            </button>
            <button
              type="button"
              onClick={onReturnTitle}
              className="wh-btn-steel min-h-[52px] short:min-h-[44px] px-6 rounded-xl text-sm font-bold cursor-pointer"
            >
              Title
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
