/**
 * Ingestão diária de referência (DRI) para adultos, por sexo e faixa etária.
 * Fonte: National Academies of Sciences, Engineering, and Medicine (Institute of Medicine),
 * Dietary Reference Intakes: RDA quando existe, senão AI. Sódio e potássio: revisão de 2019
 * (sódio como limite máximo, CDRR 2.300 mg). Gestação e lactação fora do escopo.
 *
 * Observação: a TACO informa niacina pré-formada (mg); a DRI é em equivalentes de niacina
 * (mg NE, que incluem o triptofano). O percentual de B3 tende a ficar subestimado.
 */
import type { ChaveNutriente, Perfil } from './tipos';

export type FaixaEtaria = '19-30' | '31-50' | '51-70' | '71+';

export const CHAVES_MICROS = [
  'na', 'k', 'ca', 'mg', 'pho', 'fe', 'zn', 'cu', 'mn', 'vitA', 'b1', 'b2', 'b3', 'b6', 'vc', 'col',
] as const satisfies readonly ChaveNutriente[];
export type ChaveMicro = (typeof CHAVES_MICROS)[number];

export type Referencia =
  | { tipo: 'minimo'; valor: number; base: 'RDA' | 'AI' }
  | { tipo: 'maximo'; valor: number; base: 'CDRR' }
  | { tipo: 'sem-referencia' };

export const IDADE_MINIMA = 19;

export function faixaEtaria(idade: number): FaixaEtaria {
  if (!Number.isFinite(idade) || idade < IDADE_MINIMA) throw new RangeError('DRI de adultos: idade mínima de 19 anos.');
  if (idade <= 30) return '19-30';
  if (idade <= 50) return '31-50';
  if (idade <= 70) return '51-70';
  return '71+';
}

/** Valores por faixa: [19-30, 31-50, 51-70, 71+]. */
type PorFaixa = readonly [number, number, number, number];
const todas = (v: number): PorFaixa => [v, v, v, v];
const ORDEM: readonly FaixaEtaria[] = ['19-30', '31-50', '51-70', '71+'];

interface Linha {
  base: 'RDA' | 'AI';
  masculino: PorFaixa;
  feminino: PorFaixa;
}

const TABELA: Record<Exclude<ChaveMicro, 'na' | 'col'>, Linha> = {
  k: { base: 'AI', masculino: todas(3400), feminino: todas(2600) },
  ca: { base: 'RDA', masculino: [1000, 1000, 1000, 1200], feminino: [1000, 1000, 1200, 1200] },
  mg: { base: 'RDA', masculino: [400, 420, 420, 420], feminino: [310, 320, 320, 320] },
  pho: { base: 'RDA', masculino: todas(700), feminino: todas(700) },
  fe: { base: 'RDA', masculino: todas(8), feminino: [18, 18, 8, 8] },
  zn: { base: 'RDA', masculino: todas(11), feminino: todas(8) },
  cu: { base: 'RDA', masculino: todas(0.9), feminino: todas(0.9) },
  mn: { base: 'AI', masculino: todas(2.3), feminino: todas(1.8) },
  vitA: { base: 'RDA', masculino: todas(900), feminino: todas(700) },
  b1: { base: 'RDA', masculino: todas(1.2), feminino: todas(1.1) },
  b2: { base: 'RDA', masculino: todas(1.3), feminino: todas(1.1) },
  b3: { base: 'RDA', masculino: todas(16), feminino: todas(14) },
  b6: { base: 'RDA', masculino: [1.3, 1.3, 1.7, 1.7], feminino: [1.3, 1.3, 1.5, 1.5] },
  vc: { base: 'RDA', masculino: todas(90), feminino: todas(75) },
};

export const SODIO_CDRR_MG = 2300;

/** Referências de todos os micronutrientes para o perfil. */
export function referenciasDRI(perfil: Pick<Perfil, 'sexo' | 'idade'>): Record<ChaveMicro, Referencia> {
  const i = ORDEM.indexOf(faixaEtaria(perfil.idade));
  const refs = {
    na: { tipo: 'maximo', valor: SODIO_CDRR_MG, base: 'CDRR' },
    col: { tipo: 'sem-referencia' },
  } as Record<ChaveMicro, Referencia>;
  for (const [chave, linha] of Object.entries(TABELA) as [keyof typeof TABELA, Linha][]) {
    const valor = linha[perfil.sexo][i];
    if (valor === undefined) throw new Error('Tabela DRI incompleta.');
    refs[chave] = { tipo: 'minimo', valor, base: linha.base };
  }
  return refs;
}

/** Percentual da referência (100 = atingiu a recomendação ou o limite). null sem referência. */
export function percentualDRI(valor: number, ref: Referencia): number | null {
  if (ref.tipo === 'sem-referencia') return null;
  return (valor / ref.valor) * 100;
}

export type StatusDRI = 'atingido' | 'abaixo' | 'dentro-do-limite' | 'acima-do-limite' | 'sem-referencia';

export function statusDRI(valor: number, ref: Referencia): StatusDRI {
  switch (ref.tipo) {
    case 'sem-referencia':
      return 'sem-referencia';
    case 'maximo':
      return valor > ref.valor ? 'acima-do-limite' : 'dentro-do-limite';
    case 'minimo':
      return valor >= ref.valor ? 'atingido' : 'abaixo';
  }
}
