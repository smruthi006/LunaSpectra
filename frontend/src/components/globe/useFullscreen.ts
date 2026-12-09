import { type RefObject, useCallback, useEffect, useRef, useState } from 'react';

export interface FullscreenState {
  isFullscreen: boolean;
  isCssFallback: boolean;
  statusMessage: string | null;
  enterFullscreen: () => Promise<void>;
  exitFullscreen: () => Promise<void>;
  toggleFullscreen: () => Promise<void>;
}

/**
 * Manage native Fullscreen API activation from user gestures with automatic
 * CSS full-viewport fallback (`fixed inset-0`), Escape synchronization, and
 * reliable body scroll restoration on exit or unmount.
 */
export function useFullscreen(targetRef: RefObject<HTMLElement>): FullscreenState {
  const [isNativeFullscreen, setIsNativeFullscreen] = useState(false);
  const [isCssFallback, setIsCssFallback] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const previousOverflowRef = useRef<string | null>(null);

  const lockBodyScroll = useCallback(() => {
    if (typeof document === 'undefined') return;
    if (previousOverflowRef.current === null) {
      previousOverflowRef.current = document.body.style.overflow;
    }
    document.body.style.overflow = 'hidden';
  }, []);

  const restoreBodyScroll = useCallback(() => {
    if (typeof document === 'undefined') return;
    if (previousOverflowRef.current !== null) {
      document.body.style.overflow = previousOverflowRef.current;
      previousOverflowRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (isCssFallback) {
      lockBodyScroll();
    } else {
      restoreBodyScroll();
    }
  }, [isCssFallback, lockBodyScroll, restoreBodyScroll]);

  // Reliably restore scrolling on unmount even if CSS fallback was active.
  useEffect(() => {
    return () => {
      restoreBodyScroll();
    };
  }, [restoreBodyScroll]);

  // Synchronize Escape or native browser fullscreen changes.
  useEffect(() => {
    if (typeof document === 'undefined') return;

    function handleFullscreenChange() {
      const target = targetRef.current;
      const activeEl = document.fullscreenElement;
      const matched = Boolean(target && activeEl === target);
      setIsNativeFullscreen(matched);
      if (!matched) {
        setStatusMessage(null);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape' && isCssFallback) {
        setIsCssFallback(false);
        setStatusMessage('Exited full-screen exploration.');
      }
    }

    document.addEventListener('fullscreenchange', handleFullscreenChange);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [targetRef, isCssFallback]);

  const enterFullscreen = useCallback(async () => {
    const element = targetRef.current;
    if (!element) return;

    if (typeof element.requestFullscreen === 'function') {
      try {
        await element.requestFullscreen();
        setIsCssFallback(false);
        setIsNativeFullscreen(true);
        setStatusMessage('Entered full-screen exploration. Press Escape to exit.');
        return;
      } catch {
        // Browser blocked/rejected native fullscreen; activate accessible CSS fallback.
      }
    }

    setIsCssFallback(true);
    setStatusMessage('Entered full-screen viewport mode. Press Escape to exit.');
  }, [targetRef]);

  const exitFullscreen = useCallback(async () => {
    if (typeof document !== 'undefined' && document.fullscreenElement) {
      try {
        if (typeof document.exitFullscreen === 'function') {
          await document.exitFullscreen();
        }
      } catch {
        // Ignore if already exited by browser.
      }
    }
    setIsNativeFullscreen(false);
    setIsCssFallback(false);
    setStatusMessage('Exited full-screen exploration.');
  }, []);

  const toggleFullscreen = useCallback(async () => {
    if (isNativeFullscreen || isCssFallback) {
      await exitFullscreen();
    } else {
      await enterFullscreen();
    }
  }, [isNativeFullscreen, isCssFallback, enterFullscreen, exitFullscreen]);

  return {
    isFullscreen: isNativeFullscreen || isCssFallback,
    isCssFallback,
    statusMessage,
    enterFullscreen,
    exitFullscreen,
    toggleFullscreen,
  };
}
