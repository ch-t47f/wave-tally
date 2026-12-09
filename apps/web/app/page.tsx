import { Suspense } from 'react';
import RecentSessions from '@/components/RecentSessions';
import UploadDropzone from '@/components/UploadDropzone';

export default function Home() {
  return (
    <div className="space-y-8">
      <section className="space-y-2">
        <h1 className="text-3xl font-semibold tracking-tight">How many waves did you catch?</h1>
        <p className="max-w-2xl text-muted">
          Upload the GPS file from your surf session to see every wave you rode, how far and fast you went, and
          how much paddling you did. Files are analysed in your browser and never uploaded.
        </p>
      </section>
      <UploadDropzone />
      <Suspense fallback={null}>
        <RecentSessions />
      </Suspense>
    </div>
  );
}
