import type { Metadata, Viewport } from 'next';
import { Yantramanav, Aldrich } from 'next/font/google';
import StyledComponentsRegistry from '@/lib/registry';
import RegistroServiceWorker from '@/components/pwa/RegistroServiceWorker';
import { InstalacionPWAProvider } from '@/components/pwa/useInstalacionPWA';
import AppBackground from '@/components/AppBackground';
import ProveedoresUI from '@/components/ProveedoresUI';
import './globals.css';

const yantramanav = Yantramanav({
  subsets: ['latin'],
  weight: ['300', '400', '500', '700'],
  variable: '--font-yantramanav',
  display: 'swap',
});

// Aldrich sólo existe en peso 400 — es la fuente de los valores numéricos
// (km, ritmos, XP), nunca de párrafos largos.
const aldrich = Aldrich({
  subsets: ['latin'],
  weight: '400',
  variable: '--font-aldrich',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Platenzen — Estadísticas de running',
  description: 'Visualizá tus estadísticas de running',
  applicationName: 'Platenzen',
  // Base de las URLs absolutas de la imagen para compartir (`opengraph-image.jpg`).
  metadataBase: new URL('https://platenzen.com'),
  openGraph: {
    title: 'Platenzen — Estadísticas de running',
    description: 'Visualizá tus estadísticas de running',
    siteName: 'Platenzen',
    locale: 'es_AR',
    type: 'website',
  },
  twitter: { card: 'summary_large_image' },
  manifest: '/manifest.webmanifest',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'Platenzen',
  },
  // iOS ignora los `icons` del manifiesto. Sin esta línea cae a escalar el
  // favicon de 32px, que es de donde venía el ícono pixelado en la pantalla de
  // inicio de un iPhone.
  icons: {
    apple: [{ url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
  },
};

// `themeColor` no va en `metadata` en Next 16 (tira warning de deprecación):
// vive en el export `viewport`. `#0d0d0f` es `--bg-primary` de globals.css.
export const viewport: Viewport = {
  themeColor: '#0d0d0f',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es" className={`${yantramanav.variable} ${aldrich.variable}`}>
      <body>
        <StyledComponentsRegistry>
          <AppBackground />
          {/*
            El provider envuelve a `children` y al registro juntos: `beforeinstallprompt`
            llega una sola vez, y tanto las pantallas como el botón flotante tienen que
            leerlo del mismo lugar.
          */}
          <ProveedoresUI>
            <InstalacionPWAProvider>
              {children}
              <RegistroServiceWorker />
            </InstalacionPWAProvider>
          </ProveedoresUI>
        </StyledComponentsRegistry>
      </body>
    </html>
  );
}
