/**
 * Leitura e formatação de números em pt-BR. Puro, sem efeitos colaterais.
 */

const MAX_CARACTERES = 20;

/**
 * Converte texto digitado em número, aceitando vírgula ou ponto como separador decimal.
 * Não aceita sinal, expoente, separador de milhar nem mais de um separador.
 * Retorna null para entradas inválidas.
 */
export function lerDecimal(texto: string): number | null {
  if (typeof texto !== 'string' || texto.length > MAX_CARACTERES) return null;
  const limpo = texto.trim().replace(',', '.');
  if (!/^\d+(\.\d+)?$|^\d*\.\d+$/.test(limpo)) return null;
  const valor = Number(limpo);
  return Number.isFinite(valor) ? valor : null;
}

/** Arredonda para n casas, evitando erros como 1.005 → 1.00. */
export function arredondar(valor: number, casas = 0): number {
  const fator = 10 ** casas;
  return Math.round((valor + Number.EPSILON) * fator) / fator;
}

const formatadores = new Map<string, Intl.NumberFormat>();

function formatador(minimo: number, maximo: number): Intl.NumberFormat {
  const chave = `${minimo}-${maximo}`;
  let f = formatadores.get(chave);
  if (!f) {
    f = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: minimo, maximumFractionDigits: maximo });
    formatadores.set(chave, f);
  }
  return f;
}

/** Formata em pt-BR com até `casas` decimais (sem zeros à direita). */
export function formatarNumero(valor: number, casas = 1): string {
  return formatador(0, casas).format(arredondar(valor, casas));
}

/** Formata com exatamente `casas` decimais. */
export function formatarFixo(valor: number, casas: number): string {
  return formatador(casas, casas).format(arredondar(valor, casas));
}

/** kcal: inteiro. */
export const formatarKcal = (valor: number): string => formatarNumero(valor, 0);

/** Gramas de macronutrientes: até 1 casa. */
export const formatarGramas = (valor: number): string => formatarNumero(valor, 1);

/** Percentual inteiro, sem o símbolo. */
export const formatarPct = (valor: number): string => formatarNumero(valor, 0);
