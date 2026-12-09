import type { ReactNode } from 'react';

export function ScientificDetails({
  children,
  title = 'Scientific details',
  id,
}: {
  children: ReactNode;
  title?: string;
  id?: string;
}) {
  return (
    <details id={id} className="scientific-details">
      <summary>{title}</summary>
      <div className="mt-4 min-w-0 space-y-4">{children}</div>
    </details>
  );
}
