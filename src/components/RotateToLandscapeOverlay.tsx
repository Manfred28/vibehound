import { RotateCw } from 'lucide-react';
import { BrassCornerRivets } from './TactileChrome';

/** Shown during a sortie on touch devices held in portrait; the sim is paused until rotated. */
export function RotateToLandscapeOverlay() {
  return (
    <div
      className="fixed inset-0 z-40 flex flex-col items-center justify-center bg-[#0C0704]/92 p-6 text-center select-none"
      role="alertdialog"
      aria-live="assertive"
      aria-label="Rotate your device to landscape"
    >
      <div className="wh-walnut-panel relative max-w-[320px] w-full rounded-2xl p-6 flex flex-col items-center gap-4">
        <BrassCornerRivets inset="inset-2" />
        <div className="wh-brass-dial w-16 h-16 rounded-full flex items-center justify-center text-[#241304]">
          <RotateCw
            className="h-8 w-8 animate-spin [animation-duration:2.6s]"
            aria-hidden="true"
          />
        </div>
        <h2 className="font-display text-xl font-bold text-[#FFF6E0]">
          Turn Your Phone Sideways
        </h2>
        <p className="text-sm text-[#E5D3B3] leading-relaxed">
          The sky arena is wide. Flying in landscape keeps enemy telegraphs and Barnaby big enough to dodge cleanly. Your sortie is paused until you rotate.
        </p>
      </div>
    </div>
  );
}
