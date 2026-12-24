import { useEffect, useState } from 'react';
import { chromaKeyToTrimmedCanvas } from '../game/sprites';

const cutoutCache = new Map<string, string>();

/** Transparent PNG url for a green-screen illustration, or `null` while it is being cut out. */
export function useChromaCutoutUrl(src: string): string | null {
  const [cutoutUrl, setCutoutUrl] = useState<string | null>(() => cutoutCache.get(src) ?? null);

  useEffect(() => {
    const cached = cutoutCache.get(src);
    setCutoutUrl(cached ?? null);
    if (cached) return;
    let cancelled = false;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (cancelled) return;
      try {
        const res = chromaKeyToTrimmedCanvas(img, 360);
        if (!res) return;
        const url = res.trimmed.toDataURL('image/png');
        cutoutCache.set(src, url);
        setCutoutUrl(url);
      } catch {
        // A tainted canvas leaves the caller's empty state in place.
      }
    };
    img.src = src;
    return () => {
      cancelled = true;
    };
  }, [src]);

  return cutoutUrl;
}
