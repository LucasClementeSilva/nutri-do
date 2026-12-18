/** Dados de exemplo para testes (fictícios). */
import { nutrientesVazios } from '../nutrientes';
import type { AlimentoProprio, Meta, Nutrientes, Perfil, Registro } from '../tipos';

export const ARROZ_POR100: Nutrientes = {
  ...nutrientesVazios(),
  kcal: 128, p: 2.5, c: 28.1, f: 0.2, fib: 1.6, na: 1, k: 15, ca: 4, mg: 2, pho: 18, fe: 0.1, zn: 0.5,
  cu: 0.02, mn: 0.3, b1: 0, b2: 0, b3: 0, b6: 0,
};

export const UUID_A = '0b9a3c1e-5d2f-4a8b-9c7d-1e2f3a4b5c6d';
export const UUID_B = '7f6e5d4c-3b2a-4190-8f7e-6d5c4b3a2918';
export const UUID_C = '11111111-2222-4333-8444-555555555555';

export const novoRegistroValido = () => ({
  data: '2026-12-14', refeicao: 'Almoço', alimentoId: '3', origem: 'taco', nome: 'Arroz, tipo 1, cozido',
  unidade: 'g', quantidade: 150, por100: { ...ARROZ_POR100 },
});

export const registroValido = (extra: Partial<Registro> = {}): Registro => ({
  ...(novoRegistroValido() as Omit<Registro, 'id' | 'criadoEm' | 'atualizadoEm'>),
  id: UUID_A, criadoEm: 1_765_000_000_000, atualizadoEm: 1_765_000_000_000, ...extra,
});

export const alimentoValido = (extra: Partial<AlimentoProprio> = {}): AlimentoProprio => ({
  id: UUID_B, nome: 'Iogurte natural (rótulo)', unidade: 'g', porcaoPadrao: 170,
  por100: { ...nutrientesVazios(), kcal: 61, p: 4.1, c: 4.7, f: 3 },
  criadoEm: 1_765_000_000_000, atualizadoEm: 1_765_000_000_000, ...extra,
});

export const metaValida = (extra: Partial<Meta> = {}): Meta => ({
  id: UUID_C, inicio: '2026-12-01', kcal: 2000, proteinaG: 140, toleranciaPct: 5,
  criadoEm: 1_765_000_000_000, atualizadoEm: 1_765_000_000_000, ...extra,
});

export const perfilValido = (extra: Partial<Perfil> = {}): Perfil => ({
  sexo: 'masculino', idade: 30, pesoKg: 80, alturaCm: 180, nivelAtividade: 'moderado', objetivo: 'manter', proteinaGPorKg: 1.8, ...extra,
});
