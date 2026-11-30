import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  // Rutas relativas: funciona en GitHub Pages (subcarpeta) y en cualquier alojamiento estático.
  base: './',
  plugins: [
    react(),
    VitePWA({
      registerType: 'prompt', // nunca recargar sin aviso
      injectRegister: null,
      includeAssets: ['favicon.svg'],
      manifest: {
        name: 'EVA Trigonometría aplicada',
        short_name: 'EVA Trigonometría',
        lang: 'es-CO',
        start_url: './',
        scope: './',
        display: 'standalone',
        background_color: '#f6f5f1',
        theme_color: '#1f4e79',
        icons: [{ src: 'favicon.svg', sizes: 'any', type: 'image/svg+xml' }],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,json}'],
        globIgnores: ['404.html'],
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.ts', 'src/**/*.test.tsx'],
    setupFiles: ['src/pruebas/configuracion.ts'],
  },
});
