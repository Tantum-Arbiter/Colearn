import type { Metadata } from 'next';
import { Fredoka, Nunito } from 'next/font/google';
import './globals.css';
import { LanguageProvider } from '@/i18n/LanguageContext';
import Header from '@/components/Header';
import { PageArrival } from '@/components/PageLink';
import Footer from '@/components/Footer';
import LanguageSelector from '@/components/LanguageSelector';

const fredoka = Fredoka({
  subsets: ['latin', 'latin-ext'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-fredoka',
  display: 'swap',
});

const nunito = Nunito({
  subsets: ['latin', 'latin-ext'],
  weight: ['400', '600', '700', '800'],
  variable: '--font-nunito',
  display: 'swap',
});

const DESCRIPTION =
  'Early Roots is a calm app for children up to six and their grown-ups: picture books to read or record in your own voice, wind instruments played by blowing, and a gentle weekly island trail. No adverts.';

export const metadata: Metadata = {
  metadataBase: new URL('https://earlyroots.co.uk'),
  title: 'Early Roots | Stories, Music & Early Learning for Ages 0–6',
  description: DESCRIPTION,
  keywords: ['early learning app', 'picture books for children', 'record a bedtime story', 'kids music instruments', 'screen time limits', 'parent child app'],
  alternates: { canonical: '/' },
  openGraph: {
    title: 'Early Roots | Read together. Make music. Grow a little every day.',
    description: DESCRIPTION,
    type: 'website',
    siteName: 'Early Roots',
    locale: 'en_GB',
  },
  twitter: { card: 'summary_large_image' },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" data-scroll-behavior="smooth" className={`${fredoka.variable} ${nunito.variable}`}>
      <body className="min-h-screen flex flex-col">
        <LanguageProvider>
          <PageArrival />
          <Header />
          <main className="flex-1">{children}</main>
          <Footer />
          <LanguageSelector />
        </LanguageProvider>
      </body>
    </html>
  );
}
