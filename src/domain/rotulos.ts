import type { ChaveNutriente } from './tipos';

export interface InfoNutriente {
  nome: string;
  unidade: 'kcal' | 'g' | 'mg' | 'µg';
}

/** Nome e unidade de cada nutriente (valores por 100 g na TACO). */
export const INFO_NUTRIENTES: Record<ChaveNutriente, InfoNutriente> = {
  kcal: { nome: 'Energia', unidade: 'kcal' },
  p: { nome: 'Proteína', unidade: 'g' },
  c: { nome: 'Carboidratos', unidade: 'g' },
  f: { nome: 'Gorduras', unidade: 'g' },
  fib: { nome: 'Fibras', unidade: 'g' },
  col: { nome: 'Colesterol', unidade: 'mg' },
  na: { nome: 'Sódio', unidade: 'mg' },
  k: { nome: 'Potássio', unidade: 'mg' },
  ca: { nome: 'Cálcio', unidade: 'mg' },
  mg: { nome: 'Magnésio', unidade: 'mg' },
  pho: { nome: 'Fósforo', unidade: 'mg' },
  fe: { nome: 'Ferro', unidade: 'mg' },
  zn: { nome: 'Zinco', unidade: 'mg' },
  cu: { nome: 'Cobre', unidade: 'mg' },
  mn: { nome: 'Manganês', unidade: 'mg' },
  vitA: { nome: 'Vitamina A (RAE)', unidade: 'µg' },
  b1: { nome: 'Vitamina B1 (tiamina)', unidade: 'mg' },
  b2: { nome: 'Vitamina B2 (riboflavina)', unidade: 'mg' },
  b3: { nome: 'Vitamina B3 (niacina)', unidade: 'mg' },
  b6: { nome: 'Vitamina B6 (piridoxina)', unidade: 'mg' },
  vc: { nome: 'Vitamina C', unidade: 'mg' },
};
