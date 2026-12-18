import { describe, expect, it } from 'vitest';
import {
  ErroValidacao, exigir, validarAlimentoProprio, validarMeta, validarNome, validarNovaMeta, validarNovoAlimentoProprio,
  validarNovoRegistro, validarPerfil, validarQuantidade, validarRegistro,
} from './validacao';
import { alimentoValido, metaValida, novoRegistroValido, perfilValido, registroValido } from './testes/fabricas';

const erros = (r: { ok: boolean; erros?: string[] }) => (r.ok ? [] : (r.erros ?? []));

describe('validarNome', () => {
  it('aceita nomes comuns e normaliza espaços', () => {
    expect(validarNome('  Pão de queijo,  caseiro ')).toEqual({ ok: true, valor: 'Pão de queijo, caseiro' });
    expect(validarNome('a'.repeat(120)).ok).toBe(true);
    expect(validarNome('Açaí 100% (polpa) & "light"').ok).toBe(true);
  });

  it('rejeita vazios, longos demais e strings enormes', () => {
    for (const v of ['', '   ', 'a'.repeat(121), 'x'.repeat(5_000_000)]) expect(validarNome(v).ok).toBe(false);
  });

  it('rejeita HTML/script, caracteres de controle e de direção bidi', () => {
    const maliciosos = [
      '<script>alert(1)</script>', '<img src=x onerror=alert(1)>', 'arroz>feijão', 'nome\u0000nulo',
      'linha\nquebrada', 'abc\u202Egnp.exe', 'invisível\u2066', '\uFEFFbom',
    ];
    for (const v of maliciosos) expect(validarNome(v).ok, JSON.stringify(v)).toBe(false);
  });

  it('rejeita tipos que não são texto', () => {
    for (const v of [null, undefined, 123, {}, [], ['a']]) expect(validarNome(v).ok).toBe(false);
  });
});

describe('validarQuantidade', () => {
  it('aceita (0, 10.000]', () => {
    expect(validarQuantidade(0.5).ok).toBe(true);
    expect(validarQuantidade(10_000).ok).toBe(true);
  });

  it('rejeita zero, negativos, NaN, Infinity, acima do limite e texto', () => {
    for (const v of [0, -1, -0.001, Number.NaN, Infinity, -Infinity, 10_000.01, '150', null]) {
      expect(validarQuantidade(v).ok, String(v)).toBe(false);
    }
  });
});

describe('validarNovoRegistro', () => {
  it('aceita um registro válido e devolve um objeto novo', () => {
    const entrada = novoRegistroValido();
    const r = validarNovoRegistro(entrada);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.valor).toEqual(entrada);
      expect(r.valor).not.toBe(entrada);
    }
  });

  it('rejeita campos desconhecidos, inclusive __proto__ e constructor vindos de JSON', () => {
    const comProto = JSON.parse(`{"__proto__": {"admin": true}, ${JSON.stringify(novoRegistroValido()).slice(1)}`) as unknown;
    expect(validarNovoRegistro(comProto).ok).toBe(false);
    expect(validarNovoRegistro({ ...novoRegistroValido(), constructor: 'x' }).ok).toBe(false);
    expect(validarNovoRegistro({ ...novoRegistroValido(), extra: 1 }).ok).toBe(false);
    expect(({} as Record<string, unknown>).admin).toBeUndefined();
  });

  it('rejeita objetos que não são literais', () => {
    expect(validarNovoRegistro(Object.assign(new Date(), novoRegistroValido())).ok).toBe(false);
    expect(validarNovoRegistro([novoRegistroValido()]).ok).toBe(false);
    expect(validarNovoRegistro(null).ok).toBe(false);
  });

  it('rejeita data, refeição, origem e ids inválidos', () => {
    const base = novoRegistroValido();
    const casos = [
      { data: '2026-02-30' }, { data: '14/12/2026' }, { refeicao: 'Brunch' }, { origem: 'api' },
      { alimentoId: '0' }, { alimentoId: '3; DROP TABLE' }, { origem: 'proprio', alimentoId: '3' },
      { unidade: 'kg' }, { unidade: 'ml' },
    ];
    for (const caso of casos) expect(validarNovoRegistro({ ...base, ...caso }).ok, JSON.stringify(caso)).toBe(false);
  });

  it('rejeita nutrientes negativos, NaN, acima do teto, ausentes ou extras', () => {
    const base = novoRegistroValido();
    const casos = [
      { ...base.por100, kcal: -1 }, { ...base.por100, p: Number.NaN }, { ...base.por100, kcal: 901 },
      { ...base.por100, na: Infinity }, { ...base.por100, vc: '10' }, { ...base.por100, extra: 1 },
      (({ kcal: _k, ...resto }) => resto)(base.por100),
    ];
    for (const por100 of casos) expect(validarNovoRegistro({ ...base, por100 }).ok).toBe(false);
  });

  it('aceita null (não analisado) nos nutrientes', () => {
    const base = novoRegistroValido();
    expect(validarNovoRegistro({ ...base, por100: { ...base.por100, kcal: null } }).ok).toBe(true);
  });

  it('as mensagens não contêm o valor recebido', () => {
    const r = validarNovoRegistro({ ...novoRegistroValido(), nome: '<script>segredo</script>', quantidade: -123 });
    expect(r.ok).toBe(false);
    const texto = erros(r).join(' ');
    expect(texto).not.toContain('segredo');
    expect(texto).not.toContain('-123');
    expect(texto).toContain('nome');
    expect(texto).toContain('quantidade');
  });

  it('limita a quantidade de mensagens', () => {
    const r = validarNovoRegistro({
      ...novoRegistroValido(),
      por100: Object.fromEntries(Object.keys(novoRegistroValido().por100).map((k) => [k, -1])),
    });
    expect(erros(r).length).toBeLessThanOrEqual(20);
  });
});

describe('validarRegistro (gravado/backup)', () => {
  it('aceita com e sem excluidoEm', () => {
    expect(validarRegistro(registroValido()).ok).toBe(true);
    expect(validarRegistro(registroValido({ excluidoEm: 1_765_000_000_500 })).ok).toBe(true);
    expect(validarRegistro(registroValido({ excluidoEm: null })).ok).toBe(true);
  });

  it('rejeita id que não é UUID e carimbos inválidos', () => {
    expect(validarRegistro(registroValido({ id: '1' })).ok).toBe(false);
    expect(validarRegistro(registroValido({ criadoEm: -5 })).ok).toBe(false);
    expect(validarRegistro(registroValido({ atualizadoEm: 1.5 })).ok).toBe(false);
    expect(validarRegistro(registroValido({ excluidoEm: 9e15 })).ok).toBe(false);
  });
});

describe('alimento próprio', () => {
  it('aceita válido, com porção nula e em ml', () => {
    expect(validarAlimentoProprio(alimentoValido()).ok).toBe(true);
    const { id: _i, criadoEm: _c, atualizadoEm: _a, ...novo } = alimentoValido();
    expect(validarNovoAlimentoProprio({ ...novo, porcaoPadrao: null, unidade: 'ml' }).ok).toBe(true);
  });

  it('rejeita porção zero ou negativa e nome com HTML', () => {
    const { id: _i, criadoEm: _c, atualizadoEm: _a, ...novo } = alimentoValido();
    expect(validarNovoAlimentoProprio({ ...novo, porcaoPadrao: 0 }).ok).toBe(false);
    expect(validarNovoAlimentoProprio({ ...novo, nome: '<b>x</b>' }).ok).toBe(false);
  });
});

describe('metas', () => {
  it('aceita meta só com kcal e com todos os campos', () => {
    expect(validarNovaMeta({ inicio: '2026-12-14', kcal: 1800, toleranciaPct: 5 }).ok).toBe(true);
    expect(validarNovaMeta({ inicio: '2026-12-14', kcal: 1800, toleranciaPct: 5, proteinaG: 130, carboG: 200, gorduraG: 60, fibraMinG: 25, sodioMaxMg: 2300 }).ok).toBe(true);
    expect(validarMeta(metaValida()).ok).toBe(true);
  });

  it('kcal é obrigatório e tem limites', () => {
    expect(validarNovaMeta({ inicio: '2026-12-14', toleranciaPct: 5 }).ok).toBe(false);
    expect(validarNovaMeta({ inicio: '2026-12-14', kcal: 100, toleranciaPct: 5 }).ok).toBe(false);
    expect(validarNovaMeta({ inicio: '2026-12-14', kcal: 20_000, toleranciaPct: 5 }).ok).toBe(false);
  });

  it('rejeita opcionais nulos, negativos ou tolerância absurda', () => {
    expect(validarNovaMeta({ inicio: '2026-12-14', kcal: 1800, toleranciaPct: 5, proteinaG: null }).ok).toBe(false);
    expect(validarNovaMeta({ inicio: '2026-12-14', kcal: 1800, toleranciaPct: 5, carboG: -10 }).ok).toBe(false);
    expect(validarNovaMeta({ inicio: '2026-12-14', kcal: 1800, toleranciaPct: 80 }).ok).toBe(false);
  });
});

describe('perfil', () => {
  it('aceita perfil válido', () => {
    expect(validarPerfil(perfilValido()).ok).toBe(true);
  });

  it('rejeita menores de 19, idade fracionária e medidas impossíveis', () => {
    for (const extra of [{ idade: 18 }, { idade: 30.5 }, { pesoKg: 5 }, { alturaCm: 300 }, { sexo: 'outro' }, { proteinaGPorKg: 10 }]) {
      expect(validarPerfil(perfilValido(extra as never)).ok, JSON.stringify(extra)).toBe(false);
    }
  });
});

describe('exigir', () => {
  it('lança ErroValidacao com a lista de erros', () => {
    expect(() => exigir(validarQuantidade(-1))).toThrow(ErroValidacao);
    expect(exigir(validarQuantidade(10))).toBe(10);
  });
});
