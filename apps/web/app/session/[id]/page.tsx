import { Suspense } from 'react';
import SessionView from '@/components/SessionView';

export default function SessionPage({ params }: PageProps<'/session/[id]'>) {
  return (
    <Suspense fallback={<p className="body text-ink-muted">Loading session…</p>}>
      {params.then(({ id }) => (
        <SessionView id={id} />
      ))}
    </Suspense>
  );
}
