import { useId, useState, type FormEvent } from 'react';
import { escalar } from '../../domain/nutrientes';
import { formatarNumero, lerDecimal } from '../../domain/numeros';
import { REFEICOES, type Refeicao, type Registro } from '../../domain/tipos';
import { LIMITES } from '../../domain/validacao';
import { Icone } from '../comum/Icone';
import { Valor } from '../comum/Valor';

export function ItemRegistro({ registro, aoSalvar, aoExcluir }: {
  registro: Registro;
  aoSalvar: (alteracao: { quantidade: number; refeicao: Refeicao }) => Promise<void>;
  aoExcluir: () => void;
}) {
  const id = useId();
  const [editando, setEditando] = useState(false);
  const [texto, setTexto] = useState('');
  const [refeicao, setRefeicao] = useState<Refeicao>(registro.refeicao);
  const [erro, setErro] = useState('');
  const kcal = escalar(registro.por100, registro.quantidade).kcal;

  function abrir() {
    setTexto(formatarNumero(registro.quantidade, 1));
    setRefeicao(registro.refeicao);
    setErro('');
    setEditando(true);
  }

  async function salvar(e: FormEvent) {
    e.preventDefault();
    const q = lerDecimal(texto);
    if (q === null || q <= 0 || q > LIMITES.quantidadeMax) {
      setErro(`Informe uma quantidade maior que 0 e até ${formatarNumero(LIMITES.quantidadeMax, 0)}.`);
      return;
    }
    try {
      await aoSalvar({ quantidade: q, refeicao });
      setEditando(false);
    } catch {
      setErro('Não foi possível salvar. Tente de novo.');
    }
  }

  if (editando) {
    return (
      <form className="item-registro item-registro--editando formulario" onSubmit={salvar} noValidate aria-label={`Editar ${registro.nome}`}>
        <p className="item-registro__nome">{registro.nome}</p>
        <div className="grade-2">
          <div className="campo">
            <label className="campo__rotulo" htmlFor={`${id}-q`}>Quantidade ({registro.unidade})</label>
            <input
              id={`${id}-q`} className="entrada numero" type="text" inputMode="decimal" autoComplete="off" maxLength={8}
              value={texto} onChange={(e) => setTexto(e.target.value)} autoFocus
              aria-invalid={erro ? true : undefined} aria-describedby={erro ? `${id}-e` : undefined}
            />
          </div>
          <div className="campo">
            <label className="campo__rotulo" htmlFor={`${id}-r`}>Refeição</label>
            <select id={`${id}-r`} className="entrada" value={refeicao} onChange={(e) => setRefeicao(e.target.value as Refeicao)}>
              {REFEICOES.map((r) => <option key={r} value={r}>{r}</option>)}
            </select>
          </div>
        </div>
        {erro && <p id={`${id}-e`} className="campo__erro" role="alert">{erro}</p>}
        <div className="acoes">
          <button type="submit" className="botao botao--primario">Salvar</button>
          <button type="button" className="botao botao--secundario" onClick={() => setEditando(false)}>Cancelar</button>
        </div>
      </form>
    );
  }

  return (
    <div className="item-registro">
      <div className="item-registro__texto">
        <p className="item-registro__nome">{registro.nome}</p>
        <p className="suave pequeno">
          <Valor valor={registro.quantidade} unidade={registro.unidade} /> · <Valor valor={kcal} casas={0} unidade="kcal" />
        </p>
      </div>
      <button type="button" className="botao botao--icone" onClick={abrir} aria-label={`Editar ${registro.nome}`}>
        <Icone nome="editar" />
      </button>
      <button type="button" className="botao botao--icone" onClick={aoExcluir} aria-label={`Excluir ${registro.nome}`}>
        <Icone nome="excluir" />
      </button>
    </div>
  );
}
