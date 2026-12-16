import type { Metadata } from 'next';
import Link from 'next/link';
import ProsePage from '@/components/ProsePage';
import { SITE } from '@/lib/site';

export const metadata: Metadata = {
  title: 'About · Wave Tally',
  description: 'What Wave Tally does, how it counts waves from a GPS track, and who makes it.',
};

export default function AboutPage() {
  return (
    <ProsePage title="About Wave Tally">
      <p>
        Wave Tally counts the waves you caught in a surf session. Give it the GPS track from your watch or phone and it
        shows every ride: how long, how far, how fast. It also shows where each ride was on the map and how much
        paddling you did in between.
      </p>
      <p>
        It started as a question every surfer has asked in the car park: how many did I actually get? Most watches
        record the track but don&apos;t count the rides. Wave Tally does.
      </p>

      <h2>How it counts</h2>
      <ul>
        <li>
          <strong>Clean the track.</strong> GPS points are sorted, duplicates dropped and impossible jumps removed. The
          track is then evened out to one point a second.
        </li>
        <li>
          <strong>Find the fast bits.</strong> Paddling rarely tops 1.5 m/s. A ride starts when you go faster than about
          2.5 m/s, and lasts while you stay above about 1.8 m/s.
        </li>
        <li>
          <strong>Keep the real rides.</strong> A ride has to last at least 3 seconds, cover at least 15 metres, and
          head roughly towards the beach. That filters out fast paddles back out and drifting in a rip.
        </li>
        <li>
          <strong>Trim the walk.</strong> Time spent walking to and from the water at the start and end isn&apos;t
          counted as time in the water.
        </li>
      </ul>
      <p>Every surf break is different, so you can adjust these settings on any session and watch the count update.</p>

      <h2>Where you surfed</h2>
      <p>
        Wave Tally names each session after the surf break it was at. It takes the spot where your rides started and
        looks for a known break within a kilometre. If the nearest one is a little further off, up to three
        kilometres, the session is named &ldquo;Near&rdquo; that break instead. This happens in your browser too: your location isn&apos;t sent
        anywhere. It knows California&apos;s breaks so far, using spot names and positions from Surfline.
      </p>

      <h2>What it can&apos;t see</h2>
      <p>
        Wave Tally only sees your speed and direction, so it can get things wrong. A short ride in weak surf can fall
        under the thresholds. A fast duck-dive or a bodyboard kick can look like a ride. GPS recorded only every few
        seconds makes short rides hard to spot. The counts are a good estimate, not a judge&apos;s scorecard.
      </p>

      <h2>Your data stays with you</h2>
      <p>
        Your file is read and analysed in your browser. It isn&apos;t uploaded to us, and saved sessions live only on
        your device. There are no accounts, ads or trackers. The <Link href="/privacy">privacy policy</Link> has the
        details, including how the optional Strava import works.
      </p>

      <h2>Files it reads</h2>
      <ul>
        <li>GPX and TCX files from most watches, phones and apps.</li>
        <li>Strava activity links, either by connecting your Strava account or by downloading the file from Strava.</li>
      </ul>

      <h2>Who makes it</h2>
      <p>Wave Tally is made by {SITE.operator}.</p>
      <p>
        Wave Tally isn&apos;t affiliated with or endorsed by Strava, Surfline, Garmin, Apple or any other device or app maker.
      </p>
    </ProsePage>
  );
}
