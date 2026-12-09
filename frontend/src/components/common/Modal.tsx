import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

/** A contained dialog; background is inert and focus returns to its initiating control. */
export function Modal({
  titleId,
  onClose,
  children,
  className = '',
}: {
  titleId: string;
  onClose: () => void;
  children: ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    const siblings = Array.from(document.body.children).filter(
      (el) => el !== ref.current?.parentElement,
    ) as HTMLElement[];
    const prior = siblings.map((el) => el.inert);
    siblings.forEach((el) => {
      el.inert = true;
    });
    document.body.style.overflow = 'hidden';
    ref.current?.querySelector<HTMLElement>('[data-dialog-focus]')?.focus();
    return () => {
      siblings.forEach((el, i) => {
        el.inert = prior[i] ?? false;
      });
      document.body.style.overflow = overflow;
      previous?.focus();
    };
  }, []);
  return createPortal(
    <div className="modal-backdrop">
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={`modal-frame ${className}`}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            event.preventDefault();
            event.stopPropagation();
            onClose();
          }
          if (event.key !== 'Tab') return;
          const items = Array.from(
            ref.current?.querySelectorAll<HTMLElement>(
              'button:not([disabled]),a[href],input:not([disabled]),select:not([disabled]),summary,[tabindex="0"]',
            ) ?? [],
          ).filter(
            (el) => !el.closest('[hidden]') && !el.closest('details:not([open]) > :not(summary)'),
          );
          const first = items[0],
            last = items.at(-1);
          if (
            event.shiftKey &&
            (document.activeElement === first ||
              !items.includes(document.activeElement as HTMLElement))
          ) {
            event.preventDefault();
            last?.focus();
          } else if (
            !event.shiftKey &&
            (document.activeElement === last ||
              !items.includes(document.activeElement as HTMLElement))
          ) {
            event.preventDefault();
            first?.focus();
          }
        }}
      >
        {children}
      </div>
    </div>,
    document.body,
  );
}
