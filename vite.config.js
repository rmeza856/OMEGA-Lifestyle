import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

// Relative base so the same build works on GitHub Pages (/OMEGA-Lifestyle/) or any other host.
export default defineConfig({
  base: './',
  build: {
    target: 'es2020', sourcemap: false,
    // The barcode reader and the PDF maker load only when first used, as their own files.
    rollupOptions: { output: { manualChunks: id => (id.includes('@zxing') ? 'barcode-reader' : undefined) } }
  },
  plugins: [
    VitePWA({
      // New versions: src/main.js checks whenever the app is opened and reloads into the update at a safe moment.
      registerType: 'prompt',
      injectRegister: false,
      includeAssets: ['icons/apple-touch-icon.png', 'icons/favicon.svg', 'config.js'],
      manifest: {
        name: 'OMEGA Lifestyle',
        short_name: 'OMEGA Lifestyle',
        description: 'Food, lifting, running, swimming and biking, with one calendar that shows whether you are on track.',
        start_url: './',
        scope: './',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#0B0D11',
        theme_color: '#0B0D11',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
        ]
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,png,svg,woff2}'],
        // Not downloaded up front: jsPDF's unused helpers, and the barcode reader and PDF maker, which load the first
        // time someone scans a barcode or makes a report (both need a connection then anyway).
        globIgnores: ['**/html2canvas*', '**/purify*', '**/index.es-*', '**/barcode-reader*', '**/jspdf*'],
        navigateFallback: null,
        runtimeCaching: [
          { urlPattern: /\/config\.js$/, handler: 'NetworkFirst', options: { cacheName: 'omega-config' } },
          { urlPattern: /^https:\/\/fonts\.googleapis\.com\//, handler: 'StaleWhileRevalidate', options: { cacheName: 'google-fonts-css' } },
          { urlPattern: /^https:\/\/fonts\.gstatic\.com\//, handler: 'CacheFirst', options: { cacheName: 'google-fonts', expiration: { maxEntries: 30, maxAgeSeconds: 31536000 }, cacheableResponse: { statuses: [0, 200] } } }
        ]
      }
    })
  ]
});
