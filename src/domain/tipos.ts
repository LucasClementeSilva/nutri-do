/**
 * Tipos do domínio. Puros: sem React e sem IndexedDB.
 * Datas de dia são sempre 'AAAA-MM-DD' no fuso local; carimbos de tempo são
 * milissegundos desde a época (Date.now()).
 */

export const CHAVES_NUTRIENTES = [
  'kcal', 'p', 'c', 'f', 'fib', 'col',
  'na', 'k', 'ca', 'mg', 'pho', 'fe', 'zn', 'cu', 'mn',
  'vitA', 'b1', 'b2', 'b3', 'b6', 'vc',
] as const;

export type ChaveNutriente = (typeof CHAVES_NUTRIENTES)[number];

/** Valores por 100 g (ou 100 ml). null = não analisado na fonte; nunca é zero. */
export type Nutrientes = Record<ChaveNutriente, number | null>;

/** 'AAAA-MM-DD' no fuso local. */
export type DataDia = string;

export const REFEICOES = ['Café da manhã', 'Almoço', 'Lanche', 'Jantar', 'Ceia'] as const;
export type Refeicao = (typeof REFEICOES)[number];

export type Unidade = 'g' | 'ml';
export type OrigemAlimento = 'taco' | 'proprio';

/** Campos comuns que preparam o modelo para sincronização futura (last-write-wins). */
export interface Sincronizavel {
  id: string;
  criadoEm: number;
  atualizadoEm: number;
  /** Exclusão lógica (tombstone). Ausente ou null = ativo. */
  excluidoEm?: number | null;
}

export interface Registro extends Sincronizavel {
  data: DataDia;
  refeicao: Refeicao;
  alimentoId: string;
  origem: OrigemAlimento;
  nome: string;
  unidade: Unidade;
  quantidade: number;
  /** Cópia dos nutrientes no momento do registro: o histórico não muda se a base mudar. */
  por100: Nutrientes;
}

export interface AlimentoProprio extends Sincronizavel {
  nome: string;
  unidade: Unidade;
  porcaoPadrao: number | null;
  por100: Nutrientes;
}

export interface Meta {
  id: string;
  /** Início da vigência. Vale até o início da próxima meta. Único: uma nova meta com o mesmo início substitui a anterior. */
  inicio: DataDia;
  kcal: number;
  proteinaG?: number;
  carboG?: number;
  gorduraG?: number;
  fibraMinG?: number;
  sodioMaxMg?: number;
  /** Padrão 5. */
  toleranciaPct: number;
  criadoEm: number;
  atualizadoEm: number;
}

export type Sexo = 'feminino' | 'masculino';
export type NivelAtividade = 'sedentario' | 'leve' | 'moderado' | 'intenso' | 'muito-intenso';
export type Objetivo = 'perder' | 'manter' | 'ganhar';

export interface Perfil {
  /** Sexo biológico, usado só para os cálculos (Mifflin-St Jeor e DRI). */
  sexo: Sexo;
  idade: number;
  pesoKg: number;
  alturaCm: number;
  nivelAtividade: NivelAtividade;
  objetivo: Objetivo;
  proteinaGPorKg: number;
}
