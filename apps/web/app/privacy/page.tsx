import type { Metadata } from 'next';
import Link from 'next/link';
import ProsePage from '@/components/ProsePage';
import { SITE } from '@/lib/site';

export const metadata: Metadata = {
  title: 'Privacy policy · Wave Tally',
  description: 'What Wave Tally does with your GPS files, Strava data and browser storage.',
};

export default function PrivacyPage() {
  return (
    <ProsePage title="Privacy policy" updated={SITE.legalUpdated}>
      <p>
        Wave Tally is run by {SITE.operator} (&ldquo;we&rdquo;). This policy covers {SITE.url.replace('https://', '')}{' '}
        and explains what happens to your data when you use it. In short: your sessions stay in your browser. We
        don&apos;t have accounts, ads or analytics, and we don&apos;t sell anything about you.
      </p>

      <h2>Your GPS files</h2>
      <p>
        When you choose a GPX or TCX file, it is read and analysed by code running in your browser.{' '}
        <strong>The file is not uploaded to us.</strong> A GPS track shows where you were and when, and sometimes your
        heart rate, so we designed Wave Tally to never need it on a server.
      </p>
      <p>
        Sessions you analyse are saved in your browser&apos;s own storage (IndexedDB) so you can open them again. They
        stay on that device and browser. They aren&apos;t backed up or synced, and we can&apos;t see them. We ask your
        browser to keep them rather than clear them automatically, though browsers decide for themselves. You can delete
        a session from the list on the home page, or clear everything by clearing this site&apos;s data in your browser
        settings.
      </p>

      <h2>Strava</h2>
      <p>Strava import is optional. There are two ways it touches our server.</p>
      <h3>Pasting a Strava link</h3>
      <p>
        If you paste a short Strava share link (such as strava.app.link/&hellip;), your browser sends just that link to
        our server. The server follows it on Strava to find the activity number and returns that number. We don&apos;t
        store the link.
      </p>
      <h3>Connecting your Strava account</h3>
      <p>
        If you choose to connect Strava, you sign in on Strava&apos;s own site and approve read access to your
        activities. Strava then gives us access tokens, which we keep in an encrypted cookie in your browser. We
        don&apos;t keep them in a database. The cookie also holds your Strava first name, to show who is connected.
      </p>
      <p>
        When you import an activity, our server uses those tokens to fetch that one activity&apos;s name, sport, start
        time and GPS track, plus elevation and heart rate if recorded. It passes them straight back to your browser,
        which analyses and saves them like an uploaded file. Our server doesn&apos;t store the activity.
      </p>
      <p>
        If you choose from your Strava activities, our server fetches a list of your most recent activities (name,
        sport, start time, duration, distance and whether it has GPS) and passes it straight back to your browser to
        show. Nothing is fetched until you open the list, and our server doesn&apos;t store it.
      </p>
      <p>
        We only use Strava data to show your own analysis back to you. We don&apos;t share it, sell it, or use it to
        train AI models. You can disconnect at any time from the Strava panel on the home page. That deletes the cookie
        and asks Strava to revoke our access. You can also revoke access from your{' '}
        <a href="https://www.strava.com/settings/apps" target="_blank" rel="noreferrer">
          Strava settings
        </a>
        . Strava&apos;s own handling of your data is covered by{' '}
        <a href="https://www.strava.com/legal/privacy" target="_blank" rel="noreferrer">
          Strava&apos;s privacy policy
        </a>
        .
      </p>

      <h2>Cookies and browser storage</h2>
      <ul>
        <li>
          <strong>wt_strava</strong>: your encrypted Strava connection. Set only if you connect Strava. Lasts up to 180
          days or until you disconnect.
        </li>
        <li>
          <strong>wt_strava_oauth</strong>: a one-time security check while you&apos;re on Strava&apos;s sign-in page.
          Lasts 10 minutes.
        </li>
        <li>
          <strong>Local storage</strong>: your metric or imperial choice, and your saved sessions (see above).
        </li>
      </ul>
      <p>
        These are all needed for features you choose to use. We don&apos;t use advertising, analytics or tracking
        cookies.
      </p>

      <h2>Maps</h2>
      <p>
        To draw your session on a map, your browser loads map pictures (tiles) directly from{' '}
        <a href="https://www.esri.com/en-us/privacy/overview" target="_blank" rel="noreferrer">
          Esri
        </a>{' '}
        (satellite) or{' '}
        <a href="https://osmfoundation.org/wiki/Privacy_Policy" target="_blank" rel="noreferrer">
          OpenStreetMap
        </a>{' '}
        (street map). Like any website, those services see your IP address and which tiles were requested. That means
        they can tell roughly which stretch of coast you&apos;re viewing. They don&apos;t receive your GPS file or your
        session details. Their privacy policies apply to those requests.
      </p>

      <h2>Surf conditions</h2>
      <p>
        To show the tide, swell, wind and temperatures for a session, your browser sends our server one position (where
        you caught your waves, rounded to about 100 m) and the session&apos;s start and end times. Our server passes
        that position and those times to{' '}
        <a href="https://open-meteo.com/en/terms" target="_blank" rel="noreferrer">
          Open-Meteo
        </a>{' '}
        for weather and swell and, near the US coast, to{' '}
        <a href="https://tidesandcurrents.noaa.gov/" target="_blank" rel="noreferrer">
          NOAA
        </a>{' '}
        for tide predictions, so those services see our server rather than you. They don&apos;t receive your GPS file
        or anything else about you. The conditions are then saved with the session in your browser. We don&apos;t
        store the position or the conditions on our server.
      </p>

      <h2>Hosting and server logs</h2>
      <p>
        Wave Tally is hosted by{' '}
        <a href="https://vercel.com/legal/privacy-policy" target="_blank" rel="noreferrer">
          Vercel
        </a>
        . Like most hosts, Vercel records basic request information, such as IP address, browser type, the page
        requested and the time, to run and secure the service. These logs are kept for a short time. We don&apos;t use
        them to identify or profile visitors.
      </p>

      <h2>Children</h2>
      <p>Wave Tally isn&apos;t aimed at children under 13, and we don&apos;t knowingly collect data from them.</p>

      <h2>Your rights</h2>
      <p>
        Your sessions live on your device, so you control them directly. Delete them in Wave Tally or clear your browser
        data. For Strava, disconnect as described above. We hold no other personal data about you.
      </p>

      <h2>Changes</h2>
      <p>
        If we change how Wave Tally handles data, we&apos;ll update this page and the date at the top. Significant
        changes, such as starting to store sessions on a server, will be called out in the app before they apply to you.
      </p>

      <p>
        See also the <Link href="/terms">terms of use</Link> and <Link href="/about">about Wave Tally</Link>.
      </p>
    </ProsePage>
  );
}
