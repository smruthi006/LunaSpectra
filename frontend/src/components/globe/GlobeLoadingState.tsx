import { AlertCircle, Loader2, Map, RotateCcw } from 'lucide-react';
import { Button } from '../common/Button';

interface GlobeLoadingStateProps {
  baseLoading: boolean;
  overlayLoading: boolean;
  baseError: string | null;
  overlayError: string | null;
  overlayLabel?: string;
  onRetryOverlay: () => void;
  onFallbackTo2D: () => void;
}

export function GlobeLoadingState({
  baseLoading,
  overlayLoading,
  baseError,
  overlayError,
  overlayLabel,
  onRetryOverlay,
  onFallbackTo2D,
}: GlobeLoadingStateProps) {
  if (overlayError) {
    return (
      <div
        className="absolute inset-x-4 top-4 z-20 flex flex-wrap items-center justify-between gap-2 rounded-md border border-lunar-red/50 bg-lunar-bg/95 px-3 py-2 text-xs text-red-200 backdrop-blur"
        role="alert"
      >
        <div className="flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0 text-lunar-red" aria-hidden="true" />
          <span>
            {overlayLabel ? (
              `${overlayLabel} image artifact is unavailable. Retry or turn off the analysis overlay to continue with source layers.`
            ) : (
              <>
                Overlay texture failed to load ({overlayError}). Check that{' '}
                <code>process_pradan_maps.py</code> artifacts are available on the backend.
              </>
            )}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <Button type="button" size="sm" variant="secondary" onClick={onRetryOverlay}>
            <RotateCcw className="h-3 w-3" aria-hidden="true" />
            Retry Overlay
          </Button>
          <Button type="button" size="sm" onClick={onFallbackTo2D}>
            <Map className="h-3 w-3" aria-hidden="true" />
            2D Map
          </Button>
        </div>
      </div>
    );
  }

  if (baseError) {
    return (
      <div
        className="pointer-events-none absolute inset-x-4 top-4 z-20 rounded-md border border-lunar-amber/40 bg-lunar-bg/90 px-3 py-2 text-xs text-amber-200 backdrop-blur"
        role="status"
        aria-live="polite"
      >
        NASA LROC lunar base texture unavailable ({baseError}); rendering neutral sphere with live
        PRADAN overlay.
      </div>
    );
  }

  if (baseLoading || overlayLoading) {
    return (
      <div
        className="pointer-events-none absolute left-4 top-4 z-20 inline-flex items-center gap-2 rounded-md border border-lunar-border bg-lunar-bg/90 px-3 py-1.5 text-xs text-lunar-text backdrop-blur"
        role="status"
        aria-live="polite"
      >
        <Loader2 className="h-3.5 w-3.5 animate-spin text-lunar-accent" aria-hidden="true" />
        <span>
          {baseLoading ? 'Loading NASA LROC lunar texture...' : 'Wrapping PRADAN layer overlay...'}
        </span>
      </div>
    );
  }

  return null;
}
