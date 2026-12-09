import { Suspense } from 'react';
import SessionView from '@/components/SessionView';

export default function SessionPage({ params }: PageProps<'/session/[id]'>) {
  return (
    <Suspense fallback={<p className="text-muted">Loading session…</p>}>
      {params.then(({ id }) => (
        <SessionView id={id} />
      ))}
    </Suspense>
  );
}
