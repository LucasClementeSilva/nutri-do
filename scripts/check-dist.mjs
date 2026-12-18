#!/usr/bin/env node
// Verifica o build (dist/) antes do deploy (ESPECIFICACAO.md §6).
// - HTML sem <script> inline, <style>, atributos style= ou on*= (CSP sem 'unsafe-inline')
// - nenhuma ocorrência de 'unsafe-inline' / 'unsafe-eval'
// - nenhum domínio externo além da lista abaixo (textos em mensagens de erro, nunca requisitados)
// - nenhum segredo aparente e nenhum source map
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { basename, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

/** Hosts que aparecem só como texto (namespaces XML e links em mensagens de erro). */
export const HOSTS_PERMITIDOS = [
  { host: 'www.w3.org', motivo: 'namespaces SVG/XHTML', arquivo: /.*/ },
  { host: 'react.dev', motivo: 'link em mensagens de erro do React', arquivo: /^index-.*\.js$/ },
  { host: 'bit.ly', motivo: 'links em mensagens de erro do Workbox e do Dexie', arquivo: /^(workbox-|index-).*\.js$/ },
  { host: 'tinyurl.com', motivo: 'link em mensagem de erro do Dexie (IndexedDB ausente)', arquivo: /^index-.*\.js$/ },
  { host: 'github.com', motivo: 'link para o código-fonte na tela Privacidade e sobre (só um <a>, nada é requisitado)', arquivo: /^TelaPrivacidade-.*\.js$/ },
];

export const PADROES_SEGREDO = [
  { nome: 'chave AWS', padrao: /AKIA[0-9A-Z]{16}/ },
  { nome: 'token GitHub', padrao: /\bgh[pousr]_[A-Za-z0-9]{36,}\b/ },
  { nome: 'chave privada', padrao: /-----BEGIN [A-Z ]*PRIVATE KEY-----/ },
  { nome: 'chave de API (sk-)', padrao: /\bsk-[A-Za-z0-9_-]{20,}\b/ },
  { nome: 'token Slack', padrao: /\bxox[abpr]-[A-Za-z0-9-]{10,}\b/ },
  { nome: 'chave Google', padrao: /\bAIza[0-9A-Za-z_-]{35}\b/ },
];

/** Verifica um arquivo do dist. Retorna a lista de problemas. */
export function verificarArquivo(nome, conteudo) {
  const problemas = [];
  if (nome.endsWith('.map')) problemas.push('source map publicado');

  if (/unsafe-(inline|eval)/.test(conteudo)) problemas.push("contém 'unsafe-inline' ou 'unsafe-eval'");

  if (nome.endsWith('.html')) {
    for (const m of conteudo.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
      const atributos = m[1] ?? '';
      if (!/\bsrc\s*=/.test(atributos) && (m[2] ?? '').trim() !== '') problemas.push('<script> inline');
      const src = /\bsrc\s*=\s*["']?([^"'\s>]+)/.exec(atributos)?.[1];
      if (src && /^(https?:)?\/\//.test(src)) problemas.push(`script externo: ${src}`);
    }
    if (/<style\b/i.test(conteudo)) problemas.push('<style> inline');
    if (/\sstyle\s*=/i.test(conteudo)) problemas.push('atributo style= inline');
    if (/\son[a-z]+\s*=/i.test(conteudo)) problemas.push('manipulador de evento inline (on*=)');
    for (const m of conteudo.matchAll(/\b(?:href|src)\s*=\s*["']?((?:https?:)?\/\/[^"'\s>]+)/gi)) {
      problemas.push(`recurso externo: ${m[1]}`);
    }
  }

  for (const m of conteudo.matchAll(/\b(?:https?:)?\/\/([a-z0-9.-]+\.[a-z]{2,})(?=[/:"'`\s)]|$)/gi)) {
    const host = (m[1] ?? '').toLowerCase();
    const ok = HOSTS_PERMITIDOS.some((p) => p.host === host && p.arquivo.test(basename(nome)));
    if (!ok) problemas.push(`domínio externo: ${host}`);
  }

  for (const { nome: tipo, padrao } of PADROES_SEGREDO) {
    if (padrao.test(conteudo)) problemas.push(`possível segredo (${tipo})`);
  }
  return [...new Set(problemas)];
}

function* arquivos(dir) {
  for (const nome of readdirSync(dir)) {
    const caminho = join(dir, nome);
    if (statSync(caminho).isDirectory()) yield* arquivos(caminho);
    else yield caminho;
  }
}

function principal() {
  const raiz = fileURLToPath(new URL('..', import.meta.url));
  const dist = join(raiz, 'dist');
  if (!existsSync(dist)) {
    process.stderr.write('check-dist: pasta dist/ não encontrada. Rode npm run build antes.\n');
    process.exit(1);
  }
  let total = 0;
  for (const arquivo of arquivos(dist)) {
    if (!/\.(html|js|mjs|css|json|webmanifest|svg|map|txt)$|_headers$/.test(arquivo)) continue;
    const nome = relative(dist, arquivo);
    for (const problema of verificarArquivo(nome, readFileSync(arquivo, 'utf8'))) {
      total++;
      process.stderr.write(`dist/${nome}: ${problema}\n`);
    }
  }
  if (total > 0) {
    process.stderr.write(`\ncheck-dist: ${total} problema(s).\n`);
    process.exit(1);
  }
  process.stdout.write('check-dist: dist/ sem inline, sem domínios externos e sem segredos.\n');
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) principal();
