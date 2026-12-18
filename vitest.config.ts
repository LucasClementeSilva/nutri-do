import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['src/**/*.test.ts', 'scripts/**/*.test.mjs'],
    environment: 'node',
    restoreMocks: true,
    // Fuso do Brasil nos testes, para pegar erros de data local × UTC também no CI (que roda em UTC).
    env: { TZ: 'America/Sao_Paulo' },
  },
});
