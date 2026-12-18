import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { NutridoDB } from './db';
import { criarRepositorios, ErroNaoEncontrado, limparExcluidos, type Ambiente, type Repositorios } from './dexie-repos';
import { ErroValidacao } from '../domain/validacao';
import { alimentoValido, novoRegistroValido, perfilValido } from '../domain/testes/fabricas';
import type { NovoRegistro } from './repos';

let db: NutridoDB;
let repos: Repositorios;
let relogio: number;
let contador: number;

const amb: Ambiente = {
  agora: () => relogio,
  novoId: () => `00000000-0000-4000-8000-${String(++contador).padStart(12, '0')}`,
};

const novo = (extra: Partial<NovoRegistro> = {}) => ({ ...(novoRegistroValido() as NovoRegistro), ...extra });
const { id: _i, criadoEm: _c, atualizadoEm: _a, ...novoAlimento } = alimentoValido();

beforeEach(async () => {
  relogio = 1_765_000_000_000;
  contador = 0;
  db = new NutridoDB(`teste-${crypto.randomUUID()}`);
  await db.open();
  repos = criarRepositorios(db, amb);
});

afterEach(async () => {
  await db.delete();
});

describe('RegistrosRepo', () => {
  it('adiciona com id e carimbos, e lista por data na ordem de criação', async () => {
    const a = await repos.registros.adicionar(novo({ refeicao: 'Café da manhã' }));
    relogio += 1000;
    await repos.registros.adicionar(novo({ quantidade: 80 }));
    await repos.registros.adicionar(novo({ data: '2026-12-15' }));
    expect(a).toMatchObject({ id: '00000000-0000-4000-8000-000000000001', criadoEm: relogio - 1000, atualizadoEm: relogio - 1000 });
    const dia = await repos.registros.listarPorData('2026-12-14');
    expect(dia.map((r) => r.quantidade)).toEqual([150, 80]);
  });

  it('valida antes de gravar e não grava nada se inválido', async () => {
    await expect(repos.registros.adicionar(novo({ quantidade: -5 }))).rejects.toBeInstanceOf(ErroValidacao);
    await expect(repos.registros.adicionar(novo({ nome: '<script>x</script>' }))).rejects.toBeInstanceOf(ErroValidacao);
    await expect(repos.registros.adicionar({ ...novo(), id: 'injetado' } as NovoRegistro)).rejects.toBeInstanceOf(ErroValidacao);
    expect(await db.registros.count()).toBe(0);
    await expect(repos.registros.listarPorData('ontem')).rejects.toBeInstanceOf(ErroValidacao);
  });

  it('atualiza quantidade e refeição (mover), com atualizadoEm', async () => {
    const r = await repos.registros.adicionar(novo());
    relogio += 5000;
    await repos.registros.atualizar(r.id, { quantidade: 200, refeicao: 'Jantar' });
    const [depois] = await repos.registros.listarPorData('2026-12-14');
    expect(depois).toMatchObject({ quantidade: 200, refeicao: 'Jantar', atualizadoEm: relogio, criadoEm: r.criadoEm });
    await expect(repos.registros.atualizar(r.id, { quantidade: 0 })).rejects.toBeInstanceOf(ErroValidacao);
    await expect(repos.registros.atualizar(r.id, { nome: 'x' } as never)).rejects.toBeInstanceOf(ErroValidacao);
  });

  it('exclui logicamente (some das listas) e restaura (desfazer)', async () => {
    const r = await repos.registros.adicionar(novo());
    await repos.registros.excluir(r.id);
    expect(await repos.registros.listarPorData('2026-12-14')).toEqual([]);
    expect((await db.registros.get(r.id))?.excluidoEm).toBe(relogio);
    await expect(repos.registros.atualizar(r.id, { quantidade: 10 })).rejects.toBeInstanceOf(ErroNaoEncontrado);

    await repos.registros.restaurar(r.id);
    const [restaurado] = await repos.registros.listarPorData('2026-12-14');
    expect(restaurado?.id).toBe(r.id);
    expect(restaurado).not.toHaveProperty('excluidoEm');
  });

  it('lista intervalo ordenado por data', async () => {
    await repos.registros.adicionar(novo({ data: '2026-12-16' }));
    await repos.registros.adicionar(novo({ data: '2026-12-10' }));
    await repos.registros.adicionar(novo({ data: '2026-12-14' }));
    await repos.registros.adicionar(novo({ data: '2026-12-20' }));
    const lista = await repos.registros.listarIntervalo('2026-12-10', '2026-12-16');
    expect(lista.map((r) => r.data)).toEqual(['2026-12-10', '2026-12-14', '2026-12-16']);
  });

  it('repete a refeição de ontem com novos ids, sem os excluídos', async () => {
    await repos.registros.adicionar(novo({ data: '2026-12-13', refeicao: 'Almoço' }));
    const apagado = await repos.registros.adicionar(novo({ data: '2026-12-13', refeicao: 'Almoço', quantidade: 99 }));
    await repos.registros.adicionar(novo({ data: '2026-12-13', refeicao: 'Jantar' }));
    await repos.registros.excluir(apagado.id);

    const n = await repos.registros.copiarRefeicao('2026-12-13', '2026-12-14', 'Almoço');
    expect(n).toBe(1);
    const hoje = await repos.registros.listarPorData('2026-12-14');
    expect(hoje).toHaveLength(1);
    expect(hoje[0]).toMatchObject({ refeicao: 'Almoço', quantidade: 150, data: '2026-12-14' });
    expect(hoje[0]?.id).not.toBe(apagado.id);
  });
});

describe('MetasRepo', () => {
  it('salva e lista por início; mesmo início substitui (mantém id e criadoEm)', async () => {
    const a = await repos.metas.salvar({ inicio: '2026-12-01', kcal: 2000, toleranciaPct: 5, proteinaG: 150 });
    await repos.metas.salvar({ inicio: '2026-11-01', kcal: 2200, toleranciaPct: 5 });
    relogio += 1000;
    const b = await repos.metas.salvar({ inicio: '2026-12-01', kcal: 1800, toleranciaPct: 5 });
    expect(b.id).toBe(a.id);
    expect(b.criadoEm).toBe(a.criadoEm);
    expect(b.atualizadoEm).toBe(relogio);
    const metas = await repos.metas.listar();
    expect(metas.map((m) => [m.inicio, m.kcal])).toEqual([['2026-11-01', 2200], ['2026-12-01', 1800]]);
    expect(metas[1]).not.toHaveProperty('proteinaG');
  });

  it('rejeita meta inválida', async () => {
    await expect(repos.metas.salvar({ inicio: '2026-12-01', kcal: 50, toleranciaPct: 5 })).rejects.toBeInstanceOf(ErroValidacao);
    expect(await db.metas.count()).toBe(0);
  });
});

describe('AlimentosPropriosRepo', () => {
  it('adiciona, lista em ordem alfabética pt-BR, atualiza e exclui', async () => {
    const b = await repos.alimentosProprios.adicionar({ ...novoAlimento, nome: 'Whey (rótulo)' });
    await repos.alimentosProprios.adicionar({ ...novoAlimento, nome: 'açaí (rótulo)' });
    expect((await repos.alimentosProprios.listar()).map((a) => a.nome)).toEqual(['açaí (rótulo)', 'Whey (rótulo)']);

    relogio += 10;
    await repos.alimentosProprios.atualizar(b.id, { ...novoAlimento, nome: 'Whey isolado' });
    expect(await repos.alimentosProprios.obter(b.id)).toMatchObject({ nome: 'Whey isolado', criadoEm: b.criadoEm, atualizadoEm: relogio });

    await repos.alimentosProprios.excluir(b.id);
    expect(await repos.alimentosProprios.obter(b.id)).toBeUndefined();
    expect(await repos.alimentosProprios.listar()).toHaveLength(1);
    await expect(repos.alimentosProprios.atualizar(b.id, novoAlimento)).rejects.toBeInstanceOf(ErroNaoEncontrado);
    await repos.alimentosProprios.restaurar(b.id);
    expect(await repos.alimentosProprios.obter(b.id)).not.toHaveProperty('excluidoEm');
  });

  it('rejeita id malformado', async () => {
    await expect(repos.alimentosProprios.obter('__proto__')).rejects.toBeInstanceOf(ErroValidacao);
  });
});

describe('ConfigRepo', () => {
  it('salva e lê o perfil validado; valor corrompido no banco é ignorado', async () => {
    expect(await repos.config.obterPerfil()).toBeUndefined();
    await repos.config.salvarPerfil(perfilValido());
    expect(await repos.config.obterPerfil()).toEqual(perfilValido());
    await expect(repos.config.salvarPerfil(perfilValido({ idade: 10 }))).rejects.toBeInstanceOf(ErroValidacao);

    await db.config.put({ chave: 'perfil', valor: { idade: -1 } });
    expect(await repos.config.obterPerfil()).toBeUndefined();
  });

  it('guarda a data do último backup', async () => {
    expect(await repos.config.obterUltimoBackupEm()).toBeUndefined();
    await repos.config.registrarBackup(relogio);
    expect(await repos.config.obterUltimoBackupEm()).toBe(relogio);
  });
});

describe('limparExcluidos', () => {
  it('apaga de vez só os excluídos há mais de 7 dias', async () => {
    const velho = await repos.registros.adicionar(novo());
    const recente = await repos.registros.adicionar(novo());
    const ativoR = await repos.registros.adicionar(novo());
    await repos.registros.excluir(velho.id);
    relogio += 6 * 86_400_000;
    await repos.registros.excluir(recente.id);
    relogio += 2 * 86_400_000;

    expect(await limparExcluidos(db, relogio)).toBe(1);
    expect(await db.registros.get(velho.id)).toBeUndefined();
    expect(await db.registros.get(recente.id)).toBeDefined();
    expect(await db.registros.get(ativoR.id)).toBeDefined();
  });
});
