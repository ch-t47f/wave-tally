import type { ReactNode } from 'react';

/** Shell for long-form pages: a display heading, an optional dated subtitle, then prose. */
export default function ProsePage({
  title,
  updated,
  children,
}: {
  title: string;
  updated?: string;
  children: ReactNode;
}) {
  return (
    <article className="prose-page body">
      <h1 className="display-l">{title}</h1>
      {updated && <p className="mono mt-2 text-sm text-ink-muted">Last updated {updated}</p>}
      <div className="mt-6">{children}</div>
    </article>
  );
}
