import type { MetadataRoute } from 'next';

/**
 * Manifiesto de la PWA (frente D). Next lo sirve en `/manifest.webmanifest`
 * desde esta ruta de metadata — no hay archivo en `public/`. Forma tomada de
 * `valle-verde/app/manifest.ts`.
 *
 * `scope: '/'` acá y no `/admin` como en Valle Verde: allá la PWA era sólo el
 * panel interno de un sitio que también tiene parte pública, acá la app ES el
 * sitio entero.
 *
 * `background_color`/`theme_color` en `#0d0d0f` (`--bg-primary` de
 * `globals.css`): Platenzen es una app oscura, un splash blanco produciría un
 * fogonazo en cada arranque. Deliberadamente NO se usa `--accent` (`#fc4c02`):
 * ese es el naranja de Strava, y esta app está dejando de ser sólo de Strava
 * (ver Frente C, soporte Garmin).
 *
 * **Íconos.** Hasta acá el manifiesto declaraba un único `platenzen_logo.png`
 * de 412×411 con fondo transparente, y eso producía tres defectos a la vez:
 *
 * 1. Con un solo tamaño no estándar, el navegador estira esa imagen para
 *    cualquier ranura que necesite — en un Android de densidad 3x el ícono del
 *    launcher se pide a ~576px. De ahí el pixelado.
 * 2. Sin variante `maskable`, Android recorta el rombo dentro de su máscara
 *    circular y se come las cuatro puntas.
 * 3. Sin `apple-touch-icon`, iOS cae a escalar el favicon de 32px, que es la
 *    peor versión de todas.
 *
 * La fuente es vectorial: `public/assets/platenzen_logo.svg` (también en
 * `src/app/icon.svg`). Es un cuadrado redondeado naranja (`#FD6B08`, el de la
 * marca, no el de Strava) con un yin yang blanco y negro en el centro, la curva
 * y los dos puntos en naranja, y las cuatro diagonales de La Plata saliendo de
 * las esquinas hacia la plaza sin cruzarla. Como trae su propio fondo naranja,
 * contrasta con cualquier fondo. La variante `maskable` y el
 * `apple-touch-icon` van a sangre sobre el mismo naranja, así la máscara de
 * Android y las esquinas de iOS no dejan bordes. Todos los PNG y el
 * `favicon.ico` se rasterizan desde ese SVG, sin reescalar un bitmap.
 */
export const dynamic = 'force-static';

export default function manifest(): MetadataRoute.Manifest {
  return {
    // Fija la identidad de la app: sin `id`, el navegador la deriva de
    // `start_url` y cambiar esa ruta mañana instalaría una app distinta.
    id: '/',
    name: 'Platenzen — Estadísticas de running',
    short_name: 'Platenzen',
    description:
      'Dashboard personal de estadísticas de Strava: nivel y XP, logros, predicciones, récords proyectados y mapa de actividad anual.',
    lang: 'es',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#0d0d0f',
    theme_color: '#0d0d0f',
    icons: [
      {
        src: '/icon-192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icon-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icon-maskable-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
  };
}
