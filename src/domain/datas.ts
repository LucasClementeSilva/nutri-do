/**
 * Datas de dia no fuso local, sempre no formato 'AAAA-MM-DD'.
 * Nunca use toISOString para a data do dia: ele converte para UTC e, à noite no
 * Brasil, devolveria o dia seguinte.
 */
import type { DataDia } from './tipos';

const MS_POR_DIA = 86_400_000;
const FORMATO = /^(\d{4})-(\d{2})-(\d{2})$/;

const doisDigitos = (n: number) => String(n).padStart(2, '0');

/** Data local de um instante. */
export function dataLocal(instante: Date): DataDia {
  return `${instante.getFullYear()}-${doisDigitos(instante.getMonth() + 1)}-${doisDigitos(instante.getDate())}`;
}

export function hoje(agora: Date = new Date()): DataDia {
  return dataLocal(agora);
}

function partes(data: DataDia): [number, number, number] {
  const m = FORMATO.exec(data);
  if (!m) throw new RangeError('Data inválida.');
  return [Number(m[1]), Number(m[2]), Number(m[3])];
}

/** true se for 'AAAA-MM-DD' e um dia que existe no calendário (anos 1900 a 2999). */
export function ehDataValida(valor: unknown): valor is DataDia {
  if (typeof valor !== 'string') return false;
  const m = FORMATO.exec(valor);
  if (!m) return false;
  const [a, mes, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  if (a < 1900 || a > 2999 || mes < 1 || mes > 12 || d < 1) return false;
  const ultimoDia = new Date(Date.UTC(a, mes, 0)).getUTCDate();
  return d <= ultimoDia;
}

/** Soma (ou subtrai) dias. Usa aritmética em UTC: imune a horário de verão. */
export function somarDias(data: DataDia, dias: number): DataDia {
  const [a, m, d] = partes(data);
  const t = new Date(Date.UTC(a, m - 1, d + dias));
  return `${t.getUTCFullYear()}-${doisDigitos(t.getUTCMonth() + 1)}-${doisDigitos(t.getUTCDate())}`;
}

/** Número de dias de `de` até `ate` (positivo se `ate` é depois). */
export function diferencaDias(de: DataDia, ate: DataDia): number {
  const [a1, m1, d1] = partes(de);
  const [a2, m2, d2] = partes(ate);
  return Math.round((Date.UTC(a2, m2 - 1, d2) - Date.UTC(a1, m1 - 1, d1)) / MS_POR_DIA);
}

/** Lista de dias de `inicio` a `fim`, inclusive. Vazia se `fim` < `inicio`. */
export function intervalo(inicio: DataDia, fim: DataDia): DataDia[] {
  const total = diferencaDias(inicio, fim);
  return Array.from({ length: Math.max(0, total + 1) }, (_, i) => somarDias(inicio, i));
}

/** Os últimos `n` dias terminando em `fim` (inclusive), do mais antigo ao mais recente. */
export function ultimosDias(fim: DataDia, n: number): DataDia[] {
  return intervalo(somarDias(fim, -(n - 1)), fim);
}

/** Date ao meio-dia local do dia (seguro para Intl e para comparar dias da semana). */
export function paraDate(data: DataDia): Date {
  const [a, m, d] = partes(data);
  return new Date(a, m - 1, d, 12);
}

const fmtLongo = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
const fmtCurto = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit' });
const fmtCompleto = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });

/** "segunda-feira, 14 de dezembro" */
export const formatarDataLonga = (data: DataDia): string => fmtLongo.format(paraDate(data));
/** "14/12" */
export const formatarDataCurta = (data: DataDia): string => fmtCurto.format(paraDate(data));
/** "14/12/2026" */
export const formatarDataCompleta = (data: DataDia): string => fmtCompleto.format(paraDate(data));

/** "Hoje", "Ontem", "Amanhã" ou a data longa. */
export function rotuloDia(data: DataDia, referencia: DataDia): string {
  const dif = diferencaDias(referencia, data);
  if (dif === 0) return 'Hoje';
  if (dif === -1) return 'Ontem';
  if (dif === 1) return 'Amanhã';
  return formatarDataLonga(data);
}
