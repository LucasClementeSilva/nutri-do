/**
 * Cálculo de nutrientes. null = não analisado na fonte: nunca é tratado como zero
 * sem sinalizar. Nada é arredondado aqui; arredonde só na exibição.
 */
import { CHAVES_NUTRIENTES, type ChaveNutriente, type Nutrientes, type Registro } from './tipos';

/** Soma de nutrientes com a marcação de quais totais estão subestimados. */
export interface Totais {
  valores: Record<ChaveNutriente, number>;
  /** true quando ao menos um item somado não tinha o nutriente (null): o total está subestimado. */
  incompletos: Record<ChaveNutriente, boolean>;
}

function registroDe<T>(f: (chave: ChaveNutriente) => T): Record<ChaveNutriente, T> {
  return Object.fromEntries(CHAVES_NUTRIENTES.map((k) => [k, f(k)])) as Record<ChaveNutriente, T>;
}

export function nutrientesVazios(): Nutrientes {
  return registroDe(() => null);
}

/** Valores por 100 (g ou ml) → valores para a quantidade informada. */
export function escalar(por100: Nutrientes, quantidade: number): Nutrientes {
  const fator = quantidade / 100;
  return registroDe((k) => {
    const v = por100[k];
    return v === null ? null : v * fator;
  });
}

/** Soma uma lista de nutrientes. Lista vazia: tudo zero e nada incompleto. */
export function somar(itens: readonly Nutrientes[]): Totais {
  const valores = registroDe(() => 0);
  const incompletos = registroDe(() => false);
  for (const item of itens) {
    for (const k of CHAVES_NUTRIENTES) {
      const v = item[k];
      if (v === null) incompletos[k] = true;
      else valores[k] += v;
    }
  }
  return { valores, incompletos };
}

/** Registro ativo = não excluído logicamente. */
export const ativo = <T extends { excluidoEm?: number | null }>(item: T): boolean => !item.excluidoEm;

/** Nutrientes de um registro (por100 × quantidade). */
export const nutrientesDoRegistro = (r: Pick<Registro, 'por100' | 'quantidade'>): Nutrientes =>
  escalar(r.por100, r.quantidade);

/** Totais de uma lista de registros, ignorando os excluídos. */
export function totaisDe(registros: readonly Registro[]): Totais {
  return somar(registros.filter(ativo).map(nutrientesDoRegistro));
}

/** Energia dos macros (Atwater: 4 kcal/g proteína e carboidrato, 9 kcal/g gordura). */
export function kcalDosMacros(proteinaG: number, carboG: number, gorduraG: number): number {
  return proteinaG * 4 + carboG * 4 + gorduraG * 9;
}
