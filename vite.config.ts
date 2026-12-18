import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

/** Cabeçalhos da regra "/*" de public/_headers: o preview local usa a mesma CSP da produção. */
function cabecalhosDeProducao(): Record<string, string> {
  const linhas = readFileSync(new URL('./public/_headers', import.meta.url), 'utf8').split('\n');
  const inicio = linhas.indexOf('/*');
  const cabecalhos: Record<string, string> = {};
  for (const linha of linhas.slice(inicio + 1)) {
    if (!/^\s+\S/.test(linha)) break;
    const i = linha.indexOf(':');
    cabecalhos[linha.slice(0, i).trim()] = linha.slice(i + 1).trim();
  }
  // Em http://localhost, upgrade-insecure-requests e HSTS não se aplicam.
  return cabecalhos;
}

const pacote = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string };

export default defineConfig({
  define: {
    __VERSAO_APP__: JSON.stringify(pacote.version),
  },
  preview: {
    headers: cabecalhosDeProducao(),
  },
  plugins: [
    react(),
    VitePWA({
      // Registro feito em src/pwa.ts (sem script inline, compatível com a CSP).
      injectRegister: false,
      registerType: 'prompt',
      includeAssets: ['favicon.svg', 'icons/apple-touch-icon.png'],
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
        // Gerados por scripts/gerar-icones.mjs a partir de um único desenho.
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          { src: 'favicon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
        ],
      },
      workbox: {
        // Apenas precache de arquivos do próprio app (mesma origem). Sem runtime caching.
        globPatterns: ['**/*.{js,css,html,svg,png,webmanifest,json}'],
        // Arquivo de configuração que ferramentas de deploy podem gerar no dist/: não é do app.
        globIgnores: ['**/wrangler.json'],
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
