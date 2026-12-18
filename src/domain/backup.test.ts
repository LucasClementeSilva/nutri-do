import { describe, expect, it } from 'vitest';
import { lerBackup, montarBackup, nomeArquivoBackup, serializarBackup, TAMANHO_MAXIMO_BACKUP } from './backup';
import { alimentoValido, metaValida, perfilValido, registroValido, UUID_C } from './testes/fabricas';

const backup = () => montarBackup(
  { registros: [registroValido()], alimentosProprios: [alimentoValido()], metas: [metaValida()], perfil: perfilValido() },
  1_765_000_000_000,
);
const texto = (obj: unknown) => JSON.stringify(obj);

describe('backup: ida e volta', () => {
  it('serializa e lê de volta o mesmo conteúdo', () => {
    const original = backup();
    const r = lerBackup(serializarBackup(original));
    expect(r).toEqual({ ok: true, valor: original });
  });

  it('aceita backup vazio e perfil null', () => {
    const vazio = montarBackup({ registros: [], alimentosProprios: [], metas: [], perfil: null }, 0);
    expect(lerBackup(serializarBackup(vazio)).ok).toBe(true);
  });

  it('nome de arquivo sem dados pessoais', () => {
    expect(nomeArquivoBackup('2026-12-14', false)).toBe('nutrido-backup-2026-12-14.json');
    expect(nomeArquivoBackup('2026-12-14', true)).toBe('nutrido-backup-2026-12-14.cifrado.json');
  });
});

describe('critério de aceite: backup adulterado é rejeitado por inteiro', () => {
  it('campo com <script>', () => {
    const b = backup();
    b.dados.registros[0]!.nome = '<script>alert(1)</script>';
    const r = lerBackup(texto(b));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.erros.join(' ')).toContain('dados.registros[0].nome');
  });

  it('número negativo', () => {
    const b = backup();
    b.dados.registros[0]!.quantidade = -150;
    expect(lerBackup(texto(b)).ok).toBe(false);
  });

  it('arquivo de 50 MB', () => {
    const enorme = '{"x":"' + 'a'.repeat(50 * 1024 * 1024) + '"}';
    const r = lerBackup(enorme);
    expect(r).toEqual({ ok: false, erros: ['O arquivo passa do tamanho máximo de 10 MB.'] });
  });

  it('limite conta bytes UTF-8, não caracteres', () => {
    // 4 milhões de "ç" = 8 MB em UTF-8... e 6 milhões = 12 MB.
    expect(lerBackup('"' + 'ç'.repeat(6_000_000) + '"').ok).toBe(false);
    expect(TAMANHO_MAXIMO_BACKUP).toBe(10_485_760);
  });

  it('um item inválido entre vários rejeita tudo', () => {
    const b = backup();
    b.dados.registros.push({ ...registroValido({ id: '9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d' }), data: '2026-13-40' });
    expect(lerBackup(texto(b)).ok).toBe(false);
  });

  it('__proto__ e campos extras em qualquer nível', () => {
    const t = serializarBackup(backup());
    expect(lerBackup(t.replace('{"formato"', '{"__proto__":{"x":1},"formato"')).ok).toBe(false);
    expect(lerBackup(t.replace('"perfil":{', '"perfil":{"__proto__":{"x":1},')).ok).toBe(false);
    expect(lerBackup(t.replace('"dados":{', '"dados":{"extra":[],')).ok).toBe(false);
  });

  it('ids repetidos e metas com o mesmo início', () => {
    const b = backup();
    b.dados.registros.push(registroValido());
    expect(lerBackup(texto(b)).ok).toBe(false);
    const c = backup();
    c.dados.metas.push(metaValida({ id: '22222222-3333-4444-8555-666666666666' }));
    expect(lerBackup(texto(c)).ok).toBe(false);
    expect(c.dados.metas[0]!.id).toBe(UUID_C);
  });
});

describe('arquivos que não são backup', () => {
  it('JSON inválido, outro formato, versão futura e tipos errados', () => {
    expect(lerBackup('{ não é json')).toEqual({ ok: false, erros: ['O arquivo não é um JSON válido.'] });
    expect(lerBackup(texto({ ...backup(), formato: 'outro-app' })).ok).toBe(false);
    expect(lerBackup(texto({ ...backup(), versao: 2 })).ok).toBe(false);
    for (const v of ['null', '[]', '"texto"', '42', 'true']) expect(lerBackup(v).ok).toBe(false);
  });

  it('listas que não são listas', () => {
    const b = backup() as unknown as { dados: Record<string, unknown> };
    b.dados.registros = { 0: registroValido() };
    expect(lerBackup(texto(b)).ok).toBe(false);
  });
});

describe('precisaLembrarBackup', async () => {
  const { precisaLembrarBackup } = await import('./backup');
  const DIA = 86_400_000;
  it('lembra se nunca fez backup ou se passou de 7 dias, e só se houver dados', () => {
    expect(precisaLembrarBackup(undefined, 10 * DIA, true)).toBe(true);
    expect(precisaLembrarBackup(undefined, 10 * DIA, false)).toBe(false);
    expect(precisaLembrarBackup(3 * DIA, 10 * DIA, true)).toBe(false);
    expect(precisaLembrarBackup(3 * DIA - 1, 10 * DIA, true)).toBe(true);
  });
});
