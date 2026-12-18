import { useLiveQuery } from 'dexie-react-hooks';
import { CHAVES_MICROS, percentualDRI, referenciasDRI, statusDRI, type Referencia, type StatusDRI } from '../../domain/dri';
import { formatarNumero, formatarPct } from '../../domain/numeros';
import { totaisDe } from '../../domain/nutrientes';
import { INFO_NUTRIENTES } from '../../domain/rotulos';
import { useServicos } from '../app/contexto';
import { voltar } from '../app/rotas';
import type { PropsTela } from '../app/tipos';
import { Cabecalho } from '../comum/Cabecalho';
import { Valor } from '../comum/Valor';
import { NavegadorDia } from '../dia/NavegadorDia';

const TEXTO_STATUS: Record<StatusDRI, string> = {
  atingido: 'Recomendação atingida',
  abaixo: 'Abaixo da recomendação',
  'dentro-do-limite': 'Dentro do limite',
  'acima-do-limite': 'Acima do limite',
  'sem-referencia': 'Sem valor de referência',
};

const CLASSE_STATUS: Record<StatusDRI, string> = {
  atingido: 'na-meta', abaixo: 'abaixo', 'dentro-do-limite': 'na-meta', 'acima-do-limite': 'acima', 'sem-referencia': 'vazio',
};

function casasPara(unidade: string, valor: number) {
  return unidade === 'mg' && valor < 10 ? 2 : unidade === 'µg' || valor >= 100 ? 0 : 1;
}

export default function TelaMicros({ data, hoje, setData, navegar }: PropsTela) {
  const { repos } = useServicos();
  const registros = useLiveQuery(() => repos.registros.listarPorData(data), [data]);
  const perfil = useLiveQuery(async () => (await repos.config.obterPerfil()) ?? null, []);

  if (registros === undefined || perfil === undefined) {
    return <Cabecalho titulo="Micronutrientes" aoVoltar={() => voltar(navegar)} />;
  }

  if (perfil === null) {
    return (
      <>
        <Cabecalho titulo="Micronutrientes" aoVoltar={() => voltar(navegar)} />
        <div className="aviso">
          <p>As recomendações dependem de sexo e idade. Preencha seu perfil para ver os percentuais.</p>
          <button type="button" className="botao botao--primario" onClick={() => navegar('perfil')}>Preencher perfil</button>
        </div>
      </>
    );
  }

  const totais = totaisDe(registros);
  const refs = referenciasDRI(perfil);
  const algumIncompleto = CHAVES_MICROS.some((k) => totais.incompletos[k]);

  return (
    <>
      <Cabecalho titulo="Micronutrientes" aoVoltar={() => voltar(navegar)} />
      <NavegadorDia data={data} hoje={hoje} setData={setData} />

      {registros.length === 0 ? (
        <p className="suave">Nada registrado neste dia.</p>
      ) : (
        <ul className="lista cartao micros">
          {CHAVES_MICROS.map((k) => (
            <ItemMicro key={k} nome={INFO_NUTRIENTES[k].nome} unidade={INFO_NUTRIENTES[k].unidade}
              valor={totais.valores[k]} incompleto={totais.incompletos[k]} referencia={refs[k]} />
          ))}
        </ul>
      )}

      <div className="pequeno suave secao pilha">
        {algumIncompleto && (
          <p>
            <abbr className="asterisco" title="subestimado">*</abbr> Total possivelmente subestimado: a TACO não traz esse
            nutriente para algum alimento do dia.
          </p>
        )}
        <p>
          Referências: Ingestão Diária de Referência (DRI) para adultos, por sexo e faixa etária (National Academies).
          Sódio é um limite máximo (2.300 mg). Colesterol não tem valor de referência.
        </p>
        <p>
          A vitamina B3 da TACO é a niacina pré-formada; a recomendação inclui a niacina produzida a partir do triptofano, por
          isso o percentual tende a ficar abaixo do real.
        </p>
      </div>
    </>
  );
}

function ItemMicro({ nome, unidade, valor, incompleto, referencia }: {
  nome: string; unidade: string; valor: number; incompleto: boolean; referencia: Referencia;
}) {
  const pct = percentualDRI(valor, referencia);
  const status = statusDRI(valor, referencia);
  return (
    <li className="micro">
      <div className="macro__topo">
        <span>{nome}</span>
        <span>
          <Valor valor={valor} casas={casasPara(unidade, valor)} unidade={unidade} incompleto={incompleto} />
          {pct !== null && <strong className="micro__pct"> {formatarPct(pct)}%</strong>}
        </span>
      </div>
      {referencia.tipo !== 'sem-referencia' && (
        <div className="barra" role="meter" aria-label={`${nome}: ${formatarPct(pct ?? 0)}% ${referencia.tipo === 'maximo' ? 'do limite' : 'da recomendação'}`}
          aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(Math.min(pct ?? 0, 100))}>
          <div className={`barra__preenchimento faixa-fundo--${CLASSE_STATUS[status]}`} style={{ width: `${Math.min(pct ?? 0, 100)}%` }} />
        </div>
      )}
      <p className="suave pequeno">
        {TEXTO_STATUS[status]}
        {referencia.tipo !== 'sem-referencia' &&
          ` · ${referencia.tipo === 'maximo' ? 'limite' : 'recomendação'} ${formatarNumero(referencia.valor, referencia.valor < 10 ? 1 : 0)} ${unidade}`}
      </p>
    </li>
  );
}
