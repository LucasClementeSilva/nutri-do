import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { lerBackup, serializarBackup, type ArquivoBackup } from '../domain/backup';
import { alimentoValido, metaValida, perfilValido, registroValido } from '../domain/testes/fabricas';
import { BackupServico } from './backup-servico';
import { NutridoDB } from './db';
import { criarRepositorios } from './dexie-repos';

let db: NutridoDB;
let servico: BackupServico;

beforeEach(async () => {
  db = new NutridoDB(`teste-${crypto.randomUUID()}`);
  await db.open();
  servico = new BackupServico(db, () => 1_766_000_000_000);
});

afterEach(async () => {
  await db.delete();
});

async function popular() {
  await db.registros.bulkAdd([registroValido(), registroValido({ id: '9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d', excluidoEm: 5 })]);
  await db.alimentosProprios.add(alimentoValido());
  await db.metas.add(metaValida());
  await db.config.bulkPut([{ chave: 'perfil', valor: perfilValido() }, { chave: 'ultimoBackupEm', valor: 1 }]);
}

describe('BackupServico', () => {
  it('exporta só itens ativos, com perfil, e o arquivo passa na validação', async () => {
    await popular();
    const arquivo = await servico.exportar();
    expect(arquivo.exportadoEm).toBe(1_766_000_000_000);
    expect(arquivo.dados.registros).toHaveLength(1);
    expect(arquivo.dados.alimentosProprios).toHaveLength(1);
    expect(arquivo.dados.metas).toHaveLength(1);
    expect(arquivo.dados.perfil).toEqual(perfilValido());
    expect(lerBackup(serializarBackup(arquivo))).toEqual({ ok: true, valor: arquivo });
  });

  it('ida e volta: exportar, apagar e importar devolve os mesmos dados', async () => {
    await popular();
    const antes = await servico.exportar();
    await servico.apagarTudo();
    expect(await servico.temDados()).toBe(false);
    await servico.importar(antes);
    expect(await servico.exportar()).toEqual(antes);
    expect(await criarRepositorios(db).config.obterPerfil()).toEqual(perfilValido());
  });

  it('importar substitui os dados atuais (não mescla)', async () => {
    await popular();
    const vazio: ArquivoBackup = { formato: 'nutrido-backup', versao: 1, exportadoEm: 1, dados: { registros: [], alimentosProprios: [], metas: [], perfil: null } };
    await servico.importar(vazio);
    expect(await db.registros.count()).toBe(0);
    expect(await db.config.get('perfil')).toBeUndefined();
  });

  it('falha no meio não grava nada (transação)', async () => {
    await popular();
    const antes = await servico.exportar();
    const quebrado = structuredClone(antes);
    // Duas metas com o mesmo início violam o índice único: o bulkAdd falha.
    quebrado.dados.metas.push({ ...metaValida(), id: '22222222-3333-4444-8555-666666666666' });
    await expect(servico.importar(quebrado)).rejects.toThrow();
    expect(await servico.exportar()).toEqual(antes);
  });

  it('apagar tudo limpa também perfil e data do último backup', async () => {
    await popular();
    await servico.apagarTudo();
    expect(await db.config.count()).toBe(0);
    expect(await db.registros.count()).toBe(0);
  });
});
