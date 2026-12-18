import { formatarNumero } from '../../domain/numeros';

/**
 * Valor de nutriente formatado em pt-BR. `incompleto` (ou valor null) mostra "*":
 * o total pode estar subestimado por falta de dado na TACO.
 */
export function Valor({ valor, casas = 1, unidade, incompleto = false }: {
  valor: number | null;
  casas?: number;
  unidade?: string;
  incompleto?: boolean;
}) {
  if (valor === null) {
    return <span className="numero" title="Sem dado na tabela">—<abbr className="asterisco" title="Sem dado na tabela">*</abbr></span>;
  }
  return (
    <span className="numero">
      {formatarNumero(valor, casas)}
      {unidade ? ` ${unidade}` : ''}
      {incompleto && <abbr className="asterisco" title="Pode estar subestimado: falta dado na tabela para algum alimento">*</abbr>}
    </span>
  );
}
