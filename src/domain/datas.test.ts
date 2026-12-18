import { describe, expect, it } from 'vitest';
import {
  dataLocal, diferencaDias, ehDataValida, formatarDataCompleta, formatarDataCurta, formatarDataLonga,
  hoje, intervalo, rotuloDia, somarDias, ultimosDias,
} from './datas';

describe('dataLocal / hoje', () => {
  it('usa o fuso local, não UTC', () => {
    // 23h30 do dia 14 no horário local: toISOString daria o dia 15 em fusos a oeste de UTC.
    const noite = new Date(2026, 11, 14, 23, 30);
    expect(dataLocal(noite)).toBe('2026-12-14');
    // Prova de que o teste roda num fuso a oeste de UTC (onde toISOString erraria o dia).
    expect(noite.toJSON().slice(0, 10)).toBe('2026-12-15');
    expect(hoje(new Date(2026, 0, 1, 0, 0))).toBe('2026-01-01');
  });
});

describe('ehDataValida', () => {
  it('aceita datas reais', () => {
    for (const d of ['2026-12-14', '2024-02-29', '2000-02-29', '1999-12-31']) expect(ehDataValida(d), d).toBe(true);
  });

  it('rejeita formato errado, dias inexistentes e tipos estranhos', () => {
    const invalidas: unknown[] = ['2026-02-29', '2100-02-29', '2026-13-01', '2026-00-10', '2026-04-31', '2026-1-1',
      '14/12/2026', '2026-12-14T00:00', ' 2026-12-14', '', null, 20261214, {}, '1800-01-01'];
    for (const d of invalidas) expect(ehDataValida(d), String(d)).toBe(false);
  });
});

describe('somarDias / diferencaDias / intervalo', () => {
  it('atravessa meses, anos e anos bissextos', () => {
    expect(somarDias('2026-12-31', 1)).toBe('2027-01-01');
    expect(somarDias('2024-03-01', -1)).toBe('2024-02-29');
    expect(somarDias('2026-12-14', -30)).toBe('2026-11-14');
    expect(diferencaDias('2026-12-01', '2026-12-14')).toBe(13);
    expect(diferencaDias('2026-12-14', '2026-12-01')).toBe(-13);
  });

  it('não é afetado por horário de verão (ex.: 2018-11-04 em São Paulo)', () => {
    expect(somarDias('2018-11-03', 1)).toBe('2018-11-04');
    expect(somarDias('2018-11-04', 1)).toBe('2018-11-05');
    expect(diferencaDias('2018-11-01', '2018-11-10')).toBe(9);
  });

  it('gera intervalos inclusivos', () => {
    expect(intervalo('2026-12-30', '2027-01-02')).toEqual(['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02']);
    expect(intervalo('2026-12-14', '2026-12-13')).toEqual([]);
    expect(ultimosDias('2026-12-14', 7)).toHaveLength(7);
    expect(ultimosDias('2026-12-14', 7)[0]).toBe('2026-12-08');
  });

  it('lança erro em data mal formatada', () => {
    expect(() => somarDias('14/12/2026', 1)).toThrow(RangeError);
  });
});

describe('formatação', () => {
  it('formata em pt-BR', () => {
    expect(formatarDataCurta('2026-12-14')).toBe('14/12');
    expect(formatarDataCompleta('2026-12-14')).toBe('14/12/2026');
    expect(formatarDataLonga('2026-12-14')).toBe('segunda-feira, 14 de dezembro');
  });

  it('rótulos relativos', () => {
    expect(rotuloDia('2026-12-14', '2026-12-14')).toBe('Hoje');
    expect(rotuloDia('2026-12-13', '2026-12-14')).toBe('Ontem');
    expect(rotuloDia('2026-12-15', '2026-12-14')).toBe('Amanhã');
    expect(rotuloDia('2026-12-10', '2026-12-14')).toBe('quinta-feira, 10 de dezembro');
  });
});
