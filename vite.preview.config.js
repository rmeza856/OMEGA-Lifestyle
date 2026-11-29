import { defineConfig } from 'vite';
// Demo build for previewing without hosting (the claude.ai demo): no service worker, relative paths.
// main.js asks for vite-plugin-pwa's update checker; here it gets a stand-in that does nothing.
const noServiceWorker = {
  name: 'no-service-worker',
  resolveId: id => (id === 'virtual:pwa-register' ? '\0pwa-register-stub' : null),
  load: id => (id === '\0pwa-register-stub' ? 'export function registerSW() { return () => {}; }' : null)
};
export default defineConfig({ base: './', plugins: [noServiceWorker], build: { target: 'es2020', outDir: 'dist-preview', emptyOutDir: true } });
