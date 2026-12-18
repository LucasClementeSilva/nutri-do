import { describe, expect, it } from 'vitest';
import { rotuloParaPor100 } from './rotulo';

describe('rotuloParaPor100', () => {
  it('converte uma porção de 30 g para 100 g e deixa ausentes como null', () => {
    const r = rotuloParaPor100({ kcal: 120, p: 24, c: 3, f: 1.5, na: 45 }, 30);
    expect(r.kcal).toBeCloseTo(400, 10);
    expect(r.p).toBeCloseTo(80, 10);
    expect(r.na).toBeCloseTo(150, 10);
    expect(r.fib).toBeNull();
    expect(r.vc).toBeNull();
  });

  it('zero informado continua zero', () => {
    expect(rotuloParaPor100({ kcal: 0 }, 200).kcal).toBe(0);
  });

  it('rejeita porção de referência inválida', () => {
    for (const base of [0, -1, Number.NaN]) expect(() => rotuloParaPor100({}, base)).toThrow(RangeError);
  });
});
