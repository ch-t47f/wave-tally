import { Suspense } from 'react';
import { PageLoader } from '@/components/Loader';
import SessionView from '@/components/SessionView';

export default function SessionPage({ params }: PageProps<'/session/[id]'>) {
  return (
    <Suspense fallback={<PageLoader />}>
      {params.then(({ id }) => (
        <SessionView id={id} />
      ))}
    </Suspense>
  );
}
