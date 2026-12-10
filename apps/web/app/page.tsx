import Link from 'next/link';
import { Suspense } from 'react';
import RecentSessions from '@/components/RecentSessions';
import UploadDropzone from '@/components/UploadDropzone';

export default function Home() {
  return (
    <div className="space-y-10">
      <section className="space-y-3">
        <h1 className="display-l">Count every ride</h1>
        <p className="body max-w-2xl text-ink-muted">
          Upload the GPS file from your surf session to see every wave you caught, how long and how fast, and how much
          paddling you did. Your file is read in this browser and never uploaded.{' '}
          <Link href="/privacy" className="focus-ring underline underline-offset-[3px]">
            How we handle your data
          </Link>
        </p>
      </section>
      <UploadDropzone />
      <Suspense fallback={null}>
        <RecentSessions />
      </Suspense>
    </div>
  );
}
