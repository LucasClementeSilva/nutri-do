/** Gera um arquivo no próprio aparelho e oferece para salvar. Nada é enviado pela rede. */
export function baixarArquivo(nome: string, conteudo: string, tipo = 'application/json'): void {
  const url = URL.createObjectURL(new Blob([conteudo], { type: tipo }));
  const a = document.createElement('a');
  a.href = url;
  a.download = nome;
  a.rel = 'noopener';
  document.body.append(a);
  a.click();
  a.remove();
  // Dá tempo ao navegador de iniciar o download antes de liberar a memória.
  window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
}
