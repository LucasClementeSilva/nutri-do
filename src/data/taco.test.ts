import { describe, expect, it } from 'vitest';
import taco from './taco.json';
import { CHAVES_NUTRIENTES } from '../domain/tipos';

type Item = (typeof taco)[number];
const porId = new Map<number, Item>(taco.map((a) => [a.id, a]));
const alimento = (id: number) => {
  const a = porId.get(id);
  if (!a) throw new Error(`alimento ${id} ausente`);
  return a;
};

describe('taco.json: integridade', () => {
  it('tem os 597 alimentos da TACO 4ª ed., com ids únicos e em ordem', () => {
    expect(taco).toHaveLength(597);
    expect(porId.size).toBe(597);
    expect(taco.map((a) => a.id)).toEqual([...taco.map((a) => a.id)].sort((x, y) => x - y));
  });

  it('todo alimento tem nome, categoria e todas as chaves de nutrientes (número ≥ 0 ou null)', () => {
    for (const a of taco) {
      expect(a.nome.length).toBeGreaterThan(0);
      expect(a.nome.length).toBeLessThanOrEqual(120);
      expect(a.nome).toBe(a.nome.trim());
      expect(a.categoria.length).toBeGreaterThan(0);
      for (const chave of CHAVES_NUTRIENTES) {
        expect(a).toHaveProperty(chave);
        const v = (a as Record<string, unknown>)[chave];
        if (v !== null) {
          expect(typeof v).toBe('number');
          expect(Number.isFinite(v)).toBe(true);
          expect(v as number).toBeGreaterThanOrEqual(0);
        }
      }
    }
  });

  it('tem as 15 categorias da TACO', () => {
    expect(new Set(taco.map((a) => a.categoria)).size).toBe(15);
  });
});

// Valores conferidos com a planilha original da TACO 4ª ed. (Unicamp, 2011),
// arredondados como na tabela publicada. Ver data/taco-csv/ORIGEM.md.
describe('taco.json: conferência com a tabela', () => {
  it('Arroz, tipo 1, cozido (3)', () => {
    expect(alimento(3)).toMatchObject({
      nome: 'Arroz, tipo 1, cozido',
      categoria: 'Cereais e derivados',
      kcal: 128, p: 2.5, c: 28.1, f: 0.2, fib: 1.6,
      ca: 4, mg: 2, pho: 18, fe: 0.1, na: 1, k: 15, cu: 0.02, zn: 0.5, mn: 0.3,
    });
  });

  it('Feijão, carioca, cozido (561)', () => {
    expect(alimento(561)).toMatchObject({ kcal: 76, p: 4.8, c: 13.6, f: 0.5, fib: 8.5, fe: 1.3, k: 255, ca: 27 });
  });

  it('Frango, peito, sem pele, grelhado (410)', () => {
    expect(alimento(410)).toMatchObject({ kcal: 159, p: 32, c: 0, f: 2.5, col: 89, na: 50, b3: 24.83 });
  });

  it('Ovo, de galinha, inteiro, cozido/10minutos (488)', () => {
    expect(alimento(488)).toMatchObject({ kcal: 146, p: 13.3, c: 0.6, f: 9.5, col: 397, na: 146, fe: 1.5 });
  });

  it('Couve, manteiga, refogada (116): vitamina A em µg RAE e vitamina C', () => {
    expect(alimento(116)).toMatchObject({ nome: 'Couve, manteiga, refogada', kcal: 90, ca: 177, vitA: 192, vc: 76.9 });
  });

  it('Banana, prata, crua (182) e Laranja, pêra, crua (214)', () => {
    expect(alimento(182)).toMatchObject({ kcal: 98, c: 26, k: 358, vc: 21.6 });
    expect(alimento(214)).toMatchObject({ kcal: 37, c: 8.9, vc: 53.7 });
  });
});

describe('taco.json: valores especiais', () => {
  it('"Tr" (traço) vira 0', () => {
    // Arroz tipo 1 cozido: tiamina, riboflavina, piridoxina e niacina são "Tr" na TACO.
    expect(alimento(3)).toMatchObject({ b1: 0, b2: 0, b6: 0, b3: 0 });
  });

  it('"NA" vira null, nunca 0', () => {
    // Arroz: colesterol "NA". Azeite: proteína e carboidrato "NA".
    expect(alimento(3).col).toBeNull();
    expect(alimento(260)).toMatchObject({ kcal: 884, f: 100, p: null, c: null });
  });

  it('"*" (amostras em reavaliação) vira null: leite integral sem energia nem macros', () => {
    expect(alimento(458)).toMatchObject({ nome: 'Leite, de vaca, integral', kcal: null, p: null, c: null, f: null, ca: 123 });
  });

  it('nomes com espaços extras na origem são normalizados', () => {
    expect(alimento(591).nome).toBe('Coco, verde, cru');
    expect(alimento(315).nome).toBe('Salmão, filé, com pele, fresco, grelhado');
  });
});
