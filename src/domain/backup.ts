/**
 * Formato do backup (exportar = direito de acesso/portabilidade da LGPD).
 * A importação valida o arquivo inteiro antes de qualquer gravação: um único campo
 * inválido rejeita tudo.
 */
import type { AlimentoProprio, Meta, Perfil, Registro } from './tipos';
import { alimentoProprio, Erros, meta, numero, objeto, perfil, registro, resultado, LIMITES, type Resultado } from './validacao';

export const FORMATO_BACKUP = 'nutrido-backup';
export const VERSAO_BACKUP = 1;
export const TAMANHO_MAXIMO_BACKUP = 10 * 1024 * 1024;

export interface DadosBackup {
  registros: Registro[];
  alimentosProprios: AlimentoProprio[];
  metas: Meta[];
  perfil: Perfil | null;
}

export interface ArquivoBackup {
  formato: typeof FORMATO_BACKUP;
  versao: typeof VERSAO_BACKUP;
  exportadoEm: number;
  dados: DadosBackup;
}

export function montarBackup(dados: DadosBackup, exportadoEm: number): ArquivoBackup {
  return { formato: FORMATO_BACKUP, versao: VERSAO_BACKUP, exportadoEm, dados };
}

export function serializarBackup(arquivo: ArquivoBackup): string {
  return JSON.stringify(arquivo);
}

/** Nome sugerido do arquivo: sem dados pessoais, só a data. */
export function nomeArquivoBackup(data: string, cifrado: boolean): string {
  return `nutrido-backup-${data}${cifrado ? '.cifrado' : ''}.json`;
}

/** Tamanho em bytes de um texto em UTF-8. */
export function tamanhoUtf8(texto: string): number {
  return new TextEncoder().encode(texto).length;
}

/** Faz o parse de JSON com limite de tamanho. Mensagens genéricas. */
export function lerJson(texto: string): Resultado<unknown> {
  // Cada caractere ocupa ao menos 1 byte: se o comprimento já passa do limite, nem codifica.
  if (typeof texto !== 'string' || texto.length > TAMANHO_MAXIMO_BACKUP || tamanhoUtf8(texto) > TAMANHO_MAXIMO_BACKUP) {
    return { ok: false, erros: ['O arquivo passa do tamanho máximo de 10 MB.'] };
  }
  try {
    return { ok: true, valor: JSON.parse(texto) as unknown };
  } catch {
    return { ok: false, erros: ['O arquivo não é um JSON válido.'] };
  }
}

function lista<T>(
  v: unknown, caminho: string, erros: Erros, item: (v: unknown, caminho: string, erros: Erros) => T | undefined,
): T[] | undefined {
  if (!Array.isArray(v)) return erros.add(caminho, 'deve ser uma lista.');
  const saida: T[] = [];
  for (let i = 0; i < v.length; i++) {
    const valor = item(v[i], `${caminho}[${i}]`, erros);
    if (valor !== undefined) saida.push(valor);
    if (erros.total >= LIMITES.maxErros) break;
  }
  return saida;
}

function unicos<T>(itens: readonly T[], chave: (item: T) => string, caminho: string, mensagem: string, erros: Erros): void {
  const vistos = new Set<string>();
  for (const item of itens) {
    const k = chave(item);
    if (vistos.has(k)) {
      erros.add(caminho, mensagem);
      return;
    }
    vistos.add(k);
  }
}

/** Valida um objeto já lido do JSON como backup. */
export function validarArquivoBackup(v: unknown): Resultado<ArquivoBackup> {
  const erros = new Erros();
  const o = objeto(v, '', erros, ['formato', 'versao', 'exportadoEm', 'dados']);
  if (!o) return resultado<ArquivoBackup>(undefined, erros);

  if (o.formato !== FORMATO_BACKUP) {
    erros.add('formato', 'este arquivo não é um backup do Nutri.do.');
    return resultado<ArquivoBackup>(undefined, erros);
  }
  if (o.versao !== VERSAO_BACKUP) {
    erros.add('versao', 'versão de backup não suportada por esta versão do app.');
    return resultado<ArquivoBackup>(undefined, erros);
  }
  const exportadoEm = numero(o.exportadoEm, 'exportadoEm', erros, 0, LIMITES.carimboMax, { inteiro: true });

  const d = objeto(o.dados, 'dados', erros, ['registros', 'alimentosProprios', 'metas', 'perfil']);
  if (!d) return resultado<ArquivoBackup>(undefined, erros);

  const registros = lista(d.registros, 'dados.registros', erros, registro);
  const alimentosProprios = lista(d.alimentosProprios, 'dados.alimentosProprios', erros, alimentoProprio);
  const metas = lista(d.metas, 'dados.metas', erros, meta);
  const p = d.perfil === null ? null : perfil(d.perfil, 'dados.perfil', erros);

  if (registros) unicos(registros, (r) => r.id, 'dados.registros', 'há identificadores repetidos.', erros);
  if (alimentosProprios) unicos(alimentosProprios, (a) => a.id, 'dados.alimentosProprios', 'há identificadores repetidos.', erros);
  if (metas) {
    unicos(metas, (m) => m.id, 'dados.metas', 'há identificadores repetidos.', erros);
    unicos(metas, (m) => m.inicio, 'dados.metas', 'há duas metas com o mesmo início.', erros);
  }

  if (!erros.vazio || !registros || !alimentosProprios || !metas || p === undefined || exportadoEm === undefined) {
    return resultado<ArquivoBackup>(undefined, erros);
  }
  return { ok: true, valor: montarBackup({ registros, alimentosProprios, metas, perfil: p }, exportadoEm) };
}

/** Texto do arquivo → backup validado (tamanho, JSON e todos os campos). */
export function lerBackup(texto: string): Resultado<ArquivoBackup> {
  const json = lerJson(texto);
  return json.ok ? validarArquivoBackup(json.valor) : json;
}

export const DIAS_LEMBRETE_BACKUP = 7;

/** true se há dados e o último backup não existe ou tem mais de 7 dias. */
export function precisaLembrarBackup(ultimoBackupEm: number | undefined, agora: number, temDados: boolean): boolean {
  if (!temDados) return false;
  if (ultimoBackupEm === undefined) return true;
  return agora - ultimoBackupEm > DIAS_LEMBRETE_BACKUP * 86_400_000;
}

/** Contagem para mostrar antes de importar ("12 registros, 2 metas..."). */
export function resumoBackup(dados: DadosBackup) {
  return {
    registros: dados.registros.length,
    alimentosProprios: dados.alimentosProprios.length,
    metas: dados.metas.length,
    temPerfil: dados.perfil !== null,
  };
}
