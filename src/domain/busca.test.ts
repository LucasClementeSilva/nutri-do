import { describe, expect, it } from 'vitest';
import { buscar, casa, indexar, normalizar, palavras } from './busca';

describe('normalizar', () => {
  it('remove acentos, maiúsculas e pontuação', () => {
    expect(normalizar('Feijão, CARIOCA, cozido')).toBe('feijao carioca cozido');
    expect(normalizar('  Ovo, de galinha, inteiro, cozido/10minutos ')).toBe('ovo de galinha inteiro cozido 10minutos');
    expect(normalizar('Pão de açúcar')).toBe('pao de acucar');
  });

  it('trata HTML e símbolos como texto comum', () => {
    expect(normalizar('<script>alert(1)</script>')).toBe('script alert 1 script');
  });
});

describe('casa', () => {
  it('aceita prefixos em qualquer ordem', () => {
    const nome = palavras('Frango, peito, sem pele, grelhado');
    expect(casa(nome, palavras('frango peito grelhado'))).toBe(true);
    expect(casa(nome, palavras('grelh frang'))).toBe(true);
    expect(casa(nome, palavras('frango cozido'))).toBe(false);
  });
});

describe('buscar', () => {
  const indice = indexar(['Arroz, tipo 1, cozido', 'Arroz, tipo 1, cru', 'Feijão, carioca, cozido'], (n) => n);

  it('filtra e respeita o limite', () => {
    expect(buscar(indice, 'arroz')).toEqual(['Arroz, tipo 1, cozido', 'Arroz, tipo 1, cru']);
    expect(buscar(indice, 'cozido', 1)).toHaveLength(1);
    expect(buscar(indice, '')).toEqual([]);
  });

  it('não trava com termo enorme', () => {
    expect(buscar(indice, 'a'.repeat(1_000_000))).toEqual([]);
  });
});

describe('ranking com a TACO real', async () => {
  const { default: taco } = await import('../data/taco.json');
  const indice = indexar(taco, (a) => a.nome);
  const nomes = (termo: string, n = 5) => buscar(indice, termo, n).map((a) => a.nome);

  it('critério da spec: "frango peito grelhado" acha "Frango, peito, sem pele, grelhado" em primeiro', () => {
    expect(nomes('frango peito grelhado')[0]).toBe('Frango, peito, sem pele, grelhado');
  });

  it('preparos prontos antes de crus', () => {
    const arroz = buscar(indice, 'arroz', 50).map((a) => a.nome);
    expect(arroz.indexOf('Arroz, tipo 1, cozido')).toBeLessThan(arroz.indexOf('Arroz, tipo 1, cru'));
    expect(nomes('feijao carioca')[0]).toBe('Feijão, carioca, cozido');
    const peito = buscar(indice, 'frango peito', 50).map((a) => a.nome);
    const primeiroCru = peito.findIndex((n) => /\bcru\b/.test(n));
    const ultimoPronto = Math.max(...peito.map((n, i) => (/grelhado|cozido|assado/.test(n) ? i : -1)));
    expect(ultimoPronto).toBeLessThan(primeiroCru);
  });

  it('quem digita "cru" vê os crus primeiro', () => {
    expect(nomes('arroz tipo 1 cru')[0]).toBe('Arroz, tipo 1, cru');
    expect(nomes('frango peito cru', 1)[0]).toMatch(/cru$/);
  });

  it('nome que começa pelo termo vem antes de nome que só o contém', () => {
    const ovo = nomes('ovo', 3);
    for (const n of ovo) expect(n.startsWith('Ovo')).toBe(true);
  });
});
