import type { MetadataRoute } from 'next';

/**
 * Lets Encounter be added to a phone's home screen and open like an app. There is no service
 * worker: nothing, and above all no signed-in page, is cached on the device by us.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Encounter',
    short_name: 'Encounter',
    description: 'An honest, research-grounded path to meeting Jesus and reading the Bible well.',
    id: '/',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#f3ebe1',
    theme_color: '#f3ebe1',
    categories: ['education', 'books'],
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
