// Confere o site publicado: cabeçalhos de public/_headers, cache, HTTPS, tipos e ausência de scripts injetados.
// Uso: npm run check:deploy -- https://nutri-do.<conta>.workers.dev
// Só faz requisições GET ao endereço informado (o próprio app). Nenhum dado pessoal é enviado.
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

/** Lê o formato do _headers do Cloudflare (Workers static assets e Pages): linhas de caminho seguidas de cabeçalhos indentados. */
export function lerRegras(texto) {
  const regras = [];
  let atual = null;
  for (const linha of texto.split(/\r?\n/)) {
    if (linha.trim() === '' || linha.trimStart().startsWith('#')) continue;
    if (/^\S/.test(linha)) {
      atual = { padrao: linha.trim(), cabecalhos: {} };
      regras.push(atual);
      continue;
    }
    const i = linha.indexOf(':');
    if (!atual || i < 0) throw new Error(`Linha inválida no _headers: ${linha.trim()}`);
    atual.cabecalhos[linha.slice(0, i).trim().toLowerCase()] = linha.slice(i + 1).trim();
  }
  return regras;
}

/** O padrão casa com o caminho? `*` casa com qualquer sequência (inclusive vazia). */
export function casaPadrao(padrao, caminho) {
  const re = new RegExp(`^${padrao.split('*').map((p) => p.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*')}$`);
  return re.test(caminho);
}

/** Cabeçalhos esperados num caminho: união das regras que casam (o _headers do projeto não repete cabeçalhos). */
export function esperadosPara(regras, caminho) {
  const esperado = {};
  for (const r of regras) if (casaPadrao(r.padrao, caminho)) Object.assign(esperado, r.cabecalhos);
  return esperado;
}

/** Problemas no HTML publicado: scripts inline, de outra origem ou beacons de analytics. */
export function problemasHtml(html) {
  const problemas = [];
  for (const m of html.matchAll(/<script\b([^>]*)>/gi)) {
    const src = /\bsrc\s*=\s*["']?([^"'\s>]+)/i.exec(m[1])?.[1];
    if (!src) problemas.push('script inline no HTML');
    else if (/^(https?:)?\/\//i.test(src)) problemas.push(`script de outra origem: ${src}`);
  }
  if (/cloudflareinsights|beacon\.min\.js/i.test(html)) problemas.push('beacon do Web Analytics injetado (desative em Metrics)');
  if (/<style\b/i.test(html)) problemas.push('<style> inline no HTML');
  return problemas;
}

/** TLDs inteiros na lista de pré-carregamento HSTS dos navegadores: eles nunca abrem http:// nesses domínios. */
export const TLDS_HSTS_PRECARREGADOS = ['dev', 'app', 'page'];

export function tldPrecarregado(host) {
  return TLDS_HSTS_PRECARREGADOS.includes(host.split('.').pop() ?? '');
}

async function obter(url, opcoes = {}) {
  return fetch(url, { redirect: 'manual', headers: { 'user-agent': 'nutrido-check-deploy' }, ...opcoes });
}

export async function verificar(base, regras) {
  const falhas = [];
  const avisos = [];
  const ok = [];
  const checar = (cond, msg) => (cond ? ok : falhas).push(msg);

  const raiz = await obter(`${base}/`);
  checar(raiz.status === 200, `GET / → ${raiz.status}`);
  const html = await raiz.text();
  for (const p of problemasHtml(html)) falhas.push(`HTML: ${p}`);
  const assets = [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map((m) => m[1]);
  checar(assets.length > 0, `HTML referencia ${assets.length} arquivo(s) em /assets`);

  const caminhos = [
    { caminho: '/', resposta: raiz, tipo: /^text\/html/ },
    { caminho: '/sw.js', tipo: /javascript/ },
    { caminho: '/manifest.webmanifest', tipo: /application\/manifest\+json/ },
    { caminho: '/favicon.svg', tipo: /image\/svg\+xml/ },
    { caminho: '/icons/icon-192.png', tipo: /image\/png/ },
    { caminho: '/robots.txt', tipo: /text\/plain/ },
    ...assets.slice(0, 2).map((a) => ({ caminho: a, tipo: a.endsWith('.css') ? /text\/css/ : /javascript/ })),
  ];

  for (const { caminho, resposta, tipo } of caminhos) {
    const r = resposta ?? (await obter(`${base}${caminho}`));
    if (r.status !== 200) {
      falhas.push(`${caminho}: status ${r.status}`);
      continue;
    }
    const ct = r.headers.get('content-type') ?? '';
    checar(tipo.test(ct), `${caminho}: Content-Type ${ct || '(ausente)'}`);
    const esperado = esperadosPara(regras, caminho);
    for (const [nome, valor] of Object.entries(esperado)) {
      const obtido = r.headers.get(nome);
      checar(obtido === valor, `${caminho}: ${nome}${obtido === valor ? '' : ` = ${obtido ?? '(ausente)'}; esperado ${valor}`}`);
    }
    if (!('cache-control' in esperado)) avisos.push(`${caminho}: sem Cache-Control no _headers (servidor usa ${r.headers.get('cache-control') ?? 'o padrão'})`);
    if (caminho === '/' && r.headers.get('nel')) avisos.push('/: NEL/Report-To do Cloudflare (o navegador relata só falhas de rede ao próprio Cloudflare; cabeçalho adicionado pela plataforma)');
    const acao = r.headers.get('access-control-allow-origin');
    if (acao) avisos.push(`${caminho}: Access-Control-Allow-Origin: ${acao} (padrão da plataforma; conteúdo é público e estático)`);
    if (!resposta) await r.arrayBuffer();
  }

  // Manifesto: ícones existem e um deles é maskable.
  try {
    const manifesto = await (await obter(`${base}/manifest.webmanifest`)).json();
    checar(manifesto.icons?.some((i) => i.purpose === 'maskable'), 'manifesto com ícone maskable');
    checar(manifesto.start_url === '/' && manifesto.display === 'standalone', 'manifesto: start_url / e display standalone');
  } catch {
    falhas.push('manifesto não é JSON válido');
  }

  // HTTP → HTTPS.
  if (base.startsWith('https://')) {
    try {
      const http = await obter(base.replace('https://', 'http://') + '/');
      const destino = http.headers.get('location') ?? '';
      const redireciona = [301, 302, 307, 308].includes(http.status) && destino.startsWith('https://');
      const host = new URL(base).hostname;
      if (redireciona) ok.push(`http:// redireciona para https:// (${http.status})`);
      else if (tldPrecarregado(host)) avisos.push(`http:// responde ${http.status} sem redirecionar; sem risco: o TLD .${host.split('.').pop()} é HSTS pré-carregado nos navegadores`);
      else falhas.push(`http:// não redireciona para https:// (${http.status})`);
    } catch {
      avisos.push('não foi possível testar http:// (rede bloqueou a porta 80?)');
    }
  }

  return { ok, falhas, avisos };
}

const executadoDireto = import.meta.url === pathToFileURL(process.argv[1] ?? '').href;
if (executadoDireto) {
  const base = (process.argv[2] ?? '').replace(/\/+$/, '');
  if (!/^https?:\/\/[^/]+$/.test(base)) {
    process.stderr.write('Uso: npm run check:deploy -- https://nutri-do.<conta>.workers.dev\n');
    process.exit(2);
  }
  const regras = lerRegras(readFileSync(new URL('../public/_headers', import.meta.url), 'utf8'));
  const { ok, falhas, avisos } = await verificar(base, regras);
  for (const m of ok) process.stdout.write(`✓ ${m}\n`);
  for (const m of avisos) process.stdout.write(`! ${m}\n`);
  for (const m of falhas) process.stdout.write(`✗ ${m}\n`);
  process.stdout.write(`\ncheck-deploy: ${ok.length} ok, ${avisos.length} aviso(s), ${falhas.length} falha(s).\n`);
  process.exit(falhas.length ? 1 : 0);
}
