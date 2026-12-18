import { describe, expect, it } from 'vitest';
import { arredondar, formatarFixo, formatarGramas, formatarKcal, formatarNumero, lerDecimal } from './numeros';

// Intl usa espaço inseparável em alguns formatos; normalizamos para comparar.
const n = (s: string) => s.replace(/ | /g, ' ');

describe('lerDecimal', () => {
  it('aceita vírgula e ponto', () => {
    expect(lerDecimal('150')).toBe(150);
    expect(lerDecimal('1,5')).toBe(1.5);
    expect(lerDecimal(' 2.25 ')).toBe(2.25);
    expect(lerDecimal(',5')).toBe(0.5);
    expect(lerDecimal('0')).toBe(0);
  });

  it('rejeita entradas inválidas ou maliciosas', () => {
    const invalidas = ['', ' ', 'abc', '-1', '+1', '1,2,3', '1.000,5', 'NaN', 'Infinity', '1e3', '0x10', '1 2', '5,', '<b>1</b>', '9'.repeat(21)];
    for (const entrada of invalidas) expect(lerDecimal(entrada), entrada).toBeNull();
  });
});

describe('arredondar', () => {
  it('arredonda corretamente casos de ponto flutuante', () => {
    expect(arredondar(1.005, 2)).toBe(1.01);
    expect(arredondar(192.4999, 0)).toBe(192);
    expect(arredondar(0.1 + 0.2, 1)).toBe(0.3);
  });
});

describe('formatação pt-BR', () => {
  it('usa vírgula decimal e ponto de milhar', () => {
    expect(n(formatarNumero(1234.56, 1))).toBe('1.234,6');
    expect(formatarKcal(1999.6)).toBe('2.000');
    expect(formatarGramas(3.75)).toBe('3,8');
    expect(formatarGramas(42)).toBe('42');
    expect(formatarFixo(0.3, 2)).toBe('0,30');
  });
});
