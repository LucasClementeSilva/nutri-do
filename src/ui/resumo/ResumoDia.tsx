import { useLiveQuery } from 'dexie-react-hooks';
import { avaliarDia, faixa, metaVigente, restante, type Faixa } from '../../domain/metas';
import { formatarNumero, formatarPct } from '../../domain/numeros';
import { totaisDe } from '../../domain/nutrientes';
import type { Registro } from '../../domain/tipos';
import { useServicos } from '../app/contexto';
import type { Rota } from '../app/rotas';
import { Valor } from '../comum/Valor';

const TEXTO_FAIXA: Record<Faixa, string> = { abaixo: 'abaixo da meta', 'na-meta': 'na meta', acima: 'acima da meta' };

export function ResumoDia({ data, registros, navegar }: { data: string; registros: Registro[] | undefined; navegar: (r: Rota) => void }) {
  const { repos } = useServicos();
  const metas = useLiveQuery(() => repos.metas.listar(), []);
  if (!registros || !metas) return <div className="cartao resumo resumo--carregando" aria-hidden="true" />;

  const totais = totaisDe(registros);
  const v = totais.valores;
  const meta = metaVigente(metas, data);
  const temRegistros = registros.length > 0;

  if (!meta) {
    return (
      <section className="cartao resumo" aria-label="Resumo do dia">
        <p className="resumo__total">
          <Valor valor={v.kcal} casas={0} unidade="kcal" incompleto={totais.incompletos.kcal} />
        </p>
        <p className="suave">Sem meta para este dia.</p>
        <button type="button" className="botao botao--secundario" onClick={() => navegar('metas')}>Definir meta</button>
        <Macros totais={totais} />
      </section>
    );
  }

  const avaliacao = avaliarDia(totais, meta, temRegistros);
  const falta = restante(meta.kcal, v.kcal);
  const situacao = temRegistros ? faixa(v.kcal, meta.kcal, meta.toleranciaPct) : null;

  return (
    <section className="cartao resumo" aria-label="Resumo do dia">
      <div className="resumo__topo">
        <Anel consumido={v.kcal} meta={meta.kcal} situacao={situacao} />
        <div className="resumo__texto">
          <p className="resumo__total">
            <Valor valor={v.kcal} casas={0} incompleto={totais.incompletos.kcal} />
            <span className="suave"> / {formatarNumero(meta.kcal, 0)} kcal</span>
          </p>
          <p className={situacao ? `faixa faixa--${situacao}` : 'suave'}>
            {falta >= 0
              ? `Faltam ${formatarNumero(falta, 0)} kcal`
              : `Passou ${formatarNumero(-falta, 0)} kcal`}
          </p>
          {situacao && (
            <p className="pequeno">
              {avaliacao.naMeta ? 'Dia na meta' : `Energia ${TEXTO_FAIXA[situacao]}`}
              {' '}(±{formatarNumero(meta.toleranciaPct, 1)}%)
            </p>
          )}
        </div>
      </div>
      <Macros totais={totais} meta={meta} />
      {(meta.fibraMinG !== undefined || meta.sodioMaxMg !== undefined) && temRegistros && (
        <ul className="indicadores pequeno">
          {meta.fibraMinG !== undefined && (
            <li className={avaliacao.fibraAtingida ? 'faixa--na-meta' : 'faixa--abaixo'}>
              Fibras: <Valor valor={v.fib} unidade="g" incompleto={totais.incompletos.fib} /> de no mínimo {formatarNumero(meta.fibraMinG, 0)} g
            </li>
          )}
          {meta.sodioMaxMg !== undefined && (
            <li className={avaliacao.sodioDentro ? 'faixa--na-meta' : 'faixa--acima'}>
              Sódio: <Valor valor={v.na} casas={0} unidade="mg" incompleto={totais.incompletos.na} /> de no máximo {formatarNumero(meta.sodioMaxMg, 0)} mg
            </li>
          )}
        </ul>
      )}
    </section>
  );
}

function Anel({ consumido, meta, situacao }: { consumido: number; meta: number; situacao: Faixa | null }) {
  const raio = 52;
  const circunferencia = 2 * Math.PI * raio;
  const fracao = meta > 0 ? Math.min(consumido / meta, 1) : 0;
  const pct = meta > 0 ? (consumido / meta) * 100 : 0;
  return (
    <svg
      className={`anel anel--${situacao ?? 'vazio'}`}
      viewBox="0 0 120 120"
      width="112"
      height="112"
      role="img"
      aria-label={`${formatarNumero(consumido, 0)} de ${formatarNumero(meta, 0)} kcal, ${formatarPct(pct)}% da meta`}
    >
      <circle className="anel__trilho" cx="60" cy="60" r={raio} fill="none" strokeWidth="12" />
      <circle
        className="anel__progresso"
        cx="60" cy="60" r={raio} fill="none" strokeWidth="12" strokeLinecap="round"
        strokeDasharray={`${fracao * circunferencia} ${circunferencia}`}
        transform="rotate(-90 60 60)"
      />
      <text x="60" y="66" textAnchor="middle" className="anel__texto">{formatarPct(pct)}%</text>
    </svg>
  );
}

const MACROS = [
  { chave: 'p', nome: 'Proteína', meta: 'proteinaG' },
  { chave: 'c', nome: 'Carboidratos', meta: 'carboG' },
  { chave: 'f', nome: 'Gorduras', meta: 'gorduraG' },
] as const;

function Macros({ totais, meta }: { totais: ReturnType<typeof totaisDe>; meta?: Parameters<typeof avaliarDia>[1] }) {
  return (
    <ul className="macros">
      {MACROS.map(({ chave, nome, meta: campo }) => {
        const valor = totais.valores[chave];
        const alvo = meta?.[campo];
        const f = alvo !== undefined && meta ? faixa(valor, alvo, meta.toleranciaPct) : null;
        const pct = alvo ? Math.min((valor / alvo) * 100, 100) : 0;
        return (
          <li key={chave} className="macro">
            <div className="macro__topo">
              <span>{nome}</span>
              <span className="numero">
                <Valor valor={valor} incompleto={totais.incompletos[chave]} />
                {alvo !== undefined ? ` / ${formatarNumero(alvo, 0)} g` : ' g'}
              </span>
            </div>
            {alvo !== undefined && (
              <div
                className="barra"
                role="meter"
                aria-label={`${nome}: ${formatarNumero(valor, 0)} de ${formatarNumero(alvo, 0)} g`}
                aria-valuemin={0}
                aria-valuemax={alvo}
                aria-valuenow={Math.round(valor)}
              >
                <div className={`barra__preenchimento faixa-fundo--${f ?? 'vazio'}`} style={{ width: `${pct}%` }} />
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
