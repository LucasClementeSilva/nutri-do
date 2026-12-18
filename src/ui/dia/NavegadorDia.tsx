import { formatarDataCompleta, rotuloDia, somarDias } from '../../domain/datas';
import { Icone } from '../comum/Icone';

export function NavegadorDia({ data, hoje, setData }: { data: string; hoje: string; setData: (d: string) => void }) {
  const ehHoje = data === hoje;
  return (
    <div className="navegador-dia" role="group" aria-label="Escolher o dia">
      <button type="button" className="botao botao--icone" onClick={() => setData(somarDias(data, -1))} aria-label="Dia anterior">
        <Icone nome="anterior" />
      </button>
      <div className="navegador-dia__rotulo">
        <span className="navegador-dia__dia" aria-live="polite">{rotuloDia(data, hoje)}</span>
        {!ehHoje && <span className="suave pequeno">{formatarDataCompleta(data)}</span>}
      </div>
      <button
        type="button"
        className="botao botao--icone"
        onClick={() => setData(somarDias(data, 1))}
        disabled={data >= hoje}
        aria-label="Próximo dia"
      >
        <Icone nome="proximo" />
      </button>
      {!ehHoje && (
        <button type="button" className="botao botao--texto" onClick={() => setData(hoje)}>Hoje</button>
      )}
    </div>
  );
}
