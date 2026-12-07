import { ChevronDown, ChevronUp } from 'lucide-react';
import { useId, useState, type ReactNode } from 'react';
import { Alert } from '../common/Alert';
import { Button } from '../common/Button';

export function AnalysisDisclosure({ title, children }: { title: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const regionId = useId();
  return (
    <div className="min-w-0 rounded-lg border border-lunar-border bg-lunar-surface">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={regionId}
        onClick={() => setOpen((value) => !value)}
        className="flex w-full items-center justify-between gap-3 rounded-lg px-4 py-3 text-left text-xs font-semibold text-lunar-text hover:bg-lunar-panel/60"
      >
        <span>{title}</span>
        {open ? (
          <ChevronUp className="h-4 w-4 shrink-0 text-lunar-muted" aria-hidden="true" />
        ) : (
          <ChevronDown className="h-4 w-4 shrink-0 text-lunar-muted" aria-hidden="true" />
        )}
      </button>
      <div id={regionId} hidden={!open}>
        {open && (
          <div className="min-w-0 space-y-4 border-t border-lunar-border p-4">{children}</div>
        )}
      </div>
    </div>
  );
}

export function AnalysisErrorState({
  message,
  onRetry,
  retryLabel = 'Retry analysis',
}: {
  message: string;
  onRetry: () => void;
  retryLabel?: string;
}) {
  return (
    <Alert tone="error" title={message}>
      <p className="mb-3">
        Other explorer layers remain available. Please retry this analysis request.
      </p>
      <Button size="sm" variant="secondary" onClick={onRetry}>
        {retryLabel}
      </Button>
    </Alert>
  );
}
