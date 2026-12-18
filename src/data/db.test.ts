import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import { NutridoDB } from './db';

let db: NutridoDB | undefined;

afterEach(async () => {
  await db?.delete();
  db = undefined;
});

describe('NutridoDB v1', () => {
  it('cria as tabelas e índices esperados', async () => {
    db = new NutridoDB('teste-esquema');
    await db.open();
    expect(db.verno).toBe(1);
    expect(db.tables.map((t) => t.name).sort()).toEqual(
      ['alimentosProprios', 'config', 'metas', 'registros'],
    );
    const indices = db.registros.schema.indexes.map((i) => i.name);
    expect(indices).toContain('data');
    expect(indices).toContain('[data+refeicao]');
  });

  it('impede duas metas com o mesmo início', async () => {
    db = new NutridoDB('teste-meta-unica');
    const base = { kcal: 2000, toleranciaPct: 5, criadoEm: 1, atualizadoEm: 1 };
    await db.metas.add({ id: 'a', inicio: '2026-12-01', ...base });
    await expect(db.metas.add({ id: 'b', inicio: '2026-12-01', ...base })).rejects.toThrow();
  });
});
