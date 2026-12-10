import * as React from 'react';
import ThemeRegistry from '@/theme';
import { Providers } from '@/lib/providers';
import { GoogleTagManager, GoogleAnalytics } from '@next/third-parties/google';
import ProgressProvider from '@/providers/progress';
import 'slick-carousel/slick/slick.css';
import 'slick-carousel/slick/slick-theme.css';
import staticData from 'src/static/data.json';
// SEO metadata
export async function generateMetadata() {
  return {
    title: 'FlySmart | Pesquise e compare voos',
    description: 'Pesquise, compare e seleccione voos para a sua próxima viagem com a FlySmart.',
    keywords: ['FlySmart', 'voos', 'viagens', 'reservas', 'Angola'],
    icons: { icon: '/favicon.ico' },
    themeColor: '#1A69BC',
  };
}

export default function RootLayout({ children }) {
  return (
    <html lang="pt-AO">
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
      </head>

      <body>
        <GoogleTagManager gtmId={staticData.systemSettings.gtmId} />
        <GoogleAnalytics gaId={staticData.systemSettings.gaId} />
        <Providers>
          <ThemeRegistry lang="pt" fontFamily="Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif">
            <ProgressProvider>
              {/* client-side layout handler */}
              {/* <LayoutClient> */}
              {children}
              {/* </LayoutClient> */}
            </ProgressProvider>
          </ThemeRegistry>
        </Providers>
      </body>
    </html>
  );
}
