/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

// Base path. The site is served from the root of a custom domain
// (pricechecker.frederikbosman.co.za), so the default is '/'.
// For https://<user>.github.io/<repo>/ build with VITE_BASE=/<repo>/.
const base = process.env.VITE_BASE ?? '/';

const THEME_COLOR = '#111111';
const BACKGROUND_COLOR = '#111111';

// Keep in sync with RATE_API_HOSTS in src/lib/rates.ts.
const RATE_API_PATTERN =
  /^https:\/\/(api\.frankfurter\.dev|open\.er-api\.com|cdn\.jsdelivr\.net)\//;

// https://vite.dev/config/
export default defineConfig({
  base,
  plugins: [
    react(),
    VitePWA({
      registerType: 'prompt',
      injectRegister: false, // registered from React via useRegisterSW
      includeAssets: ['favicon.svg', 'icons/apple-touch-icon.png'],
      manifest: {
        name: 'Rand Price Checker',
        short_name: 'Rand',
        description: 'Convert US store prices to South African rand with a live exchange rate.',
        lang: 'en-ZA',
        display: 'standalone',
        orientation: 'portrait',
        theme_color: THEME_COLOR,
        background_color: BACKGROUND_COLOR,
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          {
            src: 'icons/icon-maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,ico,webmanifest}'],
        cleanupOutdatedCaches: true,
        runtimeCaching: [
          {
            urlPattern: RATE_API_PATTERN,
            handler: 'NetworkFirst',
            options: {
              cacheName: 'rate-api',
              networkTimeoutSeconds: 5,
              expiration: { maxEntries: 10, maxAgeSeconds: 7 * 24 * 60 * 60 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
        ],
      },
    }),
  ],
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    css: false,
    restoreMocks: true,
  },
});
