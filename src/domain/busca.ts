/**
 * Busca de alimentos tolerante a acentos, maiúsculas, pontuação e ordem das palavras.
 * Versão básica (etapa 3): todas as palavras digitadas precisam ser início de alguma
 * palavra do nome. O ranking (preparos prontos antes de crus) chega na etapa 4.
 */

const LIMITE_TERMO = 120;

/** Minúsculas, sem acentos, só letras e números separados por um espaço. */
export function normalizar(texto: string): string {
  return texto
    .slice(0, LIMITE_TERMO * 4)
    .normalize('NFD')
    .replace(/\p{M}+/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

export function palavras(texto: string): string[] {
  const n = normalizar(texto);
  return n === '' ? [] : n.split(' ');
}

/** Item preparado para busca: palavras do nome já normalizadas. */
export interface Indexado<T> {
  item: T;
  palavras: string[];
}

export function indexar<T>(itens: readonly T[], nome: (item: T) => string): Indexado<T>[] {
  return itens.map((item) => ({ item, palavras: palavras(nome(item)) }));
}

/** true se cada palavra da busca é início de alguma palavra do nome. */
export function casa(palavrasNome: readonly string[], palavrasBusca: readonly string[]): boolean {
  return palavrasBusca.every((b) => palavrasNome.some((n) => n.startsWith(b)));
}

export function buscar<T>(indice: readonly Indexado<T>[], termo: string, limite = 50): T[] {
  const busca = palavras(termo.slice(0, LIMITE_TERMO));
  if (busca.length === 0) return [];
  const resultado: T[] = [];
  for (const { item, palavras: nome } of indice) {
    if (casa(nome, busca)) {
      resultado.push(item);
      if (resultado.length >= limite) break;
    }
  }
  return resultado;
}
