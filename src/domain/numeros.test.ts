import { describe, expect, it } from 'vitest';
import { lerDecimal } from './numeros';

describe('lerDecimal', () => {
  it('aceita vírgula e ponto', () => {
    expect(lerDecimal('150')).toBe(150);
    expect(lerDecimal('1,5')).toBe(1.5);
    expect(lerDecimal(' 2.25 ')).toBe(2.25);
  });

  it('rejeita entradas inválidas', () => {
    for (const entrada of ['', 'abc', '-1', '1,2,3', 'NaN', 'Infinity', '1e3']) {
      expect(lerDecimal(entrada)).toBeNull();
    }
  });
});
