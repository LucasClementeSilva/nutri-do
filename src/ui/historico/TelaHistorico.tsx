import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { mapaAvaliacoes, montarSerie } from '../../domain/acompanhamento';
import { formatarDataCompleta, somarDias, ultimosDias } from '../../domain/datas';
import { resumirPeriodo, sequenciaAtual } from '../../domain/metas';
import { formatarNumero } from '../../domain/numeros';
import { useServicos } from '../app/contexto';
import type { PropsTela } from '../app/tipos';
import { Cabecalho } from '../comum/Cabecalho';
import { Valor } from '../comum/Valor';
import { GraficoKcal } from './GraficoKcal';

const PERIODOS = [7, 14, 30] as const;
const DIAS_SEQUENCIA = 366;
const TEXTO_SITUACAO = { abaixo: 'Abaixo', 'na-meta': 'Na meta', acima: 'Acima', 'sem-dados': 'Sem dados', 'sem-meta': 'Sem meta' } as const;

export default function TelaHistorico({ hoje, navegar, setData }: PropsTela) {
  const { repos } = useServicos();
  const [periodo, setPeriodo] = useState<(typeof PERIODOS)[number]>(7);
  const registros = useLiveQuery(() => repos.registros.listarIntervalo(somarDias(hoje, -(DIAS_SEQUENCIA - 1)), hoje), [hoje]);
  const metas = useLiveQuery(() => repos.metas.listar(), []);

  const calculo = useMemo(() => {
    if (!registros || !metas) return null;
    const anoTodo = montarSerie(registros, metas, ultimosDias(hoje, DIAS_SEQUENCIA));
    const serie = anoTodo.slice(-periodo);
    return { serie, resumo: resumirPeriodo(serie), sequencia: sequenciaAtual(mapaAvaliacoes(anoTodo), hoje) };
  }, [registros, metas, hoje, periodo]);

  return (
    <>
      <Cabecalho titulo="Histórico" />
      <fieldset className="grupo-opcoes">
        <legend className="visualmente-oculto">Período</legend>
        {PERIODOS.map((p) => (
          <label key={p} className="opcao">
            <input type="radio" name="periodo" checked={periodo === p} onChange={() => setPeriodo(p)} />
            {p} dias
          </label>
        ))}
      </fieldset>

      {!calculo ? (
        <p className="carregando" role="status">Carregando…</p>
      ) : (
        <>
          <dl className="estatisticas secao">
            <div className="cartao">
              <dt>Média</dt>
              <dd>{calculo.resumo.mediaKcal === null ? '—' : `${formatarNumero(calculo.resumo.mediaKcal, 0)} kcal`}</dd>
              <dd className="suave pequeno">nos dias com registro</dd>
            </div>
            <div className="cartao">
              <dt>Dias na meta</dt>
              <dd>{calculo.resumo.diasNaMeta} de {calculo.resumo.diasComDados}</dd>
              <dd className="suave pequeno">com registro</dd>
            </div>
            <div className="cartao">
              <dt>Sequência atual</dt>
              <dd>{calculo.sequencia} {calculo.sequencia === 1 ? 'dia' : 'dias'}</dd>
              <dd className="suave pequeno">seguidos na meta</dd>
            </div>
          </dl>

          <section className="secao cartao" aria-labelledby="titulo-grafico">
            <h2 id="titulo-grafico" className="secao__titulo">Energia por dia</h2>
            <GraficoKcal serie={calculo.serie} />
            <ul className="legenda pequeno" aria-label="Legenda">
              <li><span className="legenda__cor grafico__barra--abaixo" />Abaixo</li>
              <li><span className="legenda__cor grafico__barra--na-meta" />Na meta</li>
              <li><span className="legenda__cor grafico__barra--acima" />Acima</li>
              <li><span className="legenda__cor grafico__barra--sem-meta" />Sem meta</li>
              <li><span className="legenda__linha" />Meta</li>
            </ul>
            <details>
              <summary>Ver os dados em tabela</summary>
              <table className="tabela pequeno">
                <caption className="visualmente-oculto">Energia e meta por dia</caption>
                <thead><tr><th scope="col">Dia</th><th scope="col">Energia</th><th scope="col">Meta</th><th scope="col">Situação</th></tr></thead>
                <tbody>
                  {[...calculo.serie].reverse().map((p) => (
                    <tr key={p.data}>
                      <th scope="row">
                        <button type="button" className="botao botao--texto" onClick={() => { setData(p.data); navegar('dia'); }}>
                          {formatarDataCompleta(p.data)}
                        </button>
                      </th>
                      <td>{p.avaliacao.kcal === 'sem-dados' ? '—' : <Valor valor={p.kcal} casas={0} incompleto={p.incompleto} />}</td>
                      <td>{p.metaKcal === null ? '—' : formatarNumero(p.metaKcal, 0)}</td>
                      <td>{p.avaliacao.naMeta ? 'Na meta' : TEXTO_SITUACAO[p.avaliacao.kcal]}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </details>
          </section>
          <p className="suave pequeno secao">
            “Na meta” considera a energia e os macronutrientes com meta, dentro da tolerância. Dias sem registro não contam e
            interrompem a sequência; o dia de hoje só entra quando já está na meta.
          </p>
        </>
      )}
    </>
  );
}
