import { describe, expect, it } from 'vitest';
import { verificarTexto } from './check-src.mjs';
import { verificarArquivo } from './check-dist.mjs';

describe('check-src', () => {
  it('acusa APIs proibidas', () => {
    const codigo = [
      'el.innerHTML = x;',
      '<div dangerouslySetInnerHTML={{ __html: x }} />',
      'eval(codigo);',
      'const f = new Function("a", "return a");',
      'console.log(peso);',
      'new Date().toISOString().slice(0, 10);',
    ].join('\n');
    expect(verificarTexto(codigo).map((a) => a.linha)).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it('não acusa código comum', () => {
    expect(verificarTexto('const avaliar = (x) => x;\nelemento.textContent = nome;')).toEqual([]);
  });
});

describe('check-dist', () => {
  it('aceita HTML só com recursos da mesma origem', () => {
    const html = '<script type="module" src="/assets/index-a.js"></script><link rel="stylesheet" href="/assets/a.css">';
    expect(verificarArquivo('index.html', html)).toEqual([]);
  });

  it('acusa inline, CDN, unsafe-inline e segredos', () => {
    const html = [
      '<script>alert(1)</script>',
      '<style>body{}</style>',
      '<div style="color:red" onclick="x()"></div>',
      '<script src="https://cdn.exemplo.com/a.js"></script>',
    ].join('');
    const problemas = verificarArquivo('index.html', html);
    expect(problemas).toEqual(expect.arrayContaining([
      '<script> inline', '<style> inline', 'atributo style= inline',
      'manipulador de evento inline (on*=)', 'script externo: https://cdn.exemplo.com/a.js',
      'domínio externo: cdn.exemplo.com',
    ]));
    expect(verificarArquivo('a.js', "csp = \"'unsafe-inline'\"")).toContain("contém 'unsafe-inline' ou 'unsafe-eval'");
    expect(verificarArquivo('a.js', 'const t = "ghp_' + 'a'.repeat(36) + '"')).toContain('possível segredo (token GitHub)');
  });

  it('permite hosts da lista só nos arquivos previstos', () => {
    expect(verificarArquivo('assets/index-x.js', '"https://react.dev/errors/"')).toEqual([]);
    expect(verificarArquivo('assets/outro.js', '"https://react.dev/errors/"')).toEqual(['domínio externo: react.dev']);
  });
});
