/**
 * Metas diárias: vigência, avaliação do dia, sequência e sugestão a partir do perfil.
 * Regras decididas (CLAUDE.md):
 * - cada meta vale do seu início até o início da próxima;
 * - a tolerância vale para kcal e para cada macro com meta;
 * - dia "na meta" = kcal e todos os macros definidos dentro da tolerância;
 * - fibra e sódio são indicadores à parte; micronutrientes não entram na meta;
 * - dia sem registro = "sem dados" e quebra a sequência; hoje só conta quando já está na meta.
 */
import { diferencaDias, somarDias } from './datas';
import { arredondar } from './numeros';
import type { DataDia, Meta, NivelAtividade, Objetivo, Perfil } from './tipos';
import type { Totais } from './nutrientes';

export const TOLERANCIA_PADRAO = 5;

/** Meta vigente numa data: a de maior início que seja ≤ data. Não depende da ordem da lista. */
export function metaVigente<M extends Pick<Meta, 'inicio'>>(metas: readonly M[], data: DataDia): M | undefined {
  let vigente: M | undefined;
  for (const m of metas) {
    if (m.inicio <= data && (!vigente || m.inicio > vigente.inicio)) vigente = m;
  }
  return vigente;
}

/** Metas da mais recente para a mais antiga (histórico). */
export function ordenarHistorico<M extends Pick<Meta, 'inicio'>>(metas: readonly M[]): M[] {
  return [...metas].sort((a, b) => (a.inicio < b.inicio ? 1 : a.inicio > b.inicio ? -1 : 0));
}

export type Faixa = 'abaixo' | 'na-meta' | 'acima';

/** Compara um consumo com o alvo ± tolerância. Os limites contam como "na meta". */
export function faixa(consumido: number, alvo: number, toleranciaPct: number): Faixa {
  const margem = alvo * (toleranciaPct / 100);
  if (consumido < alvo - margem) return 'abaixo';
  if (consumido > alvo + margem) return 'acima';
  return 'na-meta';
}

export type SituacaoKcal = Faixa | 'sem-dados' | 'sem-meta';
export type Macro = 'proteina' | 'carbo' | 'gordura';

export interface AvaliacaoDia {
  /** Situação da energia (usada no gráfico: abaixo / na meta / acima). */
  kcal: SituacaoKcal;
  /** Faixa de cada macro que tem meta. */
  macros: Partial<Record<Macro, Faixa>>;
  /** true se kcal e todos os macros definidos estão na meta. */
  naMeta: boolean;
  /** Indicadores à parte (não entram em naMeta). */
  fibraAtingida?: boolean;
  sodioDentro?: boolean;
}

/** Quanto falta (positivo) ou passou (negativo) do alvo. */
export const restante = (alvo: number, consumido: number): number => alvo - consumido;

/**
 * Avalia um dia. `temRegistros` distingue "não comi nada registrado" (sem dados)
 * de um dia com registros que somam pouco.
 */
export function avaliarDia(totais: Totais, meta: Meta | undefined, temRegistros: boolean): AvaliacaoDia {
  if (!temRegistros) return { kcal: 'sem-dados', macros: {}, naMeta: false };
  if (!meta) return { kcal: 'sem-meta', macros: {}, naMeta: false };

  const v = totais.valores;
  const tol = meta.toleranciaPct;
  const kcal = faixa(v.kcal, meta.kcal, tol);

  const macros: Partial<Record<Macro, Faixa>> = {};
  if (meta.proteinaG !== undefined) macros.proteina = faixa(v.p, meta.proteinaG, tol);
  if (meta.carboG !== undefined) macros.carbo = faixa(v.c, meta.carboG, tol);
  if (meta.gorduraG !== undefined) macros.gordura = faixa(v.f, meta.gorduraG, tol);

  const avaliacao: AvaliacaoDia = {
    kcal,
    macros,
    naMeta: kcal === 'na-meta' && Object.values(macros).every((f) => f === 'na-meta'),
  };
  if (meta.fibraMinG !== undefined) avaliacao.fibraAtingida = v.fib >= meta.fibraMinG;
  if (meta.sodioMaxMg !== undefined) avaliacao.sodioDentro = v.na <= meta.sodioMaxMg;
  return avaliacao;
}

/**
 * Sequência atual de dias na meta, contando para trás a partir de ontem.
 * Hoje soma 1 se já estiver na meta; se ainda não estiver, não quebra a sequência.
 * Um dia ausente do mapa é "sem dados" e quebra a sequência.
 */
export function sequenciaAtual(avaliacoes: ReadonlyMap<DataDia, Pick<AvaliacaoDia, 'naMeta'>>, hoje: DataDia): number {
  let total = avaliacoes.get(hoje)?.naMeta ? 1 : 0;
  let dia = somarDias(hoje, -1);
  while (avaliacoes.get(dia)?.naMeta) {
    total++;
    dia = somarDias(dia, -1);
  }
  return total;
}

export interface DiaPeriodo {
  data: DataDia;
  kcal: number;
  avaliacao: AvaliacaoDia;
}

export interface ResumoPeriodo {
  /** Média de kcal só entre os dias com registro; null se nenhum. */
  mediaKcal: number | null;
  diasComDados: number;
  diasNaMeta: number;
  totalDias: number;
}

export function resumirPeriodo(dias: readonly DiaPeriodo[]): ResumoPeriodo {
  const comDados = dias.filter((d) => d.avaliacao.kcal !== 'sem-dados');
  return {
    mediaKcal: comDados.length ? comDados.reduce((s, d) => s + d.kcal, 0) / comDados.length : null,
    diasComDados: comDados.length,
    diasNaMeta: dias.filter((d) => d.avaliacao.naMeta).length,
    totalDias: dias.length,
  };
}

// ---------------------------------------------------------------------------
// Sugestão de meta a partir do perfil
// ---------------------------------------------------------------------------

export const FATORES_ATIVIDADE: Record<NivelAtividade, number> = {
  sedentario: 1.2,
  leve: 1.375,
  moderado: 1.55,
  intenso: 1.725,
  'muito-intenso': 1.9,
};

export const AJUSTE_OBJETIVO: Record<Objetivo, number> = {
  perder: 0.8,
  manter: 1,
  ganhar: 1.1,
};

export const GORDURA_G_POR_KG = 0.8;
/** Fibra: 14 g por 1.000 kcal (DRI, Ingestão Adequada). */
export const FIBRA_G_POR_1000_KCAL = 14;
/** Sódio: limite de 2.300 mg/dia para adultos (DRI 2019, CDRR). */
export const SODIO_MAX_MG = 2300;

/** Taxa metabólica basal (Mifflin-St Jeor, 1990), em kcal/dia. */
export function tmbMifflin(p: Pick<Perfil, 'sexo' | 'pesoKg' | 'alturaCm' | 'idade'>): number {
  const base = 10 * p.pesoKg + 6.25 * p.alturaCm - 5 * p.idade;
  return p.sexo === 'masculino' ? base + 5 : base - 161;
}

export type AvisoSugestao = 'piso-tmb' | 'carbo-zerado';

export interface SugestaoMeta {
  kcal: number;
  proteinaG: number;
  carboG: number;
  gorduraG: number;
  fibraMinG: number;
  sodioMaxMg: number;
  /** Valores intermediários, para explicar a conta na tela. */
  tmb: number;
  gastoTotal: number;
  avisos: AvisoSugestao[];
}

/**
 * Sugestão: TMB × fator de atividade × ajuste do objetivo, nunca abaixo da TMB.
 * Proteína em g/kg do perfil, gordura 0,8 g/kg, carboidrato completa o restante.
 * Só preenche o formulário: o usuário confirma.
 */
export function sugerirMeta(perfil: Perfil): SugestaoMeta {
  const avisos: AvisoSugestao[] = [];
  const tmb = tmbMifflin(perfil);
  const gastoTotal = tmb * FATORES_ATIVIDADE[perfil.nivelAtividade];

  let kcal = gastoTotal * AJUSTE_OBJETIVO[perfil.objetivo];
  if (kcal < tmb) {
    kcal = tmb;
    avisos.push('piso-tmb');
  }
  kcal = Math.round(kcal / 10) * 10;

  const proteinaG = Math.round(perfil.pesoKg * perfil.proteinaGPorKg);
  const gorduraG = Math.round(perfil.pesoKg * GORDURA_G_POR_KG);
  let carboG = Math.round((kcal - proteinaG * 4 - gorduraG * 9) / 4);
  if (carboG < 0) {
    carboG = 0;
    avisos.push('carbo-zerado');
  }

  return {
    kcal,
    proteinaG,
    carboG,
    gorduraG,
    fibraMinG: Math.round((kcal / 1000) * FIBRA_G_POR_1000_KCAL),
    sodioMaxMg: SODIO_MAX_MG,
    tmb: arredondar(tmb, 0),
    gastoTotal: arredondar(gastoTotal, 0),
    avisos,
  };
}

/** Dias desde o início da meta vigente (para exibir "em vigor há N dias"). */
export const diasDeVigencia = (meta: Pick<Meta, 'inicio'>, hoje: DataDia): number => diferencaDias(meta.inicio, hoje);
