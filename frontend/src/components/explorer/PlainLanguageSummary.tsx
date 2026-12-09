import { useId, type ReactNode } from 'react';
import { Info } from 'lucide-react';

export function PlainLanguageSummary({
  children,
  title = 'In simple terms',
  more,
}: {
  children: ReactNode;
  title?: string;
  more?: ReactNode;
}) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="plain-language-summary">
      <h4 id={id} className="flex items-center gap-2 text-xs font-semibold text-lunar-cyan">
        <Info className="h-4 w-4" aria-hidden="true" />
        {title}
      </h4>
      <p className="mt-2 text-sm leading-relaxed text-lunar-text">{children}</p>
      {more && (
        <details className="mt-2 text-xs">
          <summary>Learn more</summary>
          {more}
        </details>
      )}
    </section>
  );
}
