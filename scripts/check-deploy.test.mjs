import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { casaPadrao, esperadosPara, lerRegras, problemasHtml, tldPrecarregado } from './check-deploy.mjs';

describe('lerRegras', () => {
  it('lê caminhos e cabeçalhos, ignorando comentários', () => {
    const regras = lerRegras('# comentário\n/*\n  X-A: 1\n  X-B: a: b\n\n/sw.js\n  Cache-Control: no-cache\n');
    expect(regras).toEqual([
      { padrao: '/*', cabecalhos: { 'x-a': '1', 'x-b': 'a: b' } },
      { padrao: '/sw.js', cabecalhos: { 'cache-control': 'no-cache' } },
    ]);
  });

  it('recusa cabeçalho sem caminho', () => {
    expect(() => lerRegras('  X-A: 1\n')).toThrow();
  });

  it('lê o _headers do projeto com CSP e cache', () => {
    const regras = lerRegras(readFileSync(new URL('../public/_headers', import.meta.url), 'utf8'));
    const raiz = esperadosPara(regras, '/');
    expect(raiz['content-security-policy']).toContain("default-src 'self'");
    expect(raiz['cache-control']).toBe('no-cache');
    expect(esperadosPara(regras, '/assets/index-abc.js')['cache-control']).toContain('immutable');
    expect(esperadosPara(regras, '/icons/icon-192.png')['cache-control']).toBe('no-cache');
  });
});

describe('casaPadrao', () => {
  it('trata * como curinga e o resto como literal', () => {
    expect(casaPadrao('/*', '/qualquer/coisa')).toBe(true);
    expect(casaPadrao('/assets/*', '/assets/a.js')).toBe(true);
    expect(casaPadrao('/assets/*', '/outra/a.js')).toBe(false);
    expect(casaPadrao('/sw.js', '/swxjs')).toBe(false);
    expect(casaPadrao('/', '/index.html')).toBe(false);
  });
});

describe('problemasHtml', () => {
  it('aceita só scripts da mesma origem', () => {
    expect(problemasHtml('<script type="module" crossorigin src="/assets/index-a.js"></script>')).toEqual([]);
  });

  it('acusa script inline, externo, beacon e style', () => {
    const html = '<script>alert(1)</script><script src="https://x.example/a.js"></script>'
      + '<script defer src="https://static.cloudflareinsights.com/beacon.min.js"></script><style>a{}</style>';
    const p = problemasHtml(html);
    expect(p).toContain('script inline no HTML');
    expect(p.some((x) => x.includes('x.example'))).toBe(true);
    expect(p.some((x) => x.includes('Web Analytics'))).toBe(true);
    expect(p).toContain('<style> inline no HTML');
  });
});

describe('tldPrecarregado', () => {
  it('reconhece .dev, .app e .page', () => {
    expect(tldPrecarregado('nutri-do.conta.workers.dev')).toBe(true);
    expect(tldPrecarregado('nutri-do.pages.dev')).toBe(true);
    expect(tldPrecarregado('exemplo.com.br')).toBe(false);
  });
});
