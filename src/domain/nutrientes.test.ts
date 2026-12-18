import { describe, expect, it } from 'vitest';
import { escalar, kcalDosMacros, nutrientesVazios, somar, totaisDe } from './nutrientes';
import type { Nutrientes, Registro } from './tipos';

/** Arroz, tipo 1, cozido (TACO 3), por 100 g. */
const ARROZ: Nutrientes = {
  ...nutrientesVazios(),
  kcal: 128, p: 2.5, c: 28.1, f: 0.2, fib: 1.6, na: 1, k: 15, ca: 4, mg: 2, pho: 18, fe: 0.1, zn: 0.5,
  cu: 0.02, mn: 0.3, b1: 0, b2: 0, b3: 0, b6: 0,
};
/** Feijão, carioca, cozido (TACO 561), por 100 g (vitamina C 0, vitamina A null). */
const FEIJAO: Nutrientes = { ...ARROZ, kcal: 76, p: 4.8, c: 13.6, f: 0.5, fib: 8.5, vc: 0, vitA: null };

function registro(por100: Nutrientes, quantidade: number, extra: Partial<Registro> = {}): Registro {
  return {
    id: crypto.randomUUID(), data: '2026-12-14', refeicao: 'Almoço', alimentoId: '3', origem: 'taco',
    nome: 'x', unidade: 'g', quantidade, por100, criadoEm: 1, atualizadoEm: 1, ...extra,
  };
}

describe('escalar', () => {
  it('critério de aceite: 150 g de arroz tipo 1 cozido = TACO × 1,5', () => {
    const r = escalar(ARROZ, 150);
    expect(r.kcal).toBeCloseTo(192, 10);
    expect(r.p).toBeCloseTo(3.75, 10);
    expect(r.c).toBeCloseTo(42.15, 10);
    expect(r.f).toBeCloseTo(0.3, 10);
    expect(r.fib).toBeCloseTo(2.4, 10);
  });

  it('mantém null (não analisado) e zero (traço) distintos', () => {
    const r = escalar(ARROZ, 200);
    expect(r.col).toBeNull();
    expect(r.vc).toBeNull();
    expect(r.b1).toBe(0);
  });

  it('quantidade zero dá zero, não null', () => {
    expect(escalar(ARROZ, 0).kcal).toBe(0);
  });
});

describe('somar', () => {
  it('soma e marca totais incompletos quando algum item tem null', () => {
    const t = somar([escalar(ARROZ, 150), escalar(FEIJAO, 100)]);
    expect(t.valores.kcal).toBeCloseTo(268, 10);
    expect(t.valores.p).toBeCloseTo(8.55, 10);
    expect(t.incompletos.kcal).toBe(false);
    // vitamina C: arroz null + feijão 0 → total 0, mas subestimado
    expect(t.valores.vc).toBe(0);
    expect(t.incompletos.vc).toBe(true);
    // vitamina A: null nos dois
    expect(t.incompletos.vitA).toBe(true);
  });

  it('lista vazia: zeros e nada incompleto', () => {
    const t = somar([]);
    expect(t.valores.kcal).toBe(0);
    expect(Object.values(t.incompletos).some(Boolean)).toBe(false);
  });
});

describe('totaisDe', () => {
  it('ignora registros excluídos logicamente', () => {
    const t = totaisDe([registro(ARROZ, 100), registro(ARROZ, 100, { excluidoEm: 5 }), registro(ARROZ, 50, { excluidoEm: null })]);
    expect(t.valores.kcal).toBeCloseTo(192, 10);
  });
});

describe('kcalDosMacros', () => {
  it('usa os fatores de Atwater', () => {
    expect(kcalDosMacros(100, 200, 50)).toBe(1650);
  });
});
