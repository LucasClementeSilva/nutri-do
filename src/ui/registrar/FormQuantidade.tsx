import { useId, useState, type FormEvent } from 'react';
import type { AlimentoFonte } from '../../data/fonte-alimentos';
import { escalar } from '../../domain/nutrientes';
import { lerDecimal, formatarNumero } from '../../domain/numeros';
import { REFEICOES, type Refeicao } from '../../domain/tipos';
import { LIMITES } from '../../domain/validacao';
import { Valor } from '../comum/Valor';

export interface EscolhaRegistro {
  quantidade: number;
  refeicao: Refeicao;
}

export function FormQuantidade({ alimento, quantidadeInicial, refeicaoInicial, aoConfirmar, aoCancelar }: {
  alimento: AlimentoFonte;
  quantidadeInicial: number;
  refeicaoInicial: Refeicao;
  aoConfirmar: (escolha: EscolhaRegistro) => Promise<void>;
  aoCancelar: () => void;
}) {
  const id = useId();
  const [texto, setTexto] = useState(formatarNumero(quantidadeInicial, 1));
  const [refeicao, setRefeicao] = useState<Refeicao>(refeicaoInicial);
  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);

  const quantidade = lerDecimal(texto);
  const valida = quantidade !== null && quantidade > 0 && quantidade <= LIMITES.quantidadeMax;
  const previa = valida ? escalar(alimento.por100, quantidade) : null;

  async function enviar(e: FormEvent) {
    e.preventDefault();
    if (!valida || quantidade === null) {
      setErro(`Informe uma quantidade maior que 0 e até ${formatarNumero(LIMITES.quantidadeMax, 0)} ${alimento.unidade}.`);
      return;
    }
    setErro('');
    setEnviando(true);
    try {
      await aoConfirmar({ quantidade, refeicao });
    } catch {
      setErro('Não foi possível adicionar. Tente de novo.');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <form className="cartao formulario" onSubmit={enviar} aria-labelledby={`${id}-nome`} noValidate>
      <div>
        <h2 id={`${id}-nome`} className="secao__titulo">{alimento.nome}</h2>
        <p className="suave pequeno">
          {alimento.origem === 'proprio' ? 'Meu alimento' : alimento.categoria} ·{' '}
          <Valor valor={alimento.por100.kcal} casas={0} unidade="kcal" /> em 100 {alimento.unidade}
        </p>
      </div>

      {alimento.por100.kcal === null && (
        <p className="aviso pequeno">
          A TACO não traz a energia deste alimento (amostra em reavaliação). Para contar as calorias, cadastre-o em
          “Meus alimentos” com os dados do rótulo.
        </p>
      )}

      <div className="grade-2">
        <div className="campo">
          <label className="campo__rotulo" htmlFor={`${id}-qtd`}>Quantidade</label>
          <div className="entrada--com-unidade">
            <input
              id={`${id}-qtd`}
              className="entrada numero"
              type="text"
              inputMode="decimal"
              autoComplete="off"
              enterKeyHint="done"
              maxLength={8}
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              onFocus={(e) => e.target.select()}
              aria-invalid={erro ? true : undefined}
              aria-describedby={erro ? `${id}-erro` : undefined}
              autoFocus
            />
            <span aria-hidden="true">{alimento.unidade}</span>
            <span className="visualmente-oculto">{alimento.unidade === 'g' ? 'gramas' : 'mililitros'}</span>
          </div>
        </div>
        <div className="campo">
          <label className="campo__rotulo" htmlFor={`${id}-ref`}>Refeição</label>
          <select id={`${id}-ref`} className="entrada" value={refeicao} onChange={(e) => setRefeicao(e.target.value as Refeicao)}>
            {REFEICOES.map((r) => <option key={r} value={r}>{r}</option>)}
          </select>
        </div>
      </div>

      {erro && <p id={`${id}-erro`} className="campo__erro" role="alert">{erro}</p>}

      <dl className="previa" aria-live="polite">
        <div><dt>Energia</dt><dd><Valor valor={previa?.kcal ?? null} casas={0} unidade="kcal" /></dd></div>
        <div><dt>Proteína</dt><dd><Valor valor={previa?.p ?? null} unidade="g" /></dd></div>
        <div><dt>Carboidratos</dt><dd><Valor valor={previa?.c ?? null} unidade="g" /></dd></div>
        <div><dt>Gorduras</dt><dd><Valor valor={previa?.f ?? null} unidade="g" /></dd></div>
      </dl>

      <div className="acoes">
        <button type="submit" className="botao botao--primario" disabled={enviando}>Adicionar</button>
        <button type="button" className="botao botao--secundario" onClick={aoCancelar}>Cancelar</button>
      </div>
    </form>
  );
}
