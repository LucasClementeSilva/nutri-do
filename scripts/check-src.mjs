#!/usr/bin/env node
// Procura APIs proibidas no código-fonte (ESPECIFICACAO.md §6 e §8).
// Uso: node scripts/check-src.mjs   (sai com código 1 se encontrar algo)
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

export const REGRAS = [
  { nome: 'innerHTML/outerHTML', padrao: /\b(inner|outer)HTML\b/ },
  { nome: 'insertAdjacentHTML', padrao: /\binsertAdjacentHTML\b/ },
  { nome: 'dangerouslySetInnerHTML', padrao: /\bdangerouslySetInnerHTML\b/ },
  { nome: 'document.write', padrao: /\bdocument\.write(ln)?\s*\(/ },
  { nome: 'eval', padrao: /(^|[^.\w])eval\s*\(/ },
  { nome: 'new Function', padrao: /\bnew\s+Function\s*\(/ },
  { nome: 'setTimeout/setInterval com string', padrao: /\bset(Timeout|Interval)\s*\(\s*['"`]/ },
  { nome: 'console.* (risco de vazar dado de saúde)', padrao: /\bconsole\.(log|info|warn|error|debug|trace|dir|table)\b/ },
  { nome: 'toISOString (use as funções de datas.ts no fuso local)', padrao: /\btoISOString\s*\(/ },
];

/** Retorna as violações encontradas em um texto. */
export function verificarTexto(texto) {
  const achados = [];
  texto.split('\n').forEach((linha, i) => {
    for (const regra of REGRAS) {
      if (regra.padrao.test(linha)) achados.push({ linha: i + 1, regra: regra.nome });
    }
  });
  return achados;
}

function* arquivos(dir) {
  for (const nome of readdirSync(dir)) {
    const caminho = join(dir, nome);
    if (statSync(caminho).isDirectory()) yield* arquivos(caminho);
    else if (/\.(ts|tsx|js|jsx|mjs)$/.test(nome) && !/\.test\.(ts|mjs)$/.test(nome)) yield caminho;
  }
}

function principal() {
  const raiz = fileURLToPath(new URL('..', import.meta.url));
  let total = 0;
  for (const arquivo of arquivos(join(raiz, 'src'))) {
    for (const achado of verificarTexto(readFileSync(arquivo, 'utf8'))) {
      total++;
      process.stderr.write(`${relative(raiz, arquivo)}:${achado.linha}  ${achado.regra}\n`);
    }
  }
  if (total > 0) {
    process.stderr.write(`\ncheck-src: ${total} ocorrência(s) proibida(s).\n`);
    process.exit(1);
  }
  process.stdout.write('check-src: nenhuma API proibida em src/.\n');
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) principal();
