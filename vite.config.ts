import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

// GitHub Pages project site lives at https://<user>.github.io/calorie-tracker/
const base = '/calorie-tracker/'

export default defineConfig({
  base,
  define: {
    __APP_VERSION__: JSON.stringify(process.env.npm_package_version ?? '0.0.0'),
  },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: 'auto',
      pwaAssets: { config: true, overrideManifestIcons: true },
      manifest: {
        id: base,
        name: 'Calorie Tracker',
        short_name: 'Calories',
        description: 'Personal food, exercise and weight log. Works offline; data stays on this device.',
        lang: 'en-AU',
        start_url: base,
        scope: base,
        display: 'standalone',
        orientation: 'portrait',
        theme_color: '#F2F3ED',
        background_color: '#F2F3ED',
      },
      workbox: {
        // Precache the whole app (fonts and bundled JSON included) so it runs fully offline.
        // No .webmanifest here: the plugin adds it itself, and a second entry with a different
        // revision makes Workbox throw before it registers its install handler (nothing gets cached).
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2,json}'],
        navigateFallback: `${base}index.html`,
        cleanupOutdatedCaches: true,
      },
      devOptions: { enabled: false },
    }),
  ],
})
