import { defineConfig } from 'vite';
// Demo build for previewing without hosting: no service worker, relative paths.
export default defineConfig({ base: './', build: { target: 'es2020', outDir: 'dist-preview', emptyOutDir: true } });
