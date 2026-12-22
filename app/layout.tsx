import type { Metadata } from 'next';
import '../styles/globals.css';
import { SiteHeader } from '@/components/site-header';
import { SiteFooter } from '@/components/site-footer';
import { AmbientEffects } from '@/components/ambient-effects';
import { Toaster } from 'sonner';
import { ThemeProvider } from '@/components/theme-provider';
import { getLandingPageSettings } from '@/lib/landing-page-store';
import { readableTextColor } from '@/lib/landing-page';
import type { CSSProperties } from 'react';
import { cookies, headers } from 'next/headers';
import { LanguageProvider } from '@/components/language-provider';
import { OperationFeedbackProvider } from '@/components/operation-feedback';
import type { Language } from '@/lib/i18n/types';
import { publicSiteUrl } from '@/lib/public-site-url';
import { StructuredData } from '@/components/structured-data';
import { buildSiteIdentityJsonLd } from '@/lib/site-identity-schema';
import { publicFacebookCommunity } from '@/lib/public-community';

export const metadata: Metadata = {
  title: {
    default: 'BD Economics | SSC, HSC, Honours & Masters Economics',
    template: '%s | BD Economics',
  },
  description: 'Learn Economics in Bangladesh with BD Economics. Explore SSC, HSC, Honours and Masters courses, video lessons, books, MCQ practice and exam preparation resources.',
  metadataBase: new URL(publicSiteUrl()),
  icons: {
    icon: [{ url: '/icon.svg', type: 'image/svg+xml' }, { url: '/favicon.ico', sizes: 'any' }],
    apple: '/apple-icon.png',
  },
  openGraph: {
    type: 'website',
    siteName: 'BD Economics',
    title: 'BD Economics | SSC, HSC, Honours & Masters Economics',
    description: 'Learn Economics in Bangladesh with BD Economics. Explore SSC, HSC, Honours and Masters courses, video lessons, books, MCQ practice and exam preparation resources.',
    images: [{ url: '/social-share.png', width: 1200, height: 630, alt: 'BD Economics | SSC, HSC, Honours & Masters Economics' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'BD Economics | SSC, HSC, Honours & Masters Economics',
    description: 'Learn Economics in Bangladesh with BD Economics. Explore SSC, HSC, Honours and Masters courses, video lessons, books, MCQ practice and exam preparation resources.',
    images: ['/social-share.png'],
  },
}

export const dynamic = 'force-dynamic';

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = (await cookies()).get('economics-language')?.value;
  const requestCsp = (await headers()).get('Content-Security-Policy') ?? '';
  const nonce = requestCsp.match(/'nonce-([^']+)'/)?.[1];
  const initialLanguage: Language = locale === 'bn' ? 'bn' : 'en';
  const settings = await getLandingPageSettings();
  const { colors, logoUrl, footer } = settings;
  const siteIdentity = buildSiteIdentityJsonLd({
    siteUrl: publicSiteUrl(),
    logoUrl: logoUrl || '/icon.svg',
    youtubeUrls: settings.youtubeCommunity?.enabled ? settings.youtubeCommunity.channels.filter((channel) => channel.enabled).map((channel) => channel.url) : [],
    facebookUrls: publicFacebookCommunity(settings.facebookCommunity).filter((entry) => !entry.demo && entry.type === 'PAGE' && entry.officiallyVerified).map((entry) => entry.url),
  });
  const themeStyle = {
    '--site-primary': colors.primary,
    '--site-primary-soft': `color-mix(in srgb, ${colors.primary} 10%, white)`,
    '--site-primary-light': `color-mix(in srgb, ${colors.primary} 32%, white)`,
    '--site-primary-dark': `color-mix(in srgb, ${colors.primary} 72%, black)`,
    '--site-primary-contrast': readableTextColor(colors.primary),
    '--site-accent': colors.accent,
    '--site-accent-soft': `color-mix(in srgb, ${colors.accent} 10%, white)`,
    '--site-accent-dark': `color-mix(in srgb, ${colors.accent} 72%, black)`,
    '--site-accent-contrast': readableTextColor(colors.accent),
    '--site-page-light': colors.background,
    '--site-page-dark': `color-mix(in srgb, ${colors.background} 12%, #0b1220)`,
    '--site-page-contrast-light': readableTextColor(colors.background),
    '--site-page-contrast-dark': '#f8fafc',
    '--site-surface-light': colors.surface,
    '--site-surface-dark': `color-mix(in srgb, ${colors.surface} 12%, #172033)`,
    '--site-surface-contrast-light': readableTextColor(colors.surface),
    '--site-surface-contrast-dark': '#f8fafc',
    '--site-hero-light': colors.hero,
    '--site-hero-dark': `color-mix(in srgb, ${colors.hero} 78%, black)`,
    '--site-hero-contrast-light': readableTextColor(colors.hero),
    '--site-hero-contrast-dark': '#f8fafc',
  } as CSSProperties;
  return (
    <html lang={initialLanguage} suppressHydrationWarning>
      <body style={themeStyle} className="min-h-screen bg-slate-50 text-slate-900 antialiased">
        <script
          id="csp-zod-jitless"
          nonce={nonce}
          suppressHydrationWarning
          dangerouslySetInnerHTML={{ __html: `globalThis.__zod_globalConfig = Object.assign(globalThis.__zod_globalConfig || {}, { jitless: true })` }}
        />
        <ThemeProvider attribute="class" defaultTheme="dark" enableSystem={false} storageKey="economics-studies-theme" nonce={nonce}>
          <LanguageProvider initialLanguage={initialLanguage}>
          <OperationFeedbackProvider>
          <StructuredData data={siteIdentity} />
          <div className="relative min-h-screen overflow-x-clip">
            <div aria-hidden="true" className="site-page-glow pointer-events-none absolute inset-x-0 top-0 -z-10 h-[42rem]" />
            <SiteHeader logoUrl={logoUrl} />
            <main>{children}</main>
            <SiteFooter logoUrl={logoUrl} showDeveloperCredit={footer.showDeveloperCredit} />
            <AmbientEffects />
          </div>
          <Toaster position="top-center" richColors closeButton />
          </OperationFeedbackProvider>
          </LanguageProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
