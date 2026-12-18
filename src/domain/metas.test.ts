import { describe, expect, it } from 'vitest';
import {
  avaliarDia, faixa, metaVigente, ordenarHistorico, resumirPeriodo, sequenciaAtual, sugerirMeta, tmbMifflin,
  type AvaliacaoDia,
} from './metas';
import { escalar, somar, nutrientesVazios } from './nutrientes';
import type { Meta, Perfil } from './tipos';

function meta(inicio: string, kcal: number, extra: Partial<Meta> = {}): Meta {
  return { id: inicio, inicio, kcal, toleranciaPct: 5, criadoEm: 1, atualizadoEm: 1, ...extra };
}

/** Totais com kcal e macros dados (100 g de um alimento "sob medida"). */
function totais(kcal: number, p = 0, c = 0, f = 0, extra: { fib?: number; na?: number } = {}) {
  return somar([escalar({ ...nutrientesVazios(), kcal, p, c, f, fib: extra.fib ?? 0, na: extra.na ?? 0 }, 100)]);
}

describe('metaVigente', () => {
  const metas = [meta('2026-12-10', 1800), meta('2026-11-01', 2000), meta('2026-12-01', 1900)];

  it('escolhe a de maior início ≤ data, independentemente da ordem', () => {
    expect(metaVigente(metas, '2026-10-31')).toBeUndefined();
    expect(metaVigente(metas, '2026-11-01')?.kcal).toBe(2000);
    expect(metaVigente(metas, '2026-11-30')?.kcal).toBe(2000);
    expect(metaVigente(metas, '2026-12-01')?.kcal).toBe(1900);
    expect(metaVigente(metas, '2026-12-09')?.kcal).toBe(1900);
    expect(metaVigente(metas, '2027-05-01')?.kcal).toBe(1800);
  });

  it('critério de aceite: trocar de 2.000 para 1.800 hoje mantém os dias anteriores em 2.000', () => {
    const hoje = '2026-12-14';
    const antes = [meta('2026-11-01', 2000)];
    const depois = [...antes, meta(hoje, 1800)];
    expect(metaVigente(depois, '2026-12-13')?.kcal).toBe(2000);
    expect(metaVigente(depois, hoje)?.kcal).toBe(1800);
    // Um dia passado com 2.000 kcal continua "na meta" depois da troca.
    const ontem = metaVigente(depois, '2026-12-13');
    expect(avaliarDia(totais(2000), ontem, true).kcal).toBe('na-meta');
  });

  it('histórico do mais recente para o mais antigo', () => {
    expect(ordenarHistorico(metas).map((m) => m.kcal)).toEqual([1800, 1900, 2000]);
  });
});

describe('faixa', () => {
  it('limites da tolerância contam como na meta', () => {
    expect(faixa(1900, 2000, 5)).toBe('na-meta');
    expect(faixa(2100, 2000, 5)).toBe('na-meta');
    expect(faixa(1899.9, 2000, 5)).toBe('abaixo');
    expect(faixa(2100.1, 2000, 5)).toBe('acima');
    expect(faixa(2000, 2000, 0)).toBe('na-meta');
  });
});

describe('avaliarDia', () => {
  const m = meta('2026-12-01', 2000, { proteinaG: 150, carboG: 200, gorduraG: 60, fibraMinG: 25, sodioMaxMg: 2300 });

  it('sem registros = sem dados; sem meta = sem meta', () => {
    expect(avaliarDia(totais(0), m, false)).toEqual({ kcal: 'sem-dados', macros: {}, naMeta: false });
    expect(avaliarDia(totais(1500), undefined, true).kcal).toBe('sem-meta');
  });

  it('na meta só quando kcal e todos os macros definidos estão na tolerância', () => {
    const ok = avaliarDia(totais(2050, 148, 205, 61, { fib: 30, na: 2000 }), m, true);
    expect(ok).toEqual({
      kcal: 'na-meta', macros: { proteina: 'na-meta', carbo: 'na-meta', gordura: 'na-meta' },
      naMeta: true, fibraAtingida: true, sodioDentro: true,
    });
    const proteinaBaixa = avaliarDia(totais(2000, 120, 230, 60), m, true);
    expect(proteinaBaixa.kcal).toBe('na-meta');
    expect(proteinaBaixa.macros.proteina).toBe('abaixo');
    expect(proteinaBaixa.naMeta).toBe(false);
  });

  it('fibra e sódio são indicadores à parte e não tiram o dia da meta', () => {
    const a = avaliarDia(totais(2000, 150, 200, 60, { fib: 5, na: 5000 }), m, true);
    expect(a.naMeta).toBe(true);
    expect(a.fibraAtingida).toBe(false);
    expect(a.sodioDentro).toBe(false);
  });

  it('meta só com kcal: macros ignorados', () => {
    const a = avaliarDia(totais(1950, 10, 10, 10), meta('2026-12-01', 2000), true);
    expect(a).toEqual({ kcal: 'na-meta', macros: {}, naMeta: true });
  });

  it('acima da meta', () => {
    expect(avaliarDia(totais(2500), meta('2026-12-01', 2000), true).kcal).toBe('acima');
  });
});

describe('sequenciaAtual', () => {
  const na = { naMeta: true } as AvaliacaoDia;
  const fora = { naMeta: false } as AvaliacaoDia;
  const hoje = '2026-12-14';

  it('conta para trás a partir de ontem; hoje soma se já estiver na meta', () => {
    const mapa = new Map([['2026-12-11', na], ['2026-12-12', na], ['2026-12-13', na], [hoje, na]]);
    expect(sequenciaAtual(mapa, hoje)).toBe(4);
  });

  it('hoje ainda fora da meta não quebra a sequência', () => {
    const mapa = new Map([['2026-12-12', na], ['2026-12-13', na], [hoje, fora]]);
    expect(sequenciaAtual(mapa, hoje)).toBe(2);
  });

  it('dia sem dados (ausente) ou fora da meta quebra a sequência', () => {
    const semDados = new Map([['2026-12-10', na], ['2026-12-11', na], ['2026-12-13', na]]);
    expect(sequenciaAtual(semDados, hoje)).toBe(1);
    const comFora = new Map([['2026-12-12', na], ['2026-12-13', fora]]);
    expect(sequenciaAtual(comFora, hoje)).toBe(0);
    expect(sequenciaAtual(new Map(), hoje)).toBe(0);
  });
});

describe('resumirPeriodo', () => {
  it('média só dos dias com dados e contagem de dias na meta', () => {
    const av = (kcal: AvaliacaoDia['kcal'], naMeta: boolean): AvaliacaoDia => ({ kcal, macros: {}, naMeta });
    const r = resumirPeriodo([
      { data: '2026-12-12', kcal: 0, avaliacao: av('sem-dados', false) },
      { data: '2026-12-13', kcal: 1800, avaliacao: av('abaixo', false) },
      { data: '2026-12-14', kcal: 2000, avaliacao: av('na-meta', true) },
    ]);
    expect(r).toEqual({ mediaKcal: 1900, diasComDados: 2, diasNaMeta: 1, totalDias: 3 });
    expect(resumirPeriodo([]).mediaKcal).toBeNull();
  });
});

describe('sugerirMeta', () => {
  const homem: Perfil = {
    sexo: 'masculino', idade: 30, pesoKg: 80, alturaCm: 180, nivelAtividade: 'moderado', objetivo: 'manter', proteinaGPorKg: 1.8,
  };

  it('Mifflin-St Jeor', () => {
    expect(tmbMifflin(homem)).toBe(1780);
    expect(tmbMifflin({ ...homem, sexo: 'feminino' })).toBe(1614);
  });

  it('manter: TMB × fator; proteína g/kg; gordura 0,8 g/kg; carbo completa', () => {
    const s = sugerirMeta(homem);
    expect(s).toMatchObject({ tmb: 1780, gastoTotal: 2759, kcal: 2760, proteinaG: 144, gorduraG: 64, carboG: 402, avisos: [] });
    expect(s.proteinaG * 4 + s.carboG * 4 + s.gorduraG * 9).toBeCloseTo(s.kcal, -1);
    expect(s.fibraMinG).toBe(39);
    expect(s.sodioMaxMg).toBe(2300);
  });

  it('perder −20% e ganhar +10%', () => {
    expect(sugerirMeta({ ...homem, objetivo: 'perder' }).kcal).toBe(2210);
    expect(sugerirMeta({ ...homem, objetivo: 'ganhar' }).kcal).toBe(3030);
  });

  it('nunca sugere abaixo da TMB', () => {
    const s = sugerirMeta({
      sexo: 'feminino', idade: 40, pesoKg: 60, alturaCm: 165, nivelAtividade: 'sedentario', objetivo: 'perder', proteinaGPorKg: 1.6,
    });
    expect(s.tmb).toBe(1270);
    expect(s.kcal).toBe(1270);
    expect(s.avisos).toContain('piso-tmb');
  });

  it('zera o carboidrato (com aviso) se proteína e gordura já passam da meta', () => {
    const s = sugerirMeta({ ...homem, pesoKg: 150, alturaCm: 150, idade: 90, nivelAtividade: 'sedentario', objetivo: 'perder', proteinaGPorKg: 3.5 });
    expect(s.carboG).toBe(0);
    expect(s.avisos).toContain('carbo-zerado');
  });
});
