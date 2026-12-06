import { Component, type ReactNode } from 'react';
import { AlertTriangle, Map, RotateCcw } from 'lucide-react';
import { Button } from '../common/Button';

interface GlobeErrorBoundaryProps {
  children: ReactNode;
  onFallbackTo2D: () => void;
}

interface GlobeErrorBoundaryState {
  hasError: boolean;
  errorMessage: string | null;
}

export class GlobeErrorBoundary extends Component<
  GlobeErrorBoundaryProps,
  GlobeErrorBoundaryState
> {
  override state: GlobeErrorBoundaryState = {
    hasError: false,
    errorMessage: null,
  };

  static getDerivedStateFromError(error: Error): GlobeErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || 'Unable to initialize the 3D WebGL lunar canvas.',
    };
  }

  override componentDidCatch() {
    // Error is captured in boundary state for recoverable fallback UI.
  }

  private handleRetry = () => {
    this.setState({ hasError: false, errorMessage: null });
  };

  override render() {
    if (this.state.hasError) {
      return (
        <div
          className="flex h-[520px] flex-col items-center justify-center gap-4 rounded-lg border border-lunar-border bg-lunar-bg p-6 text-center"
          role="alert"
        >
          <AlertTriangle className="h-8 w-8 text-lunar-amber" aria-hidden="true" />
          <div className="max-w-md space-y-1.5">
            <h3 className="text-sm font-semibold text-lunar-text">3D Globe Unavailable</h3>
            <p className="text-xs text-lunar-muted">
              {this.state.errorMessage ??
                'WebGL rendering encountered an error on this device. You can switch to the accessible 2D planetocentric map without losing your selected layer.'}
            </p>
          </div>
          <div className="flex flex-wrap justify-center gap-2">
            <Button type="button" size="sm" onClick={this.props.onFallbackTo2D}>
              <Map className="h-3.5 w-3.5" aria-hidden="true" />
              Switch to 2D Map
            </Button>
            <Button type="button" size="sm" variant="secondary" onClick={this.handleRetry}>
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Retry 3D View
            </Button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
