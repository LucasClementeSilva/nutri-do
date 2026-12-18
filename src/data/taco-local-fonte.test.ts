import { describe, expect, it } from 'vitest';
import { TacoLocalFonte } from './taco-local-fonte';

const fonte = new TacoLocalFonte();

describe('TacoLocalFonte', () => {
  it('obtém um alimento por id com nutrientes por 100 g', async () => {
    const arroz = await fonte.obter('3');
    expect(arroz).toMatchObject({ id: '3', origem: 'taco', nome: 'Arroz, tipo 1, cozido', unidade: 'g' });
    expect(arroz?.por100).toMatchObject({ kcal: 128, p: 2.5, c: 28.1, f: 0.2, col: null });
    expect(Object.keys(arroz?.por100 ?? {})).toHaveLength(21);
  });

  it('retorna undefined para id inexistente', async () => {
    expect(await fonte.obter('99999')).toBeUndefined();
    expect(await fonte.obter('__proto__')).toBeUndefined();
  });

  it('busca sem acentos e em qualquer ordem', async () => {
    const nomes = (await fonte.buscar('frango peito grelhado')).map((a) => a.nome);
    expect(nomes).toContain('Frango, peito, sem pele, grelhado');
    expect((await fonte.buscar('FEIJAO carioca')).map((a) => a.nome)).toContain('Feijão, carioca, cozido');
  });

  it('busca vazia não retorna nada', async () => {
    expect(await fonte.buscar('   ')).toEqual([]);
  });
});
