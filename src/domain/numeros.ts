/**
 * Converte texto digitado pelo usuário em número, aceitando vírgula ou ponto
 * como separador decimal. Retorna null para entradas inválidas.
 * Versão inicial; a validação completa chega na etapa 4.
 */
export function lerDecimal(texto: string): number | null {
  const limpo = texto.trim().replace(',', '.');
  if (!/^\d+(\.\d+)?$/.test(limpo)) return null;
  const valor = Number(limpo);
  return Number.isFinite(valor) ? valor : null;
}
