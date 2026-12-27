import { useEffect, useRef, useState } from 'react';
import { useSettings } from '../contexts/SettingsContext';
import type { BarrelState, FieldTuneUp } from '../game/types';
import { BrassCornerRivets } from './TactileChrome';

interface PendingOverwrite {
  tuneUp: FieldTuneUp;
  slotIdx: number;
}

/**
 * A chamber holds one tune-up. Fits it straight away on an empty chamber, otherwise asks first
 * (unless the player turned the warning off). Render `dialog` anywhere in the screen.
 * `onCancel` should disarm the tune-up, so the next chamber tap handles its module instead.
 */
export function useTuneUpFitting(
  barrel: BarrelState,
  onFit: (tuneUp: FieldTuneUp, slotIdx: number) => void,
  onCancel: () => void
) {
  const { saved, toggleConfirmTuneUpOverwrite } = useSettings();
  const [pending, setPending] = useState<PendingOverwrite | null>(null);
  const current = pending ? barrel.enchantments[pending.slotIdx] : undefined;

  const requestFit = (tuneUp: FieldTuneUp, slotIdx: number) => {
    if (barrel.enchantments[slotIdx] && saved.confirmTuneUpOverwrite) {
      setPending({ tuneUp, slotIdx });
    } else {
      onFit(tuneUp, slotIdx);
    }
  };

  const dialog =
    pending && current ? (
      <TuneUpOverwriteDialog
        chamber={pending.slotIdx + 1}
        current={current}
        next={pending.tuneUp}
        onCancel={() => {
          setPending(null);
          onCancel();
        }}
        onConfirm={(dontAskAgain) => {
          if (dontAskAgain) toggleConfirmTuneUpOverwrite();
          setPending(null);
          onFit(pending.tuneUp, pending.slotIdx);
        }}
      />
    ) : null;

  return { requestFit, dialog };
}

function TuneUpOverwriteDialog({
  chamber,
  current,
  next,
  onCancel,
  onConfirm,
}: {
  chamber: number;
  current: { id: string; name: string; description: string };
  next: FieldTuneUp;
  onCancel: () => void;
  onConfirm: (dontAskAgain: boolean) => void;
}) {
  const [dontAskAgain, setDontAskAgain] = useState(false);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const onCancelRef = useRef(onCancel);
  onCancelRef.current = onCancel;
  const same = current.id === next.id;

  useEffect(() => {
    cancelRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape') onCancelRef.current();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="tuneup-overwrite-title"
        className="wh-walnut-panel relative w-full max-w-[460px] max-h-full overflow-y-auto rounded-xl p-5 short:p-4 space-y-3 text-[#FAF2E2]"
      >
        <BrassCornerRivets inset="inset-1.5" />
        <h3
          id="tuneup-overwrite-title"
          className="font-display text-xl short:text-lg font-bold text-[#FFF1CE]"
        >
          {same ? `Chamber ${chamber} already has this` : `Replace chamber ${chamber}'s tune-up?`}
        </h3>
        {same ? (
          <p className="text-sm">
            Fitting {next.name} again uses up your pick and changes nothing.
          </p>
        ) : (
          <>
            <p className="text-sm">A chamber holds one tune-up. The old one is lost.</p>
            <dl className="space-y-2 text-sm">
              <div>
                <dt className="font-bold text-rose-300">Lose {current.name}</dt>
                <dd className="text-[#EBDCC0]">{current.description}</dd>
              </div>
              <div>
                <dt className="font-bold text-emerald-300">Fit {next.name}</dt>
                <dd className="text-[#EBDCC0]">{next.description}</dd>
              </div>
            </dl>
          </>
        )}
        <label className="flex items-center gap-2.5 min-h-[44px] text-sm cursor-pointer">
          <input
            type="checkbox"
            checked={dontAskAgain}
            onChange={(e) => setDontAskAgain(e.target.checked)}
            className="w-5 h-5 accent-[#D4A048]"
          />
          Don&apos;t warn me again (you can change this in Settings)
        </label>
        <div className="flex justify-end gap-2.5">
          <button
            ref={cancelRef}
            type="button"
            onClick={onCancel}
            className="wh-btn-steel min-h-[44px] px-5 rounded-lg text-sm font-bold cursor-pointer"
          >
            Pick another
          </button>
          <button
            type="button"
            onClick={() => onConfirm(dontAskAgain)}
            className="wh-btn-brass min-h-[44px] px-5 rounded-lg text-sm font-bold cursor-pointer"
          >
            {same ? 'Fit anyway' : 'Replace'}
          </button>
        </div>
      </div>
    </div>
  );
}
