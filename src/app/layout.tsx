import type { Metadata, Viewport } from 'next';
import Script from 'next/script';
import './globals.css';
import AuthSessionProvider from '@/providers/session-provider';
import { ServiceWorkerRegistration } from '@/components/ServiceWorkerRegistration';
import { CreditProvider } from '@/components/providers/CreditProvider';

export const metadata: Metadata = {
  title: 'Doux - Personal Task Manager',
  description: 'A conversational task manager powered by Claude AI',
  manifest: '/manifest.json',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'Doux',
    startupImage: ['/icon-192x192.svg'],
  },
  formatDetection: {
    telephone: false,
  },
  openGraph: {
    type: 'website',
    siteName: 'Doux',
    title: 'Doux - Smart Task Manager',
    description: 'Task management that speaks your language',
  },
  icons: {
    shortcut: '/favicon.svg',
    apple: [{ url: '/apple-touch-icon.svg', sizes: '180x180', type: 'image/svg+xml' }],
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#2563eb' },
    { media: '(prefers-color-scheme: dark)', color: '#1d4ed8' },
  ],
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: 'cover',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        {/* Google Tag Manager */}
        <Script
          src="https://www.googletagmanager.com/gtag/js?id=G-RXJ2G9MEKM"
          strategy="afterInteractive"
        />
        <Script id="google-analytics" strategy="afterInteractive">
          {`
            window.dataLayer = window.dataLayer || [];
            function gtag(){dataLayer.push(arguments);}
            gtag('js', new Date());
            gtag('config', 'G-RXJ2G9MEKM');
          `}
        </Script>

        <ServiceWorkerRegistration />
        <AuthSessionProvider>
          <CreditProvider>{children}</CreditProvider>
        </AuthSessionProvider>
      </body>
    </html>
  );
}
