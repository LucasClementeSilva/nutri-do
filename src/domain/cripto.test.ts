import { describe, expect, it } from 'vitest';
import { cifrar, decifrar, deBase64, ehEnvelopeCifrado, paraBase64, validarEnvelope, validarSenha, type EnvelopeCifrado } from './cripto';
import { lerBackup, montarBackup, serializarBackup } from './backup';
import { registroValido, perfilValido } from './testes/fabricas';

const SENHA = 'correta horse battery';
const ERRO = { ok: false, erros: ['Senha incorreta ou arquivo corrompido.'] };

describe('base64', () => {
  it('ida e volta, inclusive bytes altos e tamanhos grandes', () => {
    const bytes = new Uint8Array(100_000).map((_, i) => (i * 37) % 256);
    expect(deBase64(paraBase64(bytes))).toEqual(bytes);
    expect(deBase64('não é base64!')).toBeNull();
    expect(deBase64('abc')).toBeNull();
  });
});

describe('validarSenha', () => {
  it('exige de 8 a 256 caracteres', () => {
    expect(validarSenha('1234567').ok).toBe(false);
    expect(validarSenha('12345678').ok).toBe(true);
    expect(validarSenha('x'.repeat(257)).ok).toBe(false);
    expect(validarSenha(undefined).ok).toBe(false);
  });
});

describe('cifrar / decifrar', () => {
  it('critério de aceite: ida e volta do backup, só com a senha correta', async () => {
    const backup = serializarBackup(montarBackup({ registros: [registroValido()], alimentosProprios: [], metas: [], perfil: perfilValido() }, 1));
    const arquivo = await cifrar(backup, SENHA);
    const envelope = JSON.parse(arquivo) as EnvelopeCifrado;

    expect(ehEnvelopeCifrado(envelope)).toBe(true);
    expect(envelope.kdf).toMatchObject({ nome: 'PBKDF2', hash: 'SHA-256', iteracoes: 600_000 });
    expect(arquivo).not.toContain('Arroz');
    expect(arquivo).not.toContain('pesoKg');

    const aberto = await decifrar(envelope, SENHA);
    expect(aberto).toEqual({ ok: true, valor: backup });
    if (aberto.ok) expect(lerBackup(aberto.valor).ok).toBe(true);

    expect(await decifrar(envelope, 'senha errada!')).toEqual(ERRO);
  }, 20_000);

  it('sal e IV aleatórios: o mesmo texto gera arquivos diferentes', async () => {
    const [a, b] = await Promise.all([cifrar('mesmo texto', SENHA), cifrar('mesmo texto', SENHA)]);
    const ea = JSON.parse(a) as EnvelopeCifrado;
    const eb = JSON.parse(b) as EnvelopeCifrado;
    expect(ea.kdf.sal).not.toBe(eb.kdf.sal);
    expect(ea.cifra.iv).not.toBe(eb.cifra.iv);
    expect(ea.dados).not.toBe(eb.dados);
  }, 20_000);

  it('normaliza a senha (NFC × NFD dão o mesmo resultado)', async () => {
    const arquivo = await cifrar('ok', 'senhaçãoforte'.normalize('NFC'));
    expect(await decifrar(JSON.parse(arquivo), 'senhaçãoforte'.normalize('NFD'))).toEqual({ ok: true, valor: 'ok' });
  }, 20_000);

  it('detecta adulteração dos dados e do cabeçalho autenticado', async () => {
    const envelope = JSON.parse(await cifrar('conteúdo secreto', SENHA)) as EnvelopeCifrado;
    const bytes = deBase64(envelope.dados)!;
    bytes[0] = bytes[0]! ^ 1;
    expect(await decifrar({ ...envelope, dados: paraBase64(bytes) }, SENHA)).toEqual(ERRO);

    const outroIv = paraBase64(new Uint8Array(12));
    expect(await decifrar({ ...envelope, cifra: { ...envelope.cifra, iv: outroIv } }, SENHA)).toEqual(ERRO);
    expect(await decifrar({ ...envelope, kdf: { ...envelope.kdf, iteracoes: 600_001 } }, SENHA)).toEqual(ERRO);
  }, 30_000);

  it('recusa parâmetros fracos ou abusivos sem derivar a chave', async () => {
    const envelope = JSON.parse(await cifrar('x', SENHA)) as EnvelopeCifrado;
    for (const iteracoes of [1000, 599_999, 1e12, 1.5]) {
      expect(validarEnvelope({ ...envelope, kdf: { ...envelope.kdf, iteracoes } }).ok).toBe(false);
    }
    expect(validarEnvelope({ ...envelope, kdf: { ...envelope.kdf, hash: 'SHA-1' } }).ok).toBe(false);
    expect(validarEnvelope({ ...envelope, extra: 1 }).ok).toBe(false);
    expect(validarEnvelope({ ...envelope, kdf: { ...envelope.kdf, sal: 'AAAA' } }).ok).toBe(false);
    expect(await decifrar({ ...envelope, cifra: { nome: 'AES-CBC', iv: envelope.cifra.iv } }, SENHA)).toEqual(ERRO);
    expect(await decifrar(null, SENHA)).toEqual(ERRO);
  }, 20_000);

  it('não cifra com senha curta nem com iterações abaixo do mínimo', async () => {
    await expect(cifrar('x', '123')).rejects.toThrow();
    await expect(cifrar('x', SENHA, 1000)).rejects.toThrow(RangeError);
  });
});
