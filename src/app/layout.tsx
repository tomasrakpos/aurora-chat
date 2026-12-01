import type { Metadata, Viewport } from 'next';
import { cookies } from 'next/headers';
import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import '@fontsource/inter/600.css';
import '@fontsource/inter/700.css';
import '@fontsource/vazirmatn/400.css';
import '@fontsource/vazirmatn/500.css';
import '@fontsource/vazirmatn/600.css';
import '@fontsource/vazirmatn/700.css';
import '@fontsource/fraunces/400.css';
import '@fontsource/fraunces/500.css';
import '@fontsource/fraunces/600.css';
import '@fontsource/fraunces/700.css';
import '@fontsource/fraunces/400-italic.css';
import './globals.css';
import { LocaleProvider } from '@/components/locale-provider';
import type { Locale } from '@/lib/i18n';
import { isRtl } from '@/lib/i18n';

export const metadata: Metadata = {
  title: 'Aurora Workspace — The enterprise AI agent workspace',
  description:
    'Connect your AI providers, build agents, stream conversations and execute real tasks from one secure, enterprise-grade workspace.',
  applicationName: 'Aurora Workspace'
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover'
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const cookieStore = await cookies();
  const locale = (cookieStore.get('locale')?.value === 'fa' ? 'fa' : 'en') as Locale;
  const theme = cookieStore.get('theme')?.value ?? 'dark';
  const dir = isRtl(locale) ? 'rtl' : 'ltr';

  return (
    <html lang={locale} dir={dir} className={theme === 'light' ? 'light' : ''} suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `try{var t=localStorage.getItem('theme');if(t==='light'){document.documentElement.classList.add('light')}else if(t==='dark'){document.documentElement.classList.remove('light')}}catch(e){}`
          }}
        />
      </head>
      <body className="font-sans antialiased min-h-screen bg-ink-bg text-ink-text">
        <LocaleProvider locale={locale}>{children}</LocaleProvider>
      </body>
    </html>
  );
}
