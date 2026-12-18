import { describe, expect, it } from 'vitest';
import { mapaAvaliacoes, montarSerie } from './acompanhamento';
import { ultimosDias } from './datas';
import { sequenciaAtual, resumirPeriodo } from './metas';
import { metaValida, registroValido } from './testes/fabricas';

const reg = (data: string, quantidade: number, extra = {}) =>
  registroValido({ id: crypto.randomUUID(), data, quantidade, ...extra });

describe('montarSerie', () => {
  it('usa a meta vigente de cada dia (troca no meio do período)', () => {
    const metas = [metaValida({ inicio: '2026-12-01', kcal: 2000, proteinaG: undefined }), metaValida({ id: '22222222-3333-4444-8555-666666666666', inicio: '2026-12-13', kcal: 1800, proteinaG: undefined })];
    // Arroz: 128 kcal/100 g. 1.562,5 g = 2.000 kcal; 1.406,25 g = 1.800 kcal.
    const registros = [reg('2026-12-12', 1562.5), reg('2026-12-13', 1562.5), reg('2026-12-14', 1406.25), reg('2026-12-14', 50, { excluidoEm: 1 })];
    const serie = montarSerie(registros, metas, ultimosDias('2026-12-14', 4));

    expect(serie.map((p) => [p.data, Math.round(p.kcal), p.metaKcal, p.avaliacao.kcal])).toEqual([
      ['2026-12-11', 0, 2000, 'sem-dados'],
      ['2026-12-12', 2000, 2000, 'na-meta'],
      ['2026-12-13', 2000, 1800, 'acima'],
      ['2026-12-14', 1800, 1800, 'na-meta'],
    ]);
    expect(sequenciaAtual(mapaAvaliacoes(serie), '2026-12-14')).toBe(1);
    expect(resumirPeriodo(serie)).toMatchObject({ diasComDados: 3, diasNaMeta: 2, totalDias: 4 });
  });

  it('sem meta e kcal incompleto', () => {
    const semKcal = { ...registroValido().por100, kcal: null };
    const serie = montarSerie([reg('2026-12-14', 100, { por100: semKcal })], [], ['2026-12-14']);
    expect(serie[0]).toMatchObject({ metaKcal: null, incompleto: true, avaliacao: { kcal: 'sem-meta' } });
  });
});
