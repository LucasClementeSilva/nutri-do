/**
 * Backup criptografado com senha, só com a Web Crypto (sem bibliotecas).
 * PBKDF2-SHA-256 (≥ 600.000 iterações, sal aleatório de 16 bytes) → chave AES-GCM 256
 * → cifra com IV aleatório de 12 bytes. O cabeçalho (formato, versão, parâmetros) entra
 * como dado autenticado (AAD): qualquer alteração nele faz a abertura falhar.
 */
import { TAMANHO_MAXIMO_BACKUP } from './backup';
import { Erros, objeto, resultado, type Resultado } from './validacao';

export const FORMATO_CIFRADO = 'nutrido-backup-cifrado';
export const VERSAO_CIFRADO = 1;
export const ITERACOES_PADRAO = 600_000;
/** Teto ao abrir: impede que um arquivo forjado trave o app com bilhões de iterações. */
export const ITERACOES_MAXIMAS = 10_000_000;
export const SENHA_MIN = 8;
export const SENHA_MAX = 256;
const BYTES_SAL = 16;
const BYTES_IV = 12;

export interface EnvelopeCifrado {
  formato: typeof FORMATO_CIFRADO;
  versao: typeof VERSAO_CIFRADO;
  kdf: { nome: 'PBKDF2'; hash: 'SHA-256'; iteracoes: number; sal: string };
  cifra: { nome: 'AES-GCM'; iv: string };
  dados: string;
}

const ERRO_ABRIR = 'Senha incorreta ou arquivo corrompido.';

// ---------------------------------------------------------------------------
// Base64 (sem depender de Uint8Array.toBase64, ainda sem suporte amplo)
// ---------------------------------------------------------------------------

export function paraBase64(bytes: Uint8Array): string {
  let binario = '';
  const passo = 0x8000;
  for (let i = 0; i < bytes.length; i += passo) {
    binario += String.fromCharCode(...bytes.subarray(i, i + passo));
  }
  return btoa(binario);
}

const BASE64 = /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/;

export function deBase64(texto: string): Uint8Array | null {
  if (!BASE64.test(texto)) return null;
  const binario = atob(texto);
  const bytes = new Uint8Array(binario.length);
  for (let i = 0; i < binario.length; i++) bytes[i] = binario.charCodeAt(i);
  return bytes;
}

// ---------------------------------------------------------------------------
// Senha e envelope
// ---------------------------------------------------------------------------

/** Normaliza (NFC) para a mesma senha gerar os mesmos bytes em qualquer aparelho. */
const normalizarSenha = (senha: string) => senha.normalize('NFC');

export function validarSenha(senha: unknown): Resultado<string> {
  if (typeof senha !== 'string') return { ok: false, erros: ['Informe uma senha.'] };
  const tamanho = [...normalizarSenha(senha)].length;
  if (tamanho < SENHA_MIN) return { ok: false, erros: [`A senha deve ter pelo menos ${SENHA_MIN} caracteres.`] };
  if (tamanho > SENHA_MAX) return { ok: false, erros: [`A senha deve ter no máximo ${SENHA_MAX} caracteres.`] };
  return { ok: true, valor: senha };
}

export function ehEnvelopeCifrado(v: unknown): boolean {
  return typeof v === 'object' && v !== null && (v as { formato?: unknown }).formato === FORMATO_CIFRADO;
}

/** Valida a estrutura do envelope (sem decifrar). */
export function validarEnvelope(v: unknown): Resultado<EnvelopeCifrado> {
  const erros = new Erros();
  const o = objeto(v, '', erros, ['formato', 'versao', 'kdf', 'cifra', 'dados']);
  if (!o) return resultado<EnvelopeCifrado>(undefined, erros);
  const kdf = objeto(o.kdf, 'kdf', erros, ['nome', 'hash', 'iteracoes', 'sal']);
  const cifra = objeto(o.cifra, 'cifra', erros, ['nome', 'iv']);
  if (!kdf || !cifra) return resultado<EnvelopeCifrado>(undefined, erros);

  if (o.formato !== FORMATO_CIFRADO) erros.add('formato', 'não é um backup cifrado do Nutri.do.');
  if (o.versao !== VERSAO_CIFRADO) erros.add('versao', 'versão não suportada.');
  if (kdf.nome !== 'PBKDF2' || kdf.hash !== 'SHA-256') erros.add('kdf', 'algoritmo não suportado.');
  const it = kdf.iteracoes;
  if (typeof it !== 'number' || !Number.isInteger(it) || it < ITERACOES_PADRAO || it > ITERACOES_MAXIMAS) {
    erros.add('kdf.iteracoes', 'valor fora do permitido.');
  }
  if (typeof kdf.sal !== 'string' || deBase64(kdf.sal)?.length !== BYTES_SAL) erros.add('kdf.sal', 'inválido.');
  if (cifra.nome !== 'AES-GCM') erros.add('cifra', 'algoritmo não suportado.');
  if (typeof cifra.iv !== 'string' || deBase64(cifra.iv)?.length !== BYTES_IV) erros.add('cifra.iv', 'inválido.');
  const limiteDados = Math.ceil(((TAMANHO_MAXIMO_BACKUP + 16) * 4) / 3) + 4;
  if (typeof o.dados !== 'string' || o.dados.length > limiteDados || deBase64(o.dados) === null) erros.add('dados', 'inválidos.');

  if (!erros.vazio) return resultado<EnvelopeCifrado>(undefined, erros);
  return {
    ok: true,
    valor: {
      formato: FORMATO_CIFRADO,
      versao: VERSAO_CIFRADO,
      kdf: { nome: 'PBKDF2', hash: 'SHA-256', iteracoes: it as number, sal: kdf.sal as string },
      cifra: { nome: 'AES-GCM', iv: cifra.iv as string },
      dados: o.dados as string,
    },
  };
}

/** Cabeçalho canônico (ordem fixa de campos), usado como AAD. */
function aad(e: Omit<EnvelopeCifrado, 'dados'>): Uint8Array<ArrayBuffer> {
  return new TextEncoder().encode(JSON.stringify([e.formato, e.versao, e.kdf.nome, e.kdf.hash, e.kdf.iteracoes, e.kdf.sal, e.cifra.nome, e.cifra.iv]));
}

async function derivarChave(senha: string, sal: Uint8Array<ArrayBuffer>, iteracoes: number): Promise<CryptoKey> {
  const material = await crypto.subtle.importKey('raw', new TextEncoder().encode(normalizarSenha(senha)), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt: sal, iterations: iteracoes },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

const copia = (b: Uint8Array): Uint8Array<ArrayBuffer> => new Uint8Array(b);

/** Cifra um texto com a senha. Retorna o envelope em JSON. */
export async function cifrar(textoClaro: string, senha: string, iteracoes: number = ITERACOES_PADRAO): Promise<string> {
  const s = validarSenha(senha);
  if (!s.ok) throw new Error(s.erros[0]);
  if (!Number.isInteger(iteracoes) || iteracoes < ITERACOES_PADRAO || iteracoes > ITERACOES_MAXIMAS) {
    throw new RangeError('Número de iterações fora do permitido.');
  }
  const sal = crypto.getRandomValues(new Uint8Array(BYTES_SAL));
  const iv = crypto.getRandomValues(new Uint8Array(BYTES_IV));
  const cabecalho: Omit<EnvelopeCifrado, 'dados'> = {
    formato: FORMATO_CIFRADO,
    versao: VERSAO_CIFRADO,
    kdf: { nome: 'PBKDF2', hash: 'SHA-256', iteracoes, sal: paraBase64(sal) },
    cifra: { nome: 'AES-GCM', iv: paraBase64(iv) },
  };
  const chave = await derivarChave(senha, sal, iteracoes);
  const cifrado = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv, additionalData: aad(cabecalho), tagLength: 128 },
    chave,
    new TextEncoder().encode(textoClaro),
  );
  const envelope: EnvelopeCifrado = { ...cabecalho, dados: paraBase64(new Uint8Array(cifrado)) };
  return JSON.stringify(envelope);
}

/** Decifra um envelope (já lido do JSON). Erro genérico: não diz se foi a senha ou o arquivo. */
export async function decifrar(envelope: unknown, senha: string): Promise<Resultado<string>> {
  const e = validarEnvelope(envelope);
  if (!e.ok) return { ok: false, erros: [ERRO_ABRIR] };
  if (typeof senha !== 'string' || senha.length === 0 || senha.length > SENHA_MAX * 4) return { ok: false, erros: [ERRO_ABRIR] };
  const sal = deBase64(e.valor.kdf.sal);
  const iv = deBase64(e.valor.cifra.iv);
  const dados = deBase64(e.valor.dados);
  if (!sal || !iv || !dados) return { ok: false, erros: [ERRO_ABRIR] };
  try {
    const chave = await derivarChave(senha, copia(sal), e.valor.kdf.iteracoes);
    const claro = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: copia(iv), additionalData: aad(e.valor), tagLength: 128 },
      chave,
      copia(dados),
    );
    return { ok: true, valor: new TextDecoder('utf-8', { fatal: true }).decode(claro) };
  } catch {
    return { ok: false, erros: [ERRO_ABRIR] };
  }
}
