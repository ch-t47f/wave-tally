import type { Metadata } from 'next';
import { DM_Mono, DM_Sans, Londrina_Solid } from 'next/font/google';
import Image from 'next/image';
import Link from 'next/link';
import { SITE } from '@/lib/site';
import './globals.css';

const londrina = Londrina_Solid({ weight: ['900'], subsets: ['latin'], variable: '--font-londrina' });
const dmSans = DM_Sans({ weight: ['400', '600'], subsets: ['latin'], variable: '--font-dm-sans' });
const dmMono = DM_Mono({ weight: ['500'], subsets: ['latin'], variable: '--font-dm-mono' });

const description = 'Count every ride. Upload a surf session’s GPS file and see how many waves you caught, how long and how fast.';

export const metadata: Metadata = {
  metadataBase: new URL(SITE.url),
  title: 'Wave Tally',
  description,
  // Link previews (iMessage, WhatsApp, Slack…); the image comes from app/opengraph-image.tsx.
  openGraph: { type: 'website', siteName: SITE.name, title: 'Wave Tally', description, url: '/' },
  twitter: { card: 'summary_large_image', title: 'Wave Tally', description },
};

/** Follow the OS light/dark setting before first paint (tokens switch on data-theme). */
const themeScript = `(function(){try{var m=window.matchMedia("(prefers-color-scheme: dark)");var s=function(){document.documentElement.setAttribute("data-theme",m.matches?"dark":"light")};s();m.addEventListener("change",s)}catch(e){}})()`;

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html
      lang="en"
      data-theme="light"
      suppressHydrationWarning
      className={`${londrina.variable} ${dmSans.variable} ${dmMono.variable} h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="flex min-h-full flex-col">
        <header className="on-glass border-b-2 border-on-glass bg-glass">
          <div className="mx-auto flex max-w-[1200px] items-center gap-4 px-4 py-3 sm:px-6">
            <Link href="/" className="focus-ring flex items-center gap-3 rounded-s" aria-label="Wave Tally home">
              {/* App bar is glass in both themes, so always the primary stamp. */}
              <Image src="/brand/wave-tally-stamp.svg" width={36} height={36} alt="" unoptimized priority />
              <span className="display-s tracking-[0.03em]">Wave Tally</span>
            </Link>
            <span className="flex-1" />
            <nav className="hidden items-center gap-6 sm:flex">
              <Link href="/" className="focus-ring border-b-[3px] border-on-glass py-1 text-sm font-semibold">
                Sessions
              </Link>
              <Link href="/#upload" className="btn btn-primary">
                Upload session
              </Link>
            </nav>
          </div>
        </header>
        <main className="mx-auto w-full max-w-[1200px] flex-1 px-4 py-6 sm:px-6 sm:py-8">{children}</main>
        <footer className="border-t-2 border-line bg-paper">
          <div className="body-s mx-auto flex max-w-[1200px] flex-col gap-3 px-4 py-6 text-ink-muted sm:flex-row sm:items-center sm:px-6">
            <p>
              © {SITE.copyrightYear} {SITE.operator}. Your sessions stay in your browser.
            </p>
            <span className="flex-1" />
            <nav aria-label="Site" className="flex flex-wrap gap-x-5 gap-y-2 font-semibold text-ink">
              <Link href="/about" className="focus-ring hover:underline">
                About
              </Link>
              <Link href="/privacy" className="focus-ring hover:underline">
                Privacy
              </Link>
              <Link href="/terms" className="focus-ring hover:underline">
                Terms
              </Link>
            </nav>
          </div>
        </footer>
      </body>
    </html>
  );
}
