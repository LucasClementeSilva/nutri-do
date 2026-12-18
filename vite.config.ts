import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      // Registro feito em src/pwa.ts (sem script inline, compatível com a CSP).
      injectRegister: false,
      registerType: 'prompt',
      includeAssets: ['favicon.svg'],
      manifest: {
        id: '/',
        name: 'Nutri.do',
        short_name: 'Nutri.do',
        description: 'Diário de calorias, macros e micronutrientes com a Tabela TACO.',
        lang: 'pt-BR',
        dir: 'ltr',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#faf7f6',
        theme_color: '#870a28',
        categories: ['health', 'food', 'lifestyle'],
        // Ícones provisórios; os PNG definitivos (incluindo maskable) chegam na etapa 7.
        icons: [{ src: 'favicon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' }],
      },
      workbox: {
        // Apenas precache de arquivos do próprio app (mesma origem). Sem runtime caching.
        globPatterns: ['**/*.{js,css,html,svg,png,webmanifest,json}'],
        navigateFallback: 'index.html',
        cleanupOutdatedCaches: true,
        sourcemap: false,
      },
      devOptions: { enabled: false },
    }),
  ],
  build: {
    target: 'es2022',
    sourcemap: false,
  },
});
