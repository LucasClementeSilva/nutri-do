import { CHAVES_NUTRIENTES, type ChaveNutriente, type Nutrientes } from './tipos';

/**
 * Converte valores do rótulo (informados para uma porção de `base` g ou ml) para 100.
 * Campos não informados ficam null (não conhecidos), nunca zero.
 */
export function rotuloParaPor100(valores: Partial<Record<ChaveNutriente, number | null>>, base: number): Nutrientes {
  if (!Number.isFinite(base) || base <= 0) throw new RangeError('Porção de referência inválida.');
  const fator = 100 / base;
  return Object.fromEntries(
    CHAVES_NUTRIENTES.map((k) => {
      const v = valores[k];
      return [k, v === null || v === undefined ? null : v * fator];
    }),
  ) as Nutrientes;
}
