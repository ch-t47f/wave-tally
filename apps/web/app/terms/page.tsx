import type { Metadata } from 'next';
import Link from 'next/link';
import ProsePage from '@/components/ProsePage';
import { SITE } from '@/lib/site';

export const metadata: Metadata = {
  title: 'Terms of use · Wave Tally',
  description: 'The terms for using Wave Tally.',
};

export default function TermsPage() {
  return (
    <ProsePage title="Terms of use" updated={SITE.legalUpdated}>
      <p>
        These terms cover your use of Wave Tally at {SITE.url.replace('https://', '')}, run by {SITE.operator}{' '}
        (&ldquo;we&rdquo;). By using Wave Tally you agree to them. If you don&apos;t agree, please don&apos;t use it.
      </p>

      <h2>What Wave Tally is</h2>
      <p>
        Wave Tally is a free tool that estimates the waves you caught, and related stats, from a GPS recording of a surf
        session. It runs mostly in your browser. The <Link href="/privacy">privacy policy</Link> explains how your data
        is handled and forms part of these terms.
      </p>

      <h2>Estimates, not facts</h2>
      <p>
        Wave counts, speeds, distances and times are worked out from GPS data, which is often noisy. They may be wrong.
        Wave Tally is for interest and personal tracking only.{' '}
        <strong>
          Don&apos;t rely on it for safety, navigation, rescue, medical decisions, or judging a competition.
        </strong>{' '}
        Always check conditions and surf within your ability.
      </p>

      <h2>Your files and data</h2>
      <ul>
        <li>Only use files and Strava activities that are yours, or that you have permission to use.</li>
        <li>
          You keep all rights to your data. We don&apos;t claim any ownership of it, and because your files are
          processed in your browser we don&apos;t receive them.
        </li>
        <li>
          Sessions are saved only in your browser. Clearing browser data, switching devices or a browser problem can
          lose them, and we can&apos;t recover them. Keep your original files if they matter to you.
        </li>
      </ul>

      <h2>Fair use</h2>
      <p>Please don&apos;t:</p>
      <ul>
        <li>try to disrupt, overload or break into the service or the systems it relies on;</li>
        <li>use the Strava import to access activities you aren&apos;t allowed to see;</li>
        <li>scrape or automate requests to our server beyond normal personal use;</li>
        <li>use Wave Tally for anything unlawful.</li>
      </ul>
      <p>We may block access that breaks these rules or puts the service at risk.</p>

      <h2>Other services</h2>
      <p>
        Wave Tally works with services we don&apos;t control: Strava for activity import, and Esri and OpenStreetMap for
        maps. When you use them through Wave Tally, their own terms apply as well, including the{' '}
        <a href="https://www.strava.com/legal/terms" target="_blank" rel="noreferrer">
          Strava terms of service
        </a>
        . We aren&apos;t responsible for those services, and Wave Tally isn&apos;t affiliated with or endorsed by Strava
        or any device maker.
      </p>

      <h2>The code</h2>
      <p>
        Wave Tally&apos;s source code is published on{' '}
        <a href={SITE.repo} target="_blank" rel="noreferrer">
          GitHub
        </a>
        . The name, logos and visual design are ours and aren&apos;t covered by anything that lets you use the code.
      </p>

      <h2>No warranty</h2>
      <p>
        Wave Tally is provided &ldquo;as is&rdquo; and &ldquo;as available&rdquo;, without warranties of any kind, as
        far as the law allows. We don&apos;t promise it will be accurate, always available, or free of errors. We may
        change, pause or stop it at any time.
      </p>

      <h2>Limit of liability</h2>
      <p>
        As far as the law allows, we aren&apos;t liable for any indirect or consequential loss, or for lost data,
        arising from your use of Wave Tally. That includes decisions you make based on its numbers. Nothing in these
        terms limits liability that can&apos;t be limited by law, or takes away rights you have as a consumer where you
        live.
      </p>

      <h2>Changes</h2>
      <p>
        We may update these terms. The date at the top shows the latest version. If you keep using Wave Tally after a
        change, the new terms apply.
      </p>

      <h2>Contact</h2>
      <p>
        Questions about these terms? <a href={SITE.contact}>Open an issue on GitHub</a>.
      </p>
    </ProsePage>
  );
}
