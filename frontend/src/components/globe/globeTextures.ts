import { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

export const LUNAR_BASE_TEXTURE_URL = '/textures/moon/lroc_color_2k.jpg';

export interface ManagedTextureState {
  texture: THREE.Texture | null;
  isLoading: boolean;
  error: string | null;
  retry: () => void;
}

function decodeImageElement(url: string, signal: AbortSignal): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';

    const onAbort = () => {
      img.onload = null;
      img.onerror = null;
      reject(new DOMException('Image load aborted', 'AbortError'));
    };

    if (signal.aborted) {
      onAbort();
      return;
    }

    signal.addEventListener('abort', onAbort, { once: true });

    img.onload = () => {
      signal.removeEventListener('abort', onAbort);
      resolve(img);
    };
    img.onerror = () => {
      signal.removeEventListener('abort', onAbort);
      reject(new Error(`Failed to decode texture image from ${url}`));
    };
    img.src = url;
  });
}

async function fetchAndBuildTexture(
  url: string,
  options: {
    srgb: boolean;
    nearest: boolean;
    signal: AbortSignal;
  },
): Promise<THREE.Texture> {
  const response = await fetch(url, { signal: options.signal });
  if (!response.ok) {
    throw new Error(`HTTP ${response.status} while loading texture`);
  }
  const blob = await response.blob();
  const objectUrl = URL.createObjectURL(blob);

  try {
    const img = await decodeImageElement(objectUrl, options.signal);
    const texture = new THREE.Texture(img);
    texture.colorSpace = options.srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    texture.wrapS = THREE.ClampToEdgeWrapping;
    texture.wrapT = THREE.ClampToEdgeWrapping;
    if (options.nearest) {
      texture.minFilter = THREE.NearestFilter;
      texture.magFilter = THREE.NearestFilter;
      texture.generateMipmaps = false;
    } else {
      texture.minFilter = THREE.LinearMipmapLinearFilter;
      texture.magFilter = THREE.LinearFilter;
      texture.generateMipmaps = true;
    }
    texture.flipY = true;
    texture.needsUpdate = true;
    return texture;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

function useManagedTexture(
  url: string | undefined,
  options: { srgb: boolean; nearest: boolean },
): ManagedTextureState {
  const [texture, setTexture] = useState<THREE.Texture | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(Boolean(url));
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const activeTextureRef = useRef<THREE.Texture | null>(null);

  const retry = useCallback(() => {
    setAttempt((n) => n + 1);
  }, []);

  useEffect(() => {
    if (!url) {
      if (activeTextureRef.current) {
        activeTextureRef.current.dispose();
        activeTextureRef.current = null;
      }
      setTexture(null);
      setIsLoading(false);
      setError(null);
      return;
    }

    const controller = new AbortController();
    let cancelled = false;
    // A newly selected scientific layer must never display the previous layer's pixels,
    // including while loading or after a failed fetch.
    if (activeTextureRef.current) {
      activeTextureRef.current.dispose();
      activeTextureRef.current = null;
    }
    setTexture(null);
    setIsLoading(true);
    setError(null);

    void fetchAndBuildTexture(url, {
      srgb: options.srgb,
      nearest: options.nearest,
      signal: controller.signal,
    })
      .then((nextTexture) => {
        if (cancelled) {
          nextTexture.dispose();
          return;
        }
        const prev = activeTextureRef.current;
        activeTextureRef.current = nextTexture;
        setTexture(nextTexture);
        setIsLoading(false);
        setError(null);
        if (prev && prev !== nextTexture) {
          prev.dispose();
        }
      })
      .catch((err: unknown) => {
        if (cancelled || (err instanceof DOMException && err.name === 'AbortError')) {
          return;
        }
        setIsLoading(false);
        setError(err instanceof Error ? err.message : 'Unable to load texture asset.');
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [url, options.srgb, options.nearest, attempt]);

  useEffect(() => {
    return () => {
      if (activeTextureRef.current) {
        activeTextureRef.current.dispose();
        activeTextureRef.current = null;
      }
    };
  }, []);

  return { texture, isLoading, error, retry };
}

/** Load and manage NASA SVS CGI Moon Kit lroc_color_2k.jpg base texture. */
export function useLunarBaseTexture(): ManagedTextureState {
  return useManagedTexture(LUNAR_BASE_TEXTURE_URL, { srgb: true, nearest: false });
}

/**
 * Load and manage a processed PRADAN PNG overlay texture via backend API.
 * Uses NearestFilter without mipmaps so alpha=0 nodata boundaries never bleed dark fringes,
 * and disposes previous GPU textures immediately on layer changes.
 */
export function usePradanOverlayTexture(imageUrl: string | undefined): ManagedTextureState {
  return useManagedTexture(imageUrl, { srgb: false, nearest: true });
}
