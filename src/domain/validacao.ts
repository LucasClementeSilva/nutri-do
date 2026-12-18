/**
 * Validação de toda entrada (formulários e backup importado). Funções próprias e tipadas.
 *
 * Princípios:
 * - nada é aceito por padrão: objetos com campos desconhecidos são rejeitados;
 * - a saída é sempre um objeto novo, montado só com os campos conhecidos (imune a
 *   poluição de protótipo como "__proto__" e "constructor");
 * - mensagens de erro dizem o campo e a regra, nunca o valor (que pode ser dado de saúde).
 */
import { ehDataValida } from './datas';
import { IDADE_MINIMA } from './dri';
import {
  CHAVES_NUTRIENTES, REFEICOES,
  type AlimentoProprio, type ChaveNutriente, type Meta, type NivelAtividade, type Nutrientes,
  type Objetivo, type OrigemAlimento, type Perfil, type Refeicao, type Registro, type Sexo, type Unidade,
} from './tipos';

export type Resultado<T> = { ok: true; valor: T } | { ok: false; erros: string[] };

export const LIMITES = {
  nome: 120,
  quantidadeMax: 10_000,
  porcaoMax: 10_000,
  kcalMetaMin: 500,
  kcalMetaMax: 10_000,
  macroMetaMax: 1_000,
  fibraMetaMax: 200,
  sodioMetaMax: 20_000,
  toleranciaMax: 50,
  idadeMax: 120,
  pesoMin: 20,
  pesoMax: 400,
  alturaMin: 100,
  alturaMax: 250,
  proteinaGPorKgMin: 0.5,
  proteinaGPorKgMax: 4,
  /** Maior instante representável por Date. */
  carimboMax: 8.64e15,
  maxErros: 20,
} as const;

/** Teto plausível por 100 g ou 100 ml (acima dos maiores valores da TACO, com folga para suplementos). */
export const TETO_NUTRIENTE: Record<ChaveNutriente, number> = {
  kcal: 900, p: 100, c: 100, f: 100, fib: 100,
  col: 5_000, na: 50_000, k: 60_000, ca: 40_000, mg: 30_000, pho: 30_000,
  fe: 10_000, zn: 10_000, cu: 10_000, mn: 10_000,
  vitA: 100_000, b1: 10_000, b2: 10_000, b3: 10_000, b6: 10_000, vc: 100_000,
};

const NIVEIS: readonly NivelAtividade[] = ['sedentario', 'leve', 'moderado', 'intenso', 'muito-intenso'];
const OBJETIVOS: readonly Objetivo[] = ['perder', 'manter', 'ganhar'];
const SEXOS: readonly Sexo[] = ['feminino', 'masculino'];
const UNIDADES: readonly Unidade[] = ['g', 'ml'];
const ORIGENS: readonly OrigemAlimento[] = ['taco', 'proprio'];

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ID_TACO = /^[1-9]\d{0,4}$/;
/** Controle (C0/C1), separadores de linha/parágrafo, direção bidi (trojan source), BOM e marcação HTML. */
const CARACTERES_PROIBIDOS = /[\u0000-\u001f\u007f-\u009f\u2028\u2029\u202a-\u202e\u2066-\u2069\ufeff<>]/u;

// ---------------------------------------------------------------------------
// Coletor de erros
// ---------------------------------------------------------------------------

export class Erros {
  /** Mensagens exibidas (no máximo LIMITES.maxErros). */
  readonly lista: string[] = [];
  /** Total de erros encontrados, inclusive os que não couberam na lista. */
  total = 0;
  add(caminho: string, mensagem: string): undefined {
    this.total++;
    if (this.lista.length < LIMITES.maxErros) this.lista.push(caminho ? `${caminho}: ${mensagem}` : mensagem);
    return undefined;
  }
  get vazio(): boolean {
    return this.total === 0;
  }
}

export function resultado<T>(valor: T | undefined, erros: Erros): Resultado<T> {
  return erros.vazio && valor !== undefined ? { ok: true, valor } : { ok: false, erros: erros.lista };
}

const fmt = (n: number) => n.toLocaleString('pt-BR');

// ---------------------------------------------------------------------------
// Primitivos
// ---------------------------------------------------------------------------

/** Objeto literal comum (não array, não null, protótipo Object ou null). */
export function ehObjetoSimples(v: unknown): v is Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return false;
  const proto: unknown = Object.getPrototypeOf(v);
  return proto === Object.prototype || proto === null;
}

/** Verifica tipo objeto e campos: obrigatórios presentes e nenhum desconhecido. */
export function objeto(
  v: unknown, caminho: string, erros: Erros, obrigatorios: readonly string[], opcionais: readonly string[] = [],
): Record<string, unknown> | undefined {
  if (!ehObjetoSimples(v)) return erros.add(caminho, 'deve ser um objeto.');
  const permitidos = new Set([...obrigatorios, ...opcionais]);
  let ok = true;
  for (const chave of Object.keys(v)) {
    if (!permitidos.has(chave)) {
      erros.add(caminho, 'contém campo não permitido.');
      ok = false;
      break;
    }
  }
  for (const chave of obrigatorios) {
    if (!Object.hasOwn(v, chave)) {
      erros.add(caminho ? `${caminho}.${chave}` : chave, 'é obrigatório.');
      ok = false;
    }
  }
  return ok ? v : undefined;
}

export function texto(v: unknown, caminho: string, erros: Erros, max: number = LIMITES.nome): string | undefined {
  if (typeof v !== 'string') return erros.add(caminho, 'deve ser um texto.');
  if (v.length > max * 4) return erros.add(caminho, `deve ter no máximo ${max} caracteres.`);
  if (CARACTERES_PROIBIDOS.test(v)) return erros.add(caminho, 'contém caracteres não permitidos.');
  const limpo = v.normalize('NFC').trim().replace(/ {2,}/g, ' ');
  if (limpo === '') return erros.add(caminho, 'não pode ficar vazio.');
  if ([...limpo].length > max) return erros.add(caminho, `deve ter no máximo ${max} caracteres.`);
  return limpo;
}

interface OpcoesNumero {
  inteiro?: boolean;
  /** Se true, o mínimo não é aceito (ex.: quantidade > 0). */
  minExclusivo?: boolean;
}

export function numero(
  v: unknown, caminho: string, erros: Erros, min: number, max: number, opcoes: OpcoesNumero = {},
): number | undefined {
  if (typeof v !== 'number' || !Number.isFinite(v)) return erros.add(caminho, 'deve ser um número.');
  if (opcoes.inteiro && !Number.isInteger(v)) return erros.add(caminho, 'deve ser um número inteiro.');
  const abaixo = opcoes.minExclusivo ? v <= min : v < min;
  if (abaixo || v > max) {
    return erros.add(
      caminho,
      opcoes.minExclusivo ? `deve ser maior que ${fmt(min)} e no máximo ${fmt(max)}.` : `deve estar entre ${fmt(min)} e ${fmt(max)}.`,
    );
  }
  return v;
}

export function enumeracao<T extends string>(v: unknown, caminho: string, erros: Erros, valores: readonly T[]): T | undefined {
  return typeof v === 'string' && (valores as readonly string[]).includes(v) ? (v as T) : erros.add(caminho, 'valor não permitido.');
}

export function dataDia(v: unknown, caminho: string, erros: Erros): string | undefined {
  return ehDataValida(v) ? v : erros.add(caminho, 'deve ser uma data válida no formato AAAA-MM-DD.');
}

export function uuid(v: unknown, caminho: string, erros: Erros): string | undefined {
  return typeof v === 'string' && UUID.test(v) ? v.toLowerCase() : erros.add(caminho, 'identificador inválido.');
}

export function carimbo(v: unknown, caminho: string, erros: Erros): number | undefined {
  return numero(v, caminho, erros, 0, LIMITES.carimboMax, { inteiro: true });
}

// ---------------------------------------------------------------------------
// Entidades
// ---------------------------------------------------------------------------

export function nutrientes(v: unknown, caminho: string, erros: Erros): Nutrientes | undefined {
  const o = objeto(v, caminho, erros, CHAVES_NUTRIENTES);
  if (!o) return undefined;
  const saida = {} as Nutrientes;
  let ok = true;
  for (const k of CHAVES_NUTRIENTES) {
    const valor = o[k];
    if (valor === null) {
      saida[k] = null;
      continue;
    }
    const n = numero(valor, `${caminho}.${k}`, erros, 0, TETO_NUTRIENTE[k]);
    if (n === undefined) ok = false;
    else saida[k] = n;
  }
  return ok ? saida : undefined;
}

export function quantidade(v: unknown, caminho: string, erros: Erros): number | undefined {
  return numero(v, caminho, erros, 0, LIMITES.quantidadeMax, { minExclusivo: true });
}

/** Campos comuns a registros novos e gravados. */
function camposRegistro(o: Record<string, unknown>, caminho: string, erros: Erros) {
  const c = (campo: string) => (caminho ? `${caminho}.${campo}` : campo);
  const origem = enumeracao(o.origem, c('origem'), erros, ORIGENS);
  let alimentoId: string | undefined;
  if (origem === 'taco') {
    alimentoId = typeof o.alimentoId === 'string' && ID_TACO.test(o.alimentoId) ? o.alimentoId : erros.add(c('alimentoId'), 'identificador inválido.');
  } else if (origem === 'proprio') {
    alimentoId = uuid(o.alimentoId, c('alimentoId'), erros);
  }
  const unidade = enumeracao(o.unidade, c('unidade'), erros, UNIDADES);
  if (origem === 'taco' && unidade !== undefined && unidade !== 'g') erros.add(c('unidade'), 'alimentos da TACO são registrados em gramas.');
  return {
    data: dataDia(o.data, c('data'), erros),
    refeicao: enumeracao<Refeicao>(o.refeicao, c('refeicao'), erros, REFEICOES),
    alimentoId,
    origem,
    nome: texto(o.nome, c('nome'), erros),
    unidade,
    quantidade: quantidade(o.quantidade, c('quantidade'), erros),
    por100: nutrientes(o.por100, c('por100'), erros),
  };
}

const CAMPOS_NOVO_REGISTRO = ['data', 'refeicao', 'alimentoId', 'origem', 'nome', 'unidade', 'quantidade', 'por100'] as const;
const CAMPOS_SINCRONIZAVEIS = ['id', 'criadoEm', 'atualizadoEm'] as const;

export type NovoRegistroValido = Omit<Registro, 'id' | 'criadoEm' | 'atualizadoEm' | 'excluidoEm'>;

function completo<T extends object>(obj: T, erros: Erros, inicioErros: number): T | undefined {
  return erros.total === inicioErros && Object.values(obj).every((v) => v !== undefined) ? obj : undefined;
}

export function novoRegistro(v: unknown, caminho: string, erros: Erros): NovoRegistroValido | undefined {
  const inicio = erros.total;
  const o = objeto(v, caminho, erros, CAMPOS_NOVO_REGISTRO);
  if (!o) return undefined;
  return completo(camposRegistro(o, caminho, erros), erros, inicio) as NovoRegistroValido | undefined;
}

function excluidoEm(o: Record<string, unknown>, caminho: string, erros: Erros): number | null | undefined {
  if (!Object.hasOwn(o, 'excluidoEm') || o.excluidoEm === null) return null;
  return carimbo(o.excluidoEm, caminho ? `${caminho}.excluidoEm` : 'excluidoEm', erros);
}

/** Forma canônica: `excluidoEm` só aparece quando o item está excluído. */
function comExclusao<T extends object>(
  obj: T | undefined, exclusao: number | null | undefined, erros: Erros, inicio: number,
): (T & { excluidoEm?: number }) | undefined {
  if (!obj || exclusao === undefined || erros.total !== inicio) return undefined;
  return exclusao === null ? obj : { ...obj, excluidoEm: exclusao };
}

export function registro(v: unknown, caminho: string, erros: Erros): Registro | undefined {
  const inicio = erros.total;
  const o = objeto(v, caminho, erros, [...CAMPOS_SINCRONIZAVEIS, ...CAMPOS_NOVO_REGISTRO], ['excluidoEm']);
  if (!o) return undefined;
  const c = (campo: string) => `${caminho}.${campo}`;
  const r = {
    id: uuid(o.id, c('id'), erros),
    ...camposRegistro(o, caminho, erros),
    criadoEm: carimbo(o.criadoEm, c('criadoEm'), erros),
    atualizadoEm: carimbo(o.atualizadoEm, c('atualizadoEm'), erros),
  };
  return comExclusao(completo(r, erros, inicio), excluidoEm(o, caminho, erros), erros, inicio) as Registro | undefined;
}

const CAMPOS_NOVO_ALIMENTO = ['nome', 'unidade', 'porcaoPadrao', 'por100'] as const;
export type NovoAlimentoValido = Omit<AlimentoProprio, 'id' | 'criadoEm' | 'atualizadoEm' | 'excluidoEm'>;

function camposAlimento(o: Record<string, unknown>, caminho: string, erros: Erros) {
  const c = (campo: string) => (caminho ? `${caminho}.${campo}` : campo);
  return {
    nome: texto(o.nome, c('nome'), erros),
    unidade: enumeracao(o.unidade, c('unidade'), erros, UNIDADES),
    porcaoPadrao: o.porcaoPadrao === null ? null : numero(o.porcaoPadrao, c('porcaoPadrao'), erros, 0, LIMITES.porcaoMax, { minExclusivo: true }),
    por100: nutrientes(o.por100, c('por100'), erros),
  };
}

export function novoAlimentoProprio(v: unknown, caminho: string, erros: Erros): NovoAlimentoValido | undefined {
  const inicio = erros.total;
  const o = objeto(v, caminho, erros, CAMPOS_NOVO_ALIMENTO);
  if (!o) return undefined;
  return completo(camposAlimento(o, caminho, erros), erros, inicio) as NovoAlimentoValido | undefined;
}

export function alimentoProprio(v: unknown, caminho: string, erros: Erros): AlimentoProprio | undefined {
  const inicio = erros.total;
  const o = objeto(v, caminho, erros, [...CAMPOS_SINCRONIZAVEIS, ...CAMPOS_NOVO_ALIMENTO], ['excluidoEm']);
  if (!o) return undefined;
  const c = (campo: string) => `${caminho}.${campo}`;
  const a = {
    id: uuid(o.id, c('id'), erros),
    ...camposAlimento(o, caminho, erros),
    criadoEm: carimbo(o.criadoEm, c('criadoEm'), erros),
    atualizadoEm: carimbo(o.atualizadoEm, c('atualizadoEm'), erros),
  };
  return comExclusao(completo(a, erros, inicio), excluidoEm(o, caminho, erros), erros, inicio) as AlimentoProprio | undefined;
}

const CAMPOS_META_OPCIONAIS = ['proteinaG', 'carboG', 'gorduraG', 'fibraMinG', 'sodioMaxMg'] as const;
export type NovaMetaValida = Omit<Meta, 'id' | 'criadoEm' | 'atualizadoEm'>;

function camposMeta(o: Record<string, unknown>, caminho: string, erros: Erros): NovaMetaValida | undefined {
  const inicio = erros.total;
  const c = (campo: string) => (caminho ? `${caminho}.${campo}` : campo);
  const meta: Partial<NovaMetaValida> = {
    inicio: dataDia(o.inicio, c('inicio'), erros),
    kcal: numero(o.kcal, c('kcal'), erros, LIMITES.kcalMetaMin, LIMITES.kcalMetaMax),
    toleranciaPct: numero(o.toleranciaPct, c('toleranciaPct'), erros, 0, LIMITES.toleranciaMax),
  };
  const tetos: Record<(typeof CAMPOS_META_OPCIONAIS)[number], number> = {
    proteinaG: LIMITES.macroMetaMax,
    carboG: LIMITES.macroMetaMax,
    gorduraG: LIMITES.macroMetaMax,
    fibraMinG: LIMITES.fibraMetaMax,
    sodioMaxMg: LIMITES.sodioMetaMax,
  };
  for (const campo of CAMPOS_META_OPCIONAIS) {
    if (Object.hasOwn(o, campo)) meta[campo] = numero(o[campo], c(campo), erros, 0, tetos[campo]);
  }
  return erros.total === inicio ? (meta as NovaMetaValida) : undefined;
}

export function novaMeta(v: unknown, caminho: string, erros: Erros): NovaMetaValida | undefined {
  const o = objeto(v, caminho, erros, ['inicio', 'kcal', 'toleranciaPct'], CAMPOS_META_OPCIONAIS);
  return o ? camposMeta(o, caminho, erros) : undefined;
}

export function meta(v: unknown, caminho: string, erros: Erros): Meta | undefined {
  const inicio = erros.total;
  const o = objeto(v, caminho, erros, ['id', 'inicio', 'kcal', 'toleranciaPct', 'criadoEm', 'atualizadoEm'], CAMPOS_META_OPCIONAIS);
  if (!o) return undefined;
  const c = (campo: string) => `${caminho}.${campo}`;
  const id = uuid(o.id, c('id'), erros);
  const criadoEm = carimbo(o.criadoEm, c('criadoEm'), erros);
  const atualizadoEm = carimbo(o.atualizadoEm, c('atualizadoEm'), erros);
  const campos = camposMeta(o, caminho, erros);
  if (erros.total !== inicio || !campos || id === undefined || criadoEm === undefined || atualizadoEm === undefined) return undefined;
  return { id, ...campos, criadoEm, atualizadoEm };
}

export function perfil(v: unknown, caminho: string, erros: Erros): Perfil | undefined {
  const inicio = erros.total;
  const o = objeto(v, caminho, erros, ['sexo', 'idade', 'pesoKg', 'alturaCm', 'nivelAtividade', 'objetivo', 'proteinaGPorKg']);
  if (!o) return undefined;
  const c = (campo: string) => (caminho ? `${caminho}.${campo}` : campo);
  const p = {
    sexo: enumeracao(o.sexo, c('sexo'), erros, SEXOS),
    idade: numero(o.idade, c('idade'), erros, IDADE_MINIMA, LIMITES.idadeMax, { inteiro: true }),
    pesoKg: numero(o.pesoKg, c('pesoKg'), erros, LIMITES.pesoMin, LIMITES.pesoMax),
    alturaCm: numero(o.alturaCm, c('alturaCm'), erros, LIMITES.alturaMin, LIMITES.alturaMax),
    nivelAtividade: enumeracao(o.nivelAtividade, c('nivelAtividade'), erros, NIVEIS),
    objetivo: enumeracao(o.objetivo, c('objetivo'), erros, OBJETIVOS),
    proteinaGPorKg: numero(o.proteinaGPorKg, c('proteinaGPorKg'), erros, LIMITES.proteinaGPorKgMin, LIMITES.proteinaGPorKgMax),
  };
  return completo(p, erros, inicio) as Perfil | undefined;
}

// ---------------------------------------------------------------------------
// API pública (formulários e repositórios)
// ---------------------------------------------------------------------------

function validar<T>(fn: (v: unknown, caminho: string, erros: Erros) => T | undefined) {
  return (v: unknown): Resultado<T> => {
    const erros = new Erros();
    return resultado(fn(v, '', erros), erros);
  };
}

export const validarNovoRegistro = validar(novoRegistro);
export const validarRegistro = validar(registro);
export const validarNovoAlimentoProprio = validar(novoAlimentoProprio);
export const validarAlimentoProprio = validar(alimentoProprio);
export const validarNovaMeta = validar(novaMeta);
export const validarMeta = validar(meta);
export const validarPerfil = validar(perfil);
export const validarQuantidade = validar(quantidade);
export const validarNome = validar((v, c, e) => texto(v, c, e));

/** Erro lançado pelos repositórios quando a entrada não passa na validação. */
export class ErroValidacao extends Error {
  constructor(readonly erros: string[]) {
    super('Dados inválidos.');
    this.name = 'ErroValidacao';
  }
}

/** Retorna o valor validado ou lança ErroValidacao. */
export function exigir<T>(r: Resultado<T>): T {
  if (!r.ok) throw new ErroValidacao(r.erros);
  return r.valor;
}
