import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';
import { loadEnv } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig(({ mode, command }) => {
  if (mode !== 'test') {
    const env = loadEnv(mode, process.cwd(), 'VITE_');
    const publica = env.VITE_EVA_CLAVE_PUBLICA;
    const claveAPI = env.VITE_SUPABASE_PUBLISHABLE_KEY || env.VITE_SUPABASE_ANON_KEY;
    const url = env.VITE_SUPABASE_URL;
    if (url) {
      const endpoint = new URL(url);
      const esLocal = ['127.0.0.1', 'localhost', '[::1]'].includes(endpoint.hostname);
      if ((endpoint.protocol !== 'https:' && !(esLocal && endpoint.protocol === 'http:')) ||
          endpoint.username || endpoint.password || endpoint.search || endpoint.hash || endpoint.pathname !== '/') {
        throw new Error('VITE_SUPABASE_URL debe ser el origen HTTPS del proyecto, sin credenciales.');
      }
    }
    if (publica) {
      const jwk = JSON.parse(publica);
      if (jwk.kty !== 'RSA' || !jwk.n || !jwk.e || ['d', 'p', 'q', 'dp', 'dq', 'qi', 'oth'].some((campo) => campo in jwk)) {
        throw new Error('VITE_EVA_CLAVE_PUBLICA debe contener solo una clave pública RSA.');
      }
    }
    for (const valor of [env.VITE_SUPABASE_PUBLISHABLE_KEY, env.VITE_SUPABASE_ANON_KEY].filter(Boolean)) {
      let anon = false;
      try {
        anon = JSON.parse(Buffer.from(valor.split('.')[1], 'base64url').toString()).role === 'anon';
      } catch {
        // Las claves publicables nuevas no son JWT.
      }
      if (!/^sb_publishable_[A-Za-z0-9_-]+$/.test(valor) && !anon) {
        throw new Error('Utiliza una clave publicable de Supabase o una clave anon de compatibilidad.');
      }
    }
    if (env.VITE_EVA_MODO === 'real' && !(claveAPI && env.VITE_SUPABASE_URL && (publica || command === 'serve'))) {
      throw new Error('Completa las variables públicas de Supabase y la clave pública del investigador.');
    }
  }
  return {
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
  };
});
