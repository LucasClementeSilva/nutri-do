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
