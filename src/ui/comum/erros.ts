import { ErroValidacao } from '../../domain/validacao';

/** Separa "campo: mensagem" em um mapa por campo (primeira mensagem de cada um). */
export function errosPorCampo(erros: readonly string[]): Record<string, string> {
  const mapa: Record<string, string> = {};
  for (const e of erros) {
    const i = e.indexOf(': ');
    const campo = i > 0 ? e.slice(0, i) : '';
    const msg = i > 0 ? e.slice(i + 2) : e;
    mapa[campo] ??= msg.charAt(0).toUpperCase() + msg.slice(1);
  }
  return mapa;
}

/** Mensagem segura para qualquer erro (sem detalhes internos nem dados). */
export function mensagemDeErro(e: unknown): string {
  if (e instanceof ErroValidacao) return 'Confira os campos destacados.';
  return 'Não foi possível concluir. Tente de novo.';
}
