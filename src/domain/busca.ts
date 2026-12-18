/**
 * Busca de alimentos tolerante a acentos, maiúsculas, pontuação e ordem das palavras.
 * Todas as palavras digitadas precisam ser início de alguma palavra do nome.
 * Ranking: nome que começa pelo termo, palavras inteiras, nomes curtos e preparos prontos
 * (cozido, grelhado, assado...) antes de crus, a menos que a pessoa digite "cru".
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

const PRONTOS = new Set([
  'cozido', 'cozida', 'cozidos', 'cozidas', 'grelhado', 'grelhada', 'assado', 'assada',
  'refogado', 'refogada', 'frito', 'frita', 'fritos', 'fritas', 'ensopado', 'ensopada',
  'torrado', 'torrada', 'tostado', 'tostada', 'escaldado', 'escaldada',
]);
const CRUS = new Set(['cru', 'crua', 'crus', 'cruas']);

/** Pontuação de relevância (maior = melhor). Só chame para itens que casam com a busca. */
export function pontuar(palavrasNome: readonly string[], palavrasBusca: readonly string[]): number {
  let pontos = 0;
  for (const b of palavrasBusca) pontos += palavrasNome.includes(b) ? 10 : 6;
  const primeira = palavrasBusca[0];
  if (primeira !== undefined && palavrasNome[0]?.startsWith(primeira)) pontos += 20;
  const pediuCru = palavrasBusca.some((b) => b.startsWith('cru'));
  if (!pediuCru) {
    if (palavrasNome.some((n) => PRONTOS.has(n))) pontos += 8;
    if (palavrasNome.some((n) => CRUS.has(n))) pontos -= 8;
  }
  return pontos - palavrasNome.length * 0.5;
}

export function buscar<T>(indice: readonly Indexado<T>[], termo: string, limite = 50): T[] {
  const busca = palavras(termo.slice(0, LIMITE_TERMO));
  if (busca.length === 0) return [];
  const achados: { item: T; pontos: number; ordem: number }[] = [];
  indice.forEach(({ item, palavras: nome }, ordem) => {
    if (casa(nome, busca)) achados.push({ item, pontos: pontuar(nome, busca), ordem });
  });
  achados.sort((a, b) => b.pontos - a.pontos || a.ordem - b.ordem);
  return achados.slice(0, limite).map((a) => a.item);
}
