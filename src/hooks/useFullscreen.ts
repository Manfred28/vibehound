import { useCallback, useEffect, useState } from 'react';

function isFullscreenSupported(): boolean {
  if (typeof document === 'undefined') return false;
  return Boolean(
    document.fullscreenEnabled &&
      typeof document.documentElement?.requestFullscreen === 'function'
  );
}

/**
 * Tracks browser fullscreen state and exposes a one-tap toggle so mobile Chrome users
 * can hide the browser's top and bottom toolbars cleanly when they want more sky.
 */
export function useFullscreen() {
  const [supported] = useState<boolean>(isFullscreenSupported);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(
    () => typeof document !== 'undefined' && Boolean(document.fullscreenElement)
  );

  useEffect(() => {
    if (!supported) return;
    const onChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, [supported]);

  const toggleFullscreen = useCallback(() => {
    if (!supported) return;
    if (document.fullscreenElement) {
      void document.exitFullscreen?.().catch(() => {});
    } else {
      void document.documentElement.requestFullscreen?.().catch(() => {});
    }
  }, [supported]);

  return { supported, isFullscreen, toggleFullscreen };
}
