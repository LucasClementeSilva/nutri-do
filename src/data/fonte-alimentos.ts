import type { Nutrientes, OrigemAlimento, Unidade } from '../domain/tipos';

/** Alimento como uma fonte o entrega para busca e registro. Valores por 100 g ou 100 ml. */
export interface AlimentoFonte {
  /** Id dentro da origem (número da TACO como texto, ou UUID do alimento próprio). */
  id: string;
  origem: OrigemAlimento;
  nome: string;
  categoria: string;
  unidade: Unidade;
  por100: Nutrientes;
}

/**
 * Porta para fontes de alimentos. Hoje: TACO embarcada (TacoLocalFonte).
 * Uma API externa poderia ser plugada no futuro implementando esta interface.
 */
export interface FonteAlimentos {
  buscar(termo: string): Promise<AlimentoFonte[]>;
  obter(id: string): Promise<AlimentoFonte | undefined>;
}
