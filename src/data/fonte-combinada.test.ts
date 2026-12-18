import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { NutridoDB } from './db';
import { DexieAlimentosPropriosRepo } from './dexie-repos';
import { FonteCombinada } from './fonte-combinada';
import { TacoLocalFonte } from './taco-local-fonte';
import { alimentoValido } from '../domain/testes/fabricas';

let db: NutridoDB;
let fonte: FonteCombinada;
let repo: DexieAlimentosPropriosRepo;

beforeEach(async () => {
  db = new NutridoDB(`teste-${crypto.randomUUID()}`);
  repo = new DexieAlimentosPropriosRepo(db);
  fonte = new FonteCombinada(repo, new TacoLocalFonte());
});

afterEach(async () => {
  await db.delete();
});

describe('FonteCombinada', () => {
  it('alimentos próprios aparecem primeiro na busca', async () => {
    const { id: _i, criadoEm: _c, atualizadoEm: _a, ...novo } = alimentoValido();
    const meu = await repo.adicionar({ ...novo, nome: 'Arroz integral da marca X' });
    const resultado = await fonte.buscar('arroz integral');
    expect(resultado[0]).toMatchObject({ id: meu.id, origem: 'proprio', categoria: 'Meus alimentos' });
    expect(resultado[1]?.origem).toBe('taco');
    expect(await fonte.obter(meu.id)).toMatchObject({ nome: 'Arroz integral da marca X' });
    expect(await fonte.obter('3')).toMatchObject({ nome: 'Arroz, tipo 1, cozido' });
  });
});
