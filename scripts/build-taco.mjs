#!/usr/bin/env node
// Converte os CSVs da TACO (data/taco-csv) em src/data/taco.json.
// Node puro, sem dependências. Saída determinística (ordenada por id, um alimento por linha).
//
// Uso:
//   node scripts/build-taco.mjs           gera src/data/taco.json
//   node scripts/build-taco.mjs --check   falha se o arquivo versionado estiver desatualizado
//
// Regras (ver data/taco-csv/ORIGEM.md):
//   - campo vazio ou só com espaços  -> null (não analisado / NA / amostra em reavaliação)
//   - "Tr" já vem como 0 no CSV      -> 0
//   - nomes com espaços nas pontas ou duplicados são normalizados
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

/** Chave curta do JSON -> coluna de nutrients.csv. A ordem define a ordem das chaves no JSON. */
export const MAPA_NUTRIENTES = [
  ['kcal', 'kcal'],
  ['p', 'protein'],
  ['c', 'carbohydrates'],
  ['f', 'lipids'],
  ['fib', 'dietaryFiber'],
  ['col', 'cholesterol'],
  ['na', 'sodium'],
  ['k', 'potassium'],
  ['ca', 'calcium'],
  ['mg', 'magnesium'],
  ['pho', 'phosphorus'],
  ['fe', 'iron'],
  ['zn', 'zinc'],
  ['cu', 'copper'],
  ['mn', 'manganese'],
  ['vitA', 'rae'],
  ['b1', 'thiamin'],
  ['b2', 'riboflavin'],
  ['b3', 'niacin'],
  ['b6', 'pyridoxine'],
  ['vc', 'vitaminC'],
];

/** Teto plausível por 100 g, para pegar erros grosseiros de conversão. */
const TETO_POR_100 = { kcal: 900, p: 100, c: 100, f: 100, fib: 100 };
const TETO_PADRAO = 100_000;

/**
 * Parser CSV (RFC 4180): aspas, aspas duplicadas, vírgulas e quebras dentro de aspas, LF ou CRLF.
 * Retorna uma lista de linhas, cada uma uma lista de campos (texto cru).
 */
export function lerCsv(texto) {
  const linhas = [];
  let linha = [];
  let campo = '';
  let entreAspas = false;
  for (let i = 0; i < texto.length; i++) {
    const ch = texto[i];
    if (entreAspas) {
      if (ch === '"') {
        if (texto[i + 1] === '"') {
          campo += '"';
          i++;
        } else {
          entreAspas = false;
        }
      } else {
        campo += ch;
      }
    } else if (ch === '"') {
      entreAspas = true;
    } else if (ch === ',') {
      linha.push(campo);
      campo = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && texto[i + 1] === '\n') i++;
      linha.push(campo);
      linhas.push(linha);
      linha = [];
      campo = '';
    } else {
      campo += ch;
    }
  }
  if (entreAspas) throw new Error('CSV inválido: aspas não fechadas.');
  if (campo !== '' || linha.length > 0) {
    linha.push(campo);
    linhas.push(linha);
  }
  return linhas.filter((l) => !(l.length === 1 && l[0] === ''));
}

/** Converte linhas de CSV (com cabeçalho) em objetos. */
export function paraObjetos(linhas, nomeArquivo) {
  const [cabecalho, ...dados] = linhas;
  if (!cabecalho) throw new Error(`${nomeArquivo}: arquivo vazio.`);
  return dados.map((campos, i) => {
    if (campos.length !== cabecalho.length) {
      throw new Error(`${nomeArquivo}, linha ${i + 2}: ${campos.length} campos, esperado ${cabecalho.length}.`);
    }
    return Object.fromEntries(cabecalho.map((nome, j) => [nome.trim(), campos[j]]));
  });
}

/** Texto do CSV -> número, null (vazio) ou erro. */
export function lerValor(texto, contexto) {
  const limpo = texto.trim();
  if (limpo === '') return null;
  if (!/^\d+(\.\d+)?$/.test(limpo)) throw new Error(`${contexto}: valor inválido "${texto}".`);
  return Number(limpo);
}

export function normalizarNome(nome) {
  return nome.replace(/\s+/g, ' ').trim();
}

function lerId(texto, contexto) {
  if (!/^\d+$/.test(texto.trim())) throw new Error(`${contexto}: id inválido "${texto}".`);
  return Number(texto.trim());
}

/** Junta alimentos, categorias e nutrientes no formato do taco.json. */
export function converter({ food, categories, nutrients }) {
  const categorias = new Map();
  for (const c of categories) categorias.set(lerId(c.id, 'categories.csv'), normalizarNome(c.name));

  const nutrientesPorId = new Map();
  for (const n of nutrients) {
    const id = lerId(n.foodId, 'nutrients.csv');
    if (nutrientesPorId.has(id)) throw new Error(`nutrients.csv: foodId ${id} repetido.`);
    nutrientesPorId.set(id, n);
  }

  const ids = new Set();
  const alimentos = food.map((f) => {
    const id = lerId(f.id, 'food.csv');
    if (ids.has(id)) throw new Error(`food.csv: id ${id} repetido.`);
    ids.add(id);

    const categoria = categorias.get(lerId(f.categoryId, `food.csv id ${id}`));
    if (!categoria) throw new Error(`food.csv id ${id}: categoria ${f.categoryId} inexistente.`);
    const n = nutrientesPorId.get(id);
    if (!n) throw new Error(`food.csv id ${id}: sem linha em nutrients.csv.`);

    const nome = normalizarNome(f.name);
    if (nome === '' || nome.length > 120) throw new Error(`food.csv id ${id}: nome vazio ou longo demais.`);

    const alimento = { id, nome, categoria };
    for (const [chave, coluna] of MAPA_NUTRIENTES) {
      if (!(coluna in n)) throw new Error(`nutrients.csv: coluna "${coluna}" ausente.`);
      const valor = lerValor(n[coluna], `nutrients.csv id ${id}, ${coluna}`);
      const teto = TETO_POR_100[chave] ?? TETO_PADRAO;
      if (valor !== null && valor > teto) {
        throw new Error(`nutrients.csv id ${id}, ${coluna}: ${valor} acima do teto plausível ${teto}.`);
      }
      alimento[chave] = valor;
    }
    return alimento;
  });

  if (nutrientesPorId.size !== alimentos.length) {
    throw new Error('nutrients.csv tem alimentos que não existem em food.csv.');
  }
  return alimentos.sort((a, b) => a.id - b.id);
}

/** Serializa com um alimento por linha (diffs legíveis no git). */
export function serializar(alimentos) {
  return `[\n${alimentos.map((a) => JSON.stringify(a)).join(',\n')}\n]\n`;
}

export function gerar(raiz) {
  const ler = (nome) => paraObjetos(lerCsv(readFileSync(join(raiz, 'data/taco-csv', nome), 'utf8')), nome);
  return serializar(converter({
    food: ler('food.csv'),
    categories: ler('categories.csv'),
    nutrients: ler('nutrients.csv'),
  }));
}

function principal() {
  const raiz = fileURLToPath(new URL('..', import.meta.url));
  const destino = join(raiz, 'src/data/taco.json');
  const conteudo = gerar(raiz);
  const total = conteudo.split('\n').length - 3;

  if (process.argv.includes('--check')) {
    let atual = '';
    try {
      atual = readFileSync(destino, 'utf8');
    } catch {
      // arquivo ausente: tratado abaixo como desatualizado
    }
    if (atual !== conteudo) {
      process.stderr.write('build:taco: src/data/taco.json está desatualizado. Rode npm run build:taco.\n');
      process.exit(1);
    }
    process.stdout.write(`build:taco: taco.json confere com os CSVs (${total} alimentos).\n`);
    return;
  }

  writeFileSync(destino, conteudo);
  process.stdout.write(`build:taco: ${total} alimentos gravados em src/data/taco.json.\n`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) principal();
