import { describe, expect, it } from 'vitest';
import { sugerirRefeicao } from './refeicoes';
import { recentesEFrequentes } from './atalhos';
import { registroValido } from './testes/fabricas';

const as = (h: number, m = 0) => new Date(2026, 11, 14, h, m);

describe('sugerirRefeicao', () => {
  it('segue as faixas de horário', () => {
    expect(sugerirRefeicao(as(4, 59))).toBe('Ceia');
    expect(sugerirRefeicao(as(5))).toBe('Café da manhã');
    expect(sugerirRefeicao(as(10, 29))).toBe('Café da manhã');
    expect(sugerirRefeicao(as(10, 30))).toBe('Almoço');
    expect(sugerirRefeicao(as(14, 59))).toBe('Almoço');
    expect(sugerirRefeicao(as(15))).toBe('Lanche');
    expect(sugerirRefeicao(as(18, 30))).toBe('Jantar');
    expect(sugerirRefeicao(as(21, 59))).toBe('Jantar');
    expect(sugerirRefeicao(as(22))).toBe('Ceia');
  });
});

describe('recentesEFrequentes', () => {
  const r = (alimentoId: string, criadoEm: number, quantidade = 100, excluidoEm?: number) =>
    registroValido({ id: crypto.randomUUID(), alimentoId, nome: `Alimento ${alimentoId}`, criadoEm, quantidade, ...(excluidoEm ? { excluidoEm } : {}) });

  it('recentes por último uso, frequentes por contagem, com a última quantidade', () => {
    const lista = [r('1', 10, 50), r('2', 20), r('1', 30, 80), r('3', 40), r('1', 5), r('2', 15)];
    const { recentes, frequentes } = recentesEFrequentes(lista);
    expect(recentes.map((a) => a.alimentoId)).toEqual(['3', '1', '2']);
    expect(frequentes.map((a) => [a.alimentoId, a.vezes])).toEqual([['1', 3], ['2', 2]]);
    expect(recentes.find((a) => a.alimentoId === '1')?.ultimaQuantidade).toBe(80);
  });

  it('ignora excluídos e respeita o limite', () => {
    const lista = [r('9', 100, 100, 101), ...Array.from({ length: 12 }, (_, i) => r(String(i + 10), i))];
    const { recentes } = recentesEFrequentes(lista, 8);
    expect(recentes).toHaveLength(8);
    expect(recentes.some((a) => a.alimentoId === '9')).toBe(false);
  });
});

describe('agruparPorRefeicao', () => {
  it('mantém a ordem das refeições e inclui as vazias', async () => {
    const { agruparPorRefeicao } = await import('./refeicoes');
    const grupos = agruparPorRefeicao([{ refeicao: 'Jantar' as const, n: 1 }, { refeicao: 'Café da manhã' as const, n: 2 }, { refeicao: 'Jantar' as const, n: 3 }]);
    expect(grupos.map(([r, itens]) => [r, itens.map((i) => i.n)])).toEqual([
      ['Café da manhã', [2]], ['Almoço', []], ['Lanche', []], ['Jantar', [1, 3]], ['Ceia', []],
    ]);
  });
});
