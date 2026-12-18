import { describe, expect, it } from 'vitest';
import { converter, lerCsv, lerValor, normalizarNome, paraObjetos, serializar, MAPA_NUTRIENTES } from './build-taco.mjs';

const CABECALHO_NUTRIENTES = ['foodId', ...MAPA_NUTRIENTES.map(([, coluna]) => coluna)].join(',');
const linhaNutrientes = (id, valores = {}) =>
  [id, ...MAPA_NUTRIENTES.map(([chave]) => (chave in valores ? valores[chave] : '1'))].join(',');

function montar(foodCsv, categoriesCsv, nutrientsCsv) {
  return converter({
    food: paraObjetos(lerCsv(foodCsv), 'food.csv'),
    categories: paraObjetos(lerCsv(categoriesCsv), 'categories.csv'),
    nutrients: paraObjetos(lerCsv(nutrientsCsv), 'nutrients.csv'),
  });
}

describe('lerCsv', () => {
  it('lida com aspas, vírgulas, aspas duplicadas e CRLF', () => {
    const csv = 'id,name\r\n1,"Arroz, tipo 1, cozido"\r\n2,"Doce ""caseiro"""\r\n3,simples';
    expect(lerCsv(csv)).toEqual([
      ['id', 'name'],
      ['1', 'Arroz, tipo 1, cozido'],
      ['2', 'Doce "caseiro"'],
      ['3', 'simples'],
    ]);
  });

  it('rejeita aspas não fechadas', () => {
    expect(() => lerCsv('id,name\n1,"aberto')).toThrow(/aspas/);
  });
});

describe('lerValor', () => {
  it('vazio ou espaço vira null; zero continua zero', () => {
    expect(lerValor('', 'x')).toBeNull();
    expect(lerValor(' ', 'x')).toBeNull();
    expect(lerValor('0', 'x')).toBe(0);
    expect(lerValor('0.00', 'x')).toBe(0);
    expect(lerValor('12.5', 'x')).toBe(12.5);
  });

  it('rejeita texto, negativos e marcadores não tratados', () => {
    for (const v of ['Tr', 'NA', '*', '-1', '1,5', 'abc']) expect(() => lerValor(v, 'x')).toThrow();
  });
});

describe('normalizarNome', () => {
  it('remove espaços nas pontas e duplicados', () => {
    expect(normalizarNome(' Coco,  verde, cru ')).toBe('Coco, verde, cru');
  });
});

describe('converter', () => {
  const categorias = 'id,name\n1,Cereais e derivados';

  it('monta o alimento com chaves curtas e nulls', () => {
    const [a] = montar(
      'id,categoryId,name\n1,1,"Arroz, tipo 1, cozido"',
      categorias,
      `${CABECALHO_NUTRIENTES}\n${linhaNutrientes(1, { kcal: '128', vitA: ' ', vc: '' })}`,
    );
    expect(a).toMatchObject({ id: 1, nome: 'Arroz, tipo 1, cozido', categoria: 'Cereais e derivados', kcal: 128, vitA: null, vc: null, p: 1 });
    expect(Object.keys(a)).toEqual(['id', 'nome', 'categoria', ...MAPA_NUTRIENTES.map(([k]) => k)]);
  });

  it('ordena por id e gera saída determinística', () => {
    const alimentos = montar(
      'id,categoryId,name\n2,1,B\n1,1,A',
      categorias,
      `${CABECALHO_NUTRIENTES}\n${linhaNutrientes(2)}\n${linhaNutrientes(1)}`,
    );
    expect(alimentos.map((a) => a.id)).toEqual([1, 2]);
    expect(serializar(alimentos)).toBe(serializar([...alimentos]));
    expect(serializar(alimentos).split('\n')).toHaveLength(5);
  });

  it('falha com categoria inexistente, alimento sem nutrientes, id repetido ou valor implausível', () => {
    const nut = `${CABECALHO_NUTRIENTES}\n${linhaNutrientes(1)}`;
    expect(() => montar('id,categoryId,name\n1,9,A', categorias, nut)).toThrow(/categoria/);
    expect(() => montar('id,categoryId,name\n1,1,A\n2,1,B', categorias, nut)).toThrow(/sem linha/);
    expect(() => montar('id,categoryId,name\n1,1,A\n1,1,B', categorias, nut)).toThrow(/repetido/);
    expect(() => montar('id,categoryId,name\n1,1,A', categorias, `${CABECALHO_NUTRIENTES}\n${linhaNutrientes(1, { kcal: '5000' })}`)).toThrow(/teto/);
  });
});
