import { Check, X } from 'lucide-react';
import { useState } from 'react';
import deskUrl from '../assets/images/post_desk_backdrop_1798241410391.jpg';
import {
  getFight,
  getLog,
  chooseOffer,
  choosePilot,
  getTakeOffProblem,
  offersSecondClass,
  placeBet,
  retryStage,
  SECOND_CLASS_HULL,
  setSecondClass,
  sortModule,
  type FlightState,
} from '../game/challenges/flight';
import type { FlightLevel } from '../game/challenges/flightLogs';
import {
  type FlightReward,
  getFlightRecord,
} from '../game/challenges/flightRecords';
import { getChartPage, isPilotUnlocked } from '../game/meta/chartPages';
import { MODULE_BLUEPRINTS } from '../game/ordnance/moduleCatalog';
import { getRelicDef } from '../game/relics/relicCatalog';
import { getFlightScene, getMetaBefore } from '../game/story/postStory';
import type { MetaSaveState, StarterPlaneId } from '../game/types';
import { BettingTable } from './BettingTable';
import { ModuleIcon, RelicCharm } from './ModuleIcon';
import { PostScene } from './PostScene';
import { SpeakerPortrait } from './RadioChatterOverlay';
import { OfferTable } from './OfferTable';
import { PILOT_SPEAKER } from '../game/pilotRadio';
import { ALL_STARTER_PLANE_IDS, getStarterPlane } from '../game/airframes/starterPlanes';
import { SortingTray } from './SortingTray';
import { BrassCornerRivets } from './TactileChrome';

export const LEVEL_NAME: Record<FlightLevel, string> = {
  easy: 'Easy',
  medium: 'Medium',
  hard: 'Hard',
};

interface FlightLogScreenProps {
  flight: FlightState;
  reward: FlightReward | null;
  meta: MetaSaveState;
  onChange: (next: FlightState) => void;
  onTakeOff: () => void;
  onRetry: () => void;
  onStartOver: () => void;
  onLeave: () => void;
}

/** A page of somebody's flight log: the briefing, the break between stages, and the stamp. */
export function FlightLogScreen(props: FlightLogScreenProps) {
  const { flight, reward } = props;
  const [sceneDone, setSceneDone] = useState(false);
  const isOver = flight.status === 'cleared' || flight.status === 'lost';
  const showsScene = Boolean(reward?.firstClear) && !sceneDone;

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#160E08] select-none">
      <img src={deskUrl} alt="" className="absolute inset-0 w-full h-full object-cover" />
      <div className="absolute inset-0 bg-[rgba(14,8,4,0.5)]" />
      <main
        inert={showsScene}
        className="relative h-full overflow-y-auto hangar-scroll flex p-3 sm:p-8 short:p-2 wh-safe-top wh-safe-bottom"
      >
        <article className="wh-parchment-card relative m-auto w-full max-w-[980px] rounded-xl p-4 sm:p-8 short:p-4 space-y-4 short:space-y-2 text-[#2B180A]">
          <BrassCornerRivets inset="inset-2" />
          <LogHeader flight={flight} />
          {isOver ? <Outcome {...props} /> : <Preparation {...props} />}
        </article>
      </main>
      {showsScene && (
        <PostScene scene={getFlightScene(flight.logId, getMetaBefore(props.meta, `log_${flight.logId}`))} onDone={() => setSceneDone(true)} />
      )}
    </div>
  );
}

function LogHeader({ flight }: { flight: FlightState }) {
  const log = getLog(flight);
  return (
    <header className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
      <div>
        <h2 className="font-display text-2xl sm:text-4xl short:text-xl font-bold leading-tight">{log.title}</h2>
        <p className="text-sm sm:text-base short:text-sm">
          {log.from}. {LEVEL_NAME[log.level]}.
        </p>
      </div>
      <ol aria-label="Stages" className="flex gap-1.5 pt-1">
        {log.fights.map((f, i) => {
          const done = i < flight.fight || flight.status === 'cleared';
          const lostHere = flight.status === 'lost' && i === flight.fight;
          const current = !done && !lostHere && i === flight.fight;
          return (
            <li
              key={f.name}
              title={f.name}
              aria-label={`${f.name}${done ? ', won' : lostHere ? ', lost' : current ? ', next' : ''}`}
              className={`w-9 h-9 short:w-7 short:h-7 rounded-full border-2 inline-flex items-center justify-center font-display font-bold text-sm ${
                done
                  ? 'bg-[#4F6B2C] border-[#35501A] text-white'
                  : lostHere
                    ? 'bg-[#A11C2B] border-[#6E0F1B] text-white'
                    : current
                      ? 'bg-[#F9DE8C] border-[#8E1724]'
                      : 'border-[#8A5E22]/60'
              }`}
            >
              {done ? <Check className="w-4 h-4" /> : lostHere ? <X className="w-4 h-4" /> : i + 1}
            </li>
          );
        })}
      </ol>
    </header>
  );
}

function HullLine({ flight }: { flight: FlightState }) {
  const log = getLog(flight);
  return (
    <p className="font-bold">
      Hull {flight.hull}
      {flight.hullGained > 0 && <span className="text-[#35501A]"> (+{flight.hullGained})</span>}
      {log.clockSec && <span className="ml-3">Clock {Math.floor(flight.clockLeft / 60)}:{String(Math.floor(flight.clockLeft % 60)).padStart(2, '0')}</span>}
      {log.spring && <span className="ml-3">Spring {Math.ceil(flight.clockLeft)} s</span>}
      {log.bargeHull && <span className="ml-3">Barge {Math.ceil(flight.bargeHull)}</span>}
    </p>
  );
}

function Preparation({ flight, meta, onChange, onTakeOff, onStartOver, onLeave }: FlightLogScreenProps) {
  const log = getLog(flight);
  const fight = getFight(flight);
  const problem = getTakeOffProblem(flight);
  const isFirst = flight.fight === 0;

  return (
    <>
      {isFirst && (
        <div className="flex items-center gap-3 sm:gap-5">
          {log.opening.speaker && (
            <SpeakerPortrait speakerId={log.opening.speaker} sizeClass="w-16 h-16 sm:w-24 sm:h-24 short:w-12 short:h-12" />
          )}
          <div className="min-w-0 space-y-1 short:space-y-0">
            <p className="font-display italic text-base sm:text-xl short:text-sm leading-snug">“{log.opening.text}”</p>
            <p className="text-sm sm:text-base short:text-sm">{log.twist}</p>
            <p className="text-sm short:text-xs">
              <strong className="text-[#8A5A00]">Gold stamp:</strong> {log.goldGoal}
            </p>
          </div>
        </div>
      )}

      {log.prep === 'sorting' && (
        <SortingTray
          key={flight.fight}
          barrel={flight.barrel}
          rule={fight.sorting ?? 'free'}
          onMove={(from, to) => onChange(sortModule(flight, from, to))}
        />
      )}
      {log.prep === 'betting' && (
        <BettingTable flight={flight} onBet={(bet) => onChange(placeBet(flight, bet))} />
      )}
      {log.prep === 'offers' && (
        <OfferTable flight={flight} onChoose={(id) => onChange(chooseOffer(flight, id))} />
      )}
      {!isFirst && (
        <div>
          <h3 className="font-display text-xl sm:text-2xl short:text-lg font-bold">
            Stage {flight.fight + 1}: {fight.name}
          </h3>
          {fight.rules?.twist && <p className="text-sm sm:text-base short:text-sm">{fight.rules.twist.rule}</p>}
        </div>
      )}
      {fight.radio
        ?.filter(
          (line) =>
            !isFirst ||
            line.speaker !== log.opening.speaker ||
            line.text !== log.opening.text
        )
        .map(
          (line) =>
            line.speaker && (
              <div key={line.text} className="flex items-center gap-3 font-display italic text-base sm:text-xl short:text-sm leading-snug">
                <SpeakerPortrait speakerId={line.speaker} sizeClass="w-14 h-14 sm:w-20 sm:h-20 short:w-11 short:h-11 shrink-0" />
                “{line.text}”
              </div>
            )
        )}
      {log.crews && isFirst && (
        <CrewRow flight={flight} meta={meta} onChoose={(id) => onChange(choosePilot(flight, id))} />
      )}
      {(log.prep === 'none' || log.prep === 'crew') && (
        <ul aria-label="Your barrel" className="flex flex-wrap gap-2">
          {flight.barrel.slots.map(
            (m) =>
              m && (
                <li key={m.uid} className="flex items-center gap-2 rounded-lg border-2 border-[#8A5E22] bg-[#FFF8E4] pr-3 text-sm font-bold">
                  <span className="wh-chamber-bore w-11 h-11 rounded-md flex items-center justify-center">
                    <ModuleIcon id={m.archetypeId} className="w-7 h-7" />
                  </span>
                  {m.name}
                </li>
              )
          )}
        </ul>
      )}

      {offersSecondClass(flight) && (
        <label className="flex items-center gap-3 min-h-[44px] cursor-pointer text-sm sm:text-base">
          <input
            type="checkbox"
            checked={flight.secondClass}
            onChange={(e) => onChange(setSecondClass(flight, e.target.checked))}
            className="w-5 h-5 accent-[#8E1724]"
          />
          <span>
            <strong>Second-class delivery.</strong> +{SECOND_CLASS_HULL} hull. The page still opens, but no gold stamp.
          </span>
        </label>
      )}

      <footer className="sticky bottom-0 z-10 -mx-2 px-2 py-2 short:py-1 rounded-lg bg-[#E6D3A3] flex flex-wrap items-center gap-x-3 gap-y-2">
        <div className="w-full sm:w-auto short:w-auto sm:mr-auto short:mr-auto text-sm sm:text-base">
          <HullLine flight={flight} />
          {problem && (
            <p role="alert" className="font-semibold text-[#8E1724]">
              {problem}
            </p>
          )}
        </div>
        <button type="button" onClick={onLeave} className="wh-btn-steel min-h-[48px] short:min-h-[44px] px-5 rounded-xl text-sm font-bold cursor-pointer">
          Back to the Post
        </button>
        {(!isFirst || flight.stageLosses > 0) && (
          <button type="button" onClick={onStartOver} className="wh-btn-steel min-h-[48px] short:min-h-[44px] px-5 rounded-xl text-sm font-bold cursor-pointer">
            Start over
          </button>
        )}
        <button
          type="button"
          autoFocus
          disabled={problem !== null}
          onClick={onTakeOff}
          className="wh-ignition-btn grow sm:grow-0 short:grow-0 min-h-[52px] short:min-h-[44px] px-4 sm:px-7 rounded-xl font-display font-bold text-lg cursor-pointer disabled:opacity-50 disabled:cursor-default"
        >
          Take off
        </button>
      </footer>
    </>
  );
}

function CrewRow({
  flight,
  meta,
  onChoose,
}: {
  flight: FlightState;
  meta: MetaSaveState;
  onChoose: (id: StarterPlaneId) => void;
}) {
  return (
    <div role="group" aria-label="Whose shift" className="flex flex-wrap gap-2">
      {ALL_STARTER_PLANE_IDS.filter((id) => isPilotUnlocked(meta, id)).map((id) => (
        <button
          key={id}
          type="button"
          aria-pressed={flight.plane === id}
          onClick={() => onChoose(id)}
          className={`min-h-[44px] pl-1.5 pr-3 py-1 rounded-lg border-2 flex items-center gap-2 text-sm font-bold cursor-pointer ${
            flight.plane === id
              ? 'bg-[#6B3A12] border-[#3A1D07] text-[#FFF1CE]'
              : 'bg-[#FFF8E4] border-[#8A5E22] hover:bg-white'
          }`}
        >
          <SpeakerPortrait speakerId={PILOT_SPEAKER[id]} sizeClass="w-10 h-10" />
          {getStarterPlane(id).pilotName}
        </button>
      ))}
    </div>
  );
}

function Stamp({ text, gold = false }: { text: string; gold?: boolean }) {
  return (
    <span
      className={`stamp-hit inline-block px-3 py-1 border-4 rounded font-display text-xl sm:text-2xl font-bold ${
        gold ? 'border-[#8A5A00] text-[#8A5A00] bg-[#F9DE8C]' : 'border-[#14583D] text-[#14583D]'
      }`}
    >
      {text}
    </span>
  );
}

function Outcome({ flight, reward, meta, onChange, onRetry, onStartOver, onLeave }: FlightLogScreenProps) {
  const log = getLog(flight);
  const cleared = flight.status === 'cleared';
  const page = getChartPage(log.id);
  const hasGold = getFlightRecord(meta, log.id).gold;
  const again = cleared ? null : retryStage(flight);
  const canGoSecondClass = again !== null && !again.secondClass && offersSecondClass(again);

  return (
    <>
      {cleared ? (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-3">
            <Stamp text="Delivered" />
            {reward?.gold && <Stamp text="Gold" gold />}
          </div>
          {reward && reward.postmarks > 0 && (
            <p className="font-display text-xl font-bold">
              +{reward.postmarks} {reward.postmarks === 1 ? 'Postmark' : 'Postmarks'}
            </p>
          )}
          {reward?.opensPage && (
            <div className="rounded-lg bg-[#F9DE8C] border-2 border-[#B8811F] px-4 py-3 space-y-2">
              <h3 className="font-display text-lg font-bold">A page of the chart is back</h3>
              {(page?.modules || page?.relics) && (
                <p className="text-sm font-bold text-[#35501A]">Unlocked for good. Look for it in every run from now on.</p>
              )}
              <ul className="space-y-1.5 text-sm">
                {page?.gives && <li>{page.gives}</li>}
                {page?.pilot && (
                  <li className="flex items-center gap-2">
                    <SpeakerPortrait speakerId={PILOT_SPEAKER[page.pilot]} sizeClass="w-12 h-12" />
                    <strong>{getStarterPlane(page.pilot).pilotName} joins the Post.</strong>
                  </li>
                )}
                {page?.modules?.map((id) => (
                  <li key={id} className="flex items-center gap-2">
                    <span className="wh-chamber-bore w-8 h-8 shrink-0 rounded-md flex items-center justify-center">
                      <ModuleIcon id={id} className="w-5 h-5" />
                    </span>
                    <span>
                      <strong>{MODULE_BLUEPRINTS[id].name}.</strong> {MODULE_BLUEPRINTS[id].baseSummary}
                    </span>
                  </li>
                ))}
                {page?.relics?.map((id) => (
                  <li key={id} className="flex items-center gap-2">
                    <RelicCharm id={id} className="w-9 h-9 shrink-0" />
                    <span>
                      <strong>{getRelicDef(id).name}.</strong> {getRelicDef(id).summary}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      ) : (
        <p className="font-display text-xl sm:text-2xl font-bold text-[#8E1724]">
          {log.bargeHull && flight.bargeHull <= 0 ? 'The barge went down' : 'Shot down'} in stage {flight.fight + 1} of {log.fights.length}: {getFight(flight).name}
        </p>
      )}

      {!hasGold && (
        <p className="text-sm sm:text-base">
          <strong className="text-[#8A5A00]">Gold stamp:</strong> {log.goldGoal}
        </p>
      )}
      {!cleared && (
        <p className="text-sm sm:text-base">
          You start again at this stage. Gold needs all {log.fights.length} in one go, from the first.
        </p>
      )}
      {canGoSecondClass && (
        <p className="text-sm sm:text-base">
          You can now fly second class, with {SECOND_CLASS_HULL} more hull and no gold stamp.
        </p>
      )}

      <footer className="flex flex-col sm:flex-row short:flex-row gap-3 pt-1">
        <button
          type="button"
          autoFocus
          onClick={cleared ? onLeave : canGoSecondClass ? () => onChange(again) : onRetry}
          className="wh-ignition-btn flex-1 min-h-[52px] short:min-h-[44px] px-6 rounded-xl font-display font-bold text-lg cursor-pointer"
        >
          {cleared ? 'To the Post' : canGoSecondClass ? 'Prepare again' : 'Fly the stage again'}
        </button>
        <button
          type="button"
          onClick={cleared ? onStartOver : onLeave}
          className="wh-btn-steel min-h-[52px] short:min-h-[44px] px-6 rounded-xl text-sm font-bold cursor-pointer"
        >
          {cleared ? 'Fly it again' : 'Back to the Post'}
        </button>
      </footer>
    </>
  );
}
