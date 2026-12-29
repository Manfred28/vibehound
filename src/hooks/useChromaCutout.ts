import { useEffect, useState } from 'react';
import { chromaKeyToTrimmedCanvas } from '../game/sprites';

const cutoutCache = new Map<string, string>();
const pendingCutouts = new Map<string, Promise<string | null>>();
const decodedCutoutImages = new Map<string, HTMLImageElement>();

function keepDecoded(url: string): void {
  if (typeof Image === 'undefined' || decodedCutoutImages.has(url)) return;
  const img = new Image();
  img.decoding = 'async';
  decodedCutoutImages.set(url, img);
  img.src = url;
  if (typeof img.decode === 'function') {
    img.decode().catch(() => {});
  }
}

/** Pre-computes and caches the transparent PNG cutout for a green-screen illustration. */
export function preloadChromaCutout(src: string): Promise<string | null> {
  const cached = cutoutCache.get(src);
  if (cached) return Promise.resolve(cached);
  const existing = pendingCutouts.get(src);
  if (existing) return existing;
  if (typeof Image === 'undefined') return Promise.resolve(null);

  const promise = new Promise<string | null>((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const res = chromaKeyToTrimmedCanvas(img, 360);
        if (!res) {
          resolve(null);
          return;
        }
        const url = res.trimmed.toDataURL('image/png');
        cutoutCache.set(src, url);
        keepDecoded(url);
        resolve(url);
      } catch {
        resolve(null);
      } finally {
        pendingCutouts.delete(src);
      }
    };
    img.onerror = () => {
      pendingCutouts.delete(src);
      resolve(null);
    };
    img.src = src;
  });

  pendingCutouts.set(src, promise);
  return promise;
}

/** Transparent PNG url for a green-screen illustration, or `null` while it is being cut out. */
export function useChromaCutoutUrl(src: string): string | null {
  const cached = cutoutCache.get(src) ?? null;
  const [resolved, setResolved] = useState<{ src: string; url: string } | null>(null);

  useEffect(() => {
    if (cutoutCache.has(src)) return;
    let cancelled = false;
    preloadChromaCutout(src).then((url) => {
      if (!cancelled && url) {
        setResolved({ src, url });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [src]);

  if (cached) return cached;
  return resolved && resolved.src === src ? resolved.url : null;
}
