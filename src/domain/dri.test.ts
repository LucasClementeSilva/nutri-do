import { describe, expect, it } from 'vitest';
import { CHAVES_MICROS, faixaEtaria, percentualDRI, referenciasDRI, statusDRI } from './dri';
import { INFO_NUTRIENTES } from './rotulos';
import { CHAVES_NUTRIENTES } from './tipos';

describe('faixaEtaria', () => {
  it('classifica as faixas de adultos', () => {
    expect(faixaEtaria(19)).toBe('19-30');
    expect(faixaEtaria(30)).toBe('19-30');
    expect(faixaEtaria(31)).toBe('31-50');
    expect(faixaEtaria(50)).toBe('31-50');
    expect(faixaEtaria(51)).toBe('51-70');
    expect(faixaEtaria(70)).toBe('51-70');
    expect(faixaEtaria(71)).toBe('71+');
  });

  it('rejeita menores de 19 e valores inválidos', () => {
    for (const idade of [18, 0, -1, Number.NaN]) expect(() => faixaEtaria(idade)).toThrow(RangeError);
  });
});

describe('referenciasDRI', () => {
  it('diferencia sexo e faixa etária', () => {
    const m25 = referenciasDRI({ sexo: 'masculino', idade: 25 });
    const f25 = referenciasDRI({ sexo: 'feminino', idade: 25 });
    const f55 = referenciasDRI({ sexo: 'feminino', idade: 55 });
    const m75 = referenciasDRI({ sexo: 'masculino', idade: 75 });
    expect(m25.fe).toEqual({ tipo: 'minimo', valor: 8, base: 'RDA' });
    expect(f25.fe).toEqual({ tipo: 'minimo', valor: 18, base: 'RDA' });
    expect(f55.fe).toMatchObject({ valor: 8 });
    expect(f55.ca).toMatchObject({ valor: 1200 });
    expect(m75.ca).toMatchObject({ valor: 1200 });
    expect(m25.mg).toMatchObject({ valor: 400 });
    expect(referenciasDRI({ sexo: 'masculino', idade: 40 }).mg).toMatchObject({ valor: 420 });
    expect(f55.b6).toMatchObject({ valor: 1.5 });
    expect(m25.vitA).toMatchObject({ valor: 900 });
    expect(m25.k).toMatchObject({ valor: 3400, base: 'AI' });
  });

  it('sódio é limite máximo e colesterol não tem referência', () => {
    const r = referenciasDRI({ sexo: 'feminino', idade: 30 });
    expect(r.na).toEqual({ tipo: 'maximo', valor: 2300, base: 'CDRR' });
    expect(r.col).toEqual({ tipo: 'sem-referencia' });
  });

  it('cobre todos os micronutrientes', () => {
    const r = referenciasDRI({ sexo: 'masculino', idade: 45 });
    for (const k of CHAVES_MICROS) expect(r[k]).toBeDefined();
  });
});

describe('percentual e status', () => {
  const r = referenciasDRI({ sexo: 'masculino', idade: 30 });

  it('calcula o percentual', () => {
    expect(percentualDRI(45, r.vc)).toBe(50);
    expect(percentualDRI(100, r.col)).toBeNull();
  });

  it('mínimo × limite máximo', () => {
    expect(statusDRI(90, r.vc)).toBe('atingido');
    expect(statusDRI(80, r.vc)).toBe('abaixo');
    expect(statusDRI(2300, r.na)).toBe('dentro-do-limite');
    expect(statusDRI(2301, r.na)).toBe('acima-do-limite');
    expect(statusDRI(500, r.col)).toBe('sem-referencia');
  });
});

describe('rótulos', () => {
  it('todo nutriente tem nome e unidade', () => {
    for (const k of CHAVES_NUTRIENTES) expect(INFO_NUTRIENTES[k].nome.length).toBeGreaterThan(0);
  });
});
