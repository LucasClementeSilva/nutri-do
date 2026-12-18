// Gera os ícones do app a partir de um único desenho (sem dependências).
// - public/favicon.svg            ícone vetorial (cantos arredondados)
// - public/icons/icon-192.png     purpose "any"
// - public/icons/icon-512.png     purpose "any"
// - public/icons/maskable-512.png purpose "maskable" (fundo até a borda, desenho na zona segura de 80%)
// - public/icons/apple-touch-icon.png  180 px, sem transparência (o iOS arredonda sozinho)
//
// Os PNG são renderizados pelo Chrome instalado na máquina (DevTools Protocol via WebSocket nativo do Node).
// Uso: node scripts/gerar-icones.mjs   (CHROME=/caminho/do/chrome para outro executável)
// Os arquivos gerados são versionados: o build e o CI não dependem deste script.
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const GRENA = '#870a28';
const VERDE = '#00613c';
const BRANCO = '#ffffff';

/**
 * Desenho em 512 × 512: anel de progresso do dia (branco) e folha verde sobre disco branco.
 * O raio externo do anel (172) cabe na zona segura do maskable (círculo de raio 204,8).
 */
export function svgIcone({ arredondado }) {
  const circunferencia = 2 * Math.PI * 150;
  const fundo = arredondado
    ? `<rect width="512" height="512" rx="112" fill="${GRENA}"/>`
    : `<rect width="512" height="512" fill="${GRENA}"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">${fundo}`
    + `<circle cx="256" cy="256" r="150" fill="none" stroke="${BRANCO}" stroke-opacity="0.28" stroke-width="44"/>`
    + `<circle cx="256" cy="256" r="150" fill="none" stroke="${BRANCO}" stroke-width="44" stroke-linecap="round"`
    + ` stroke-dasharray="${(circunferencia * 0.75).toFixed(1)} ${circunferencia.toFixed(1)}" transform="rotate(-90 256 256)"/>`
    + `<circle cx="256" cy="256" r="104" fill="${BRANCO}"/>`
    + `<path d="M190 322C190 236 240 190 322 190C322 272 276 322 190 322Z" fill="${VERDE}"/>`
    + `<path d="M204 308L296 216" stroke="${BRANCO}" stroke-width="10" stroke-linecap="round"/>`
    + `</svg>\n`;
}

const SAIDAS = [
  { arquivo: 'icons/icon-192.png', tamanho: 192, arredondado: true, transparente: true },
  { arquivo: 'icons/icon-512.png', tamanho: 512, arredondado: true, transparente: true },
  { arquivo: 'icons/maskable-512.png', tamanho: 512, arredondado: false, transparente: false },
  { arquivo: 'icons/apple-touch-icon.png', tamanho: 180, arredondado: false, transparente: false },
];

async function renderizar(chrome) {
  const perfil = mkdtempSync(join(tmpdir(), 'nutrido-icones-'));
  const processo = spawn(chrome, ['--headless=new', '--disable-gpu', '--no-first-run', `--user-data-dir=${perfil}`,
    '--remote-debugging-port=9339', 'about:blank'], { stdio: 'ignore' });
  try {
    let alvo;
    for (let i = 0; i < 100 && !alvo; i++) {
      try { alvo = await (await fetch('http://127.0.0.1:9339/json/new?about:blank', { method: 'PUT' })).json(); }
      catch { await new Promise((r) => setTimeout(r, 100)); }
    }
    if (!alvo) throw new Error('Chrome não respondeu.');
    const ws = new WebSocket(alvo.webSocketDebuggerUrl);
    await new Promise((r) => ws.addEventListener('open', r, { once: true }));
    let seq = 0;
    const pendentes = new Map();
    ws.addEventListener('message', (m) => {
      const msg = JSON.parse(m.data);
      if (msg.id && pendentes.has(msg.id)) { pendentes.get(msg.id)(msg); pendentes.delete(msg.id); }
    });
    const cdp = (method, params = {}) => new Promise((r) => { const id = ++seq; pendentes.set(id, r); ws.send(JSON.stringify({ id, method, params })); });

    await cdp('Page.enable');
    for (const s of SAIDAS) {
      const svg = svgIcone(s);
      const html = `<!doctype html><html><body style="margin:0;background:transparent">`
        + `<img src="data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}" width="${s.tamanho}" height="${s.tamanho}" style="display:block"></body></html>`;
      await cdp('Emulation.setDeviceMetricsOverride', { width: s.tamanho, height: s.tamanho, deviceScaleFactor: 1, mobile: false });
      await cdp('Emulation.setDefaultBackgroundColorOverride', { color: { r: 0, g: 0, b: 0, a: 0 } });
      await cdp('Page.navigate', { url: `data:text/html;base64,${Buffer.from(html).toString('base64')}` });
      await new Promise((r) => setTimeout(r, 400));
      const r = await cdp('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, width: s.tamanho, height: s.tamanho, scale: 1 } });
      writeFileSync(new URL(`../public/${s.arquivo}`, import.meta.url), Buffer.from(r.result.data, 'base64'));
      process.stdout.write(`public/${s.arquivo}\n`);
    }
    ws.close();
  } finally {
    const saiu = new Promise((r) => processo.once('exit', r));
    processo.kill();
    await saiu;
    rmSync(perfil, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  }
}

const chrome = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
mkdirSync(new URL('../public/icons/', import.meta.url), { recursive: true });
writeFileSync(new URL('../public/favicon.svg', import.meta.url), svgIcone({ arredondado: true }));
process.stdout.write('public/favicon.svg\n');
await renderizar(chrome);
