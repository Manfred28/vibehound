import { useEffect } from 'react';

export interface AutoPauseGuard {
  inCombat: boolean;
  paused: boolean;
  dialogueBlocked: boolean;
  rotateGateActive?: boolean;
}

/** Whether losing window focus right now should open the pause menu. */
export function shouldAutoPauseOnFocusLoss(guard: AutoPauseGuard): boolean {
  return (
    guard.inCombat &&
    !guard.paused &&
    !guard.dialogueBlocked &&
    !guard.rotateGateActive
  );
}

/**
 * Attaches window blur + document visibilitychange listeners so alt-tabbing
 * or switching tabs mid-fight pauses the simulation instead of leaving the
 * plane stationary under fire.
 */
export function attachFocusLossPause(
  onPause: () => void,
  win: Pick<Window, 'addEventListener' | 'removeEventListener'> = window,
  doc: Pick<Document, 'addEventListener' | 'removeEventListener' | 'hidden'> = document
): () => void {
  const onBlur = () => {
    onPause();
  };
  const onVisibilityChange = () => {
    if (doc.hidden) {
      onPause();
    }
  };
  win.addEventListener('blur', onBlur);
  doc.addEventListener('visibilitychange', onVisibilityChange);
  return () => {
    win.removeEventListener('blur', onBlur);
    doc.removeEventListener('visibilitychange', onVisibilityChange);
  };
}

/**
 * Automatically pauses combat when the window loses focus or the tab is hidden,
 * unless the fight is already paused, held by blocking dialogue, or gated by
 * the rotate-to-landscape overlay.
 */
export function useAutoPauseOnBlur(
  guard: AutoPauseGuard,
  onPause: () => void
): void {
  const active = shouldAutoPauseOnFocusLoss(guard);
  useEffect(() => {
    if (!active) return;
    return attachFocusLossPause(onPause);
  }, [active, onPause]);
}
