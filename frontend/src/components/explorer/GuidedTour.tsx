import { useEffect, useRef, useState } from 'react';
import { Button } from '../common/Button';

const steps = [
  [
    'Switch your view',
    'Use 3D Globe to rotate the Moon or 2D Map for a flat view.',
    '[aria-label="Lunar explorer visualization dimension"]',
  ],
  [
    'Choose a validated layer',
    'Select a V1 numeric estimate, V2 visual product or X-ray ratio.',
    '[aria-label="Active layer"]',
  ],
  [
    'Select a lunar location',
    'Click a coloured track, enter coordinates or try an example. Grey surface may have no active map value.',
    '.explorer-viewport',
  ],
  [
    'Read Coordinate Insights',
    'Check availability first, then the result, its meaning and essential caution.',
    '.coordinate-insights',
  ],
  [
    'Explore the four views',
    'Overview explains the result; Composition, All Layers and Analysis reveal more evidence.',
    '[aria-label="Coordinate insights views"]',
  ],
  [
    'Generate a report',
    'After selecting a location, choose Report. The three steps guide you to an attributed PDF and evidence downloads.',
    '.coordinate-insights',
  ],
] as const;

export function GuidedTour({ onClose }: { onClose: () => void }) {
  const [step, setStep] = useState(0);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    return () => previous?.focus();
  }, []);
  useEffect(() => {
    heading.current?.focus();
    const target = document.querySelector(steps[step]![2]);
    target?.setAttribute('data-tour-target', 'true');
    return () => target?.removeAttribute('data-tour-target');
  }, [step]);
  useEffect(() => {
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onClose();
      }
    };
    document.addEventListener('keydown', escape);
    return () => document.removeEventListener('keydown', escape);
  }, [onClose]);
  return (
    <section role="region" aria-label="Explorer guided tour" className="guided-tour">
      <p className="text-xs text-lunar-cyan" aria-live="polite">
        Step {step + 1} of {steps.length}
      </p>
      <h2 ref={heading} tabIndex={-1} className="mt-2 font-semibold">
        {steps[step]![0]}
      </h2>
      <p className="my-3 text-sm text-lunar-muted">{steps[step]![1]}</p>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="ghost" onClick={onClose}>
          Skip
        </Button>
        <Button
          size="sm"
          variant="secondary"
          disabled={step === 0}
          onClick={() => setStep(step - 1)}
        >
          Previous
        </Button>
        <Button
          size="sm"
          onClick={() => (step === steps.length - 1 ? onClose() : setStep(step + 1))}
        >
          {step === steps.length - 1 ? 'Finish' : 'Next'}
        </Button>
      </div>
    </section>
  );
}
