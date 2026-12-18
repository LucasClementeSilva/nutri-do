import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import type { AlimentoFonte } from '../../data/fonte-alimentos';
import { recentesEFrequentes, type Atalho } from '../../domain/atalhos';
import { rotuloDia, somarDias } from '../../domain/datas';
import { sugerirRefeicao } from '../../domain/refeicoes';
import { useServicos } from '../app/contexto';
import { voltar } from '../app/rotas';
import type { PropsTela } from '../app/tipos';
import { Cabecalho } from '../comum/Cabecalho';
import { useToast } from '../comum/Toast';
import { Valor } from '../comum/Valor';
import { FormQuantidade, type EscolhaRegistro } from './FormQuantidade';
import { useBusca } from './useBusca';

interface Selecao {
  alimento: AlimentoFonte;
  quantidade: number;
}

export function TelaRegistrar({ data, hoje, navegar }: PropsTela) {
  const { repos, fonte } = useServicos();
  const mostrarToast = useToast();
  const idBusca = useId();
  const campoBusca = useRef<HTMLInputElement>(null);
  const [termo, setTermo] = useState('');
  const [selecao, setSelecao] = useState<Selecao | null>(null);
  const { resultados, carregando } = useBusca(termo);

  const ultimos = useLiveQuery(() => repos.registros.listarIntervalo(somarDias(hoje, -30), hoje), [hoje]);
  const atalhos = useMemo(() => recentesEFrequentes(ultimos ?? []), [ultimos]);

  useEffect(() => {
    if (!selecao) campoBusca.current?.focus();
  }, [selecao]);

  function escolher(alimento: AlimentoFonte, quantidade?: number) {
    const ultimo = atalhos.recentes.find((a) => a.origem === alimento.origem && a.alimentoId === alimento.id);
    setSelecao({ alimento, quantidade: quantidade ?? ultimo?.ultimaQuantidade ?? 100 });
  }

  async function escolherAtalho(a: Atalho) {
    // Usa os dados atuais do alimento; se ele não existir mais, usa a cópia do último registro.
    const atual = await fonte.obter(a.alimentoId).catch(() => undefined);
    escolher(atual ?? { id: a.alimentoId, origem: a.origem, nome: a.nome, categoria: '', unidade: a.unidade, por100: a.por100 }, a.ultimaQuantidade);
  }

  async function confirmar({ quantidade, refeicao }: EscolhaRegistro) {
    if (!selecao) return;
    const { alimento } = selecao;
    const r = await repos.registros.adicionar({
      data, refeicao, alimentoId: alimento.id, origem: alimento.origem, nome: alimento.nome,
      unidade: alimento.unidade, quantidade, por100: alimento.por100,
    });
    mostrarToast(`Adicionado em ${refeicao}.`, { rotulo: 'Desfazer', executar: () => repos.registros.excluir(r.id) });
    setSelecao(null);
    setTermo('');
  }

  return (
    <>
      <Cabecalho
        titulo={data === hoje ? 'Adicionar' : `Adicionar · ${rotuloDia(data, hoje)}`}
        aoVoltar={() => voltar(navegar)}
      />

      {selecao ? (
        <FormQuantidade
          key={`${selecao.alimento.origem}:${selecao.alimento.id}`}
          alimento={selecao.alimento}
          quantidadeInicial={selecao.quantidade}
          refeicaoInicial={sugerirRefeicao(new Date())}
          aoConfirmar={confirmar}
          aoCancelar={() => setSelecao(null)}
        />
      ) : (
        <div className="pilha">
          <div className="campo">
            <label className="campo__rotulo" htmlFor={idBusca}>Buscar alimento</label>
            <input
              ref={campoBusca}
              id={idBusca}
              className="entrada"
              type="search"
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              enterKeyHint="search"
              maxLength={120}
              placeholder="ex.: arroz cozido, frango grelhado"
              value={termo}
              onChange={(e) => setTermo(e.target.value)}
              onKeyDown={(e) => {
                const primeiro = resultados[0];
                if (e.key === 'Enter' && primeiro) {
                  e.preventDefault();
                  escolher(primeiro);
                }
              }}
            />
          </div>

          {termo.trim() !== '' ? (
            <section aria-label="Resultados da busca">
              <p className="visualmente-oculto" role="status">
                {carregando ? 'Buscando…' : `${resultados.length} resultado(s).`}
              </p>
              {!carregando && resultados.length === 0 && (
                <p className="suave">Nada encontrado. Tente outras palavras ou cadastre em “Meus alimentos”.</p>
              )}
              <ul className="lista cartao lista--compacta">
                {resultados.map((a) => (
                  <li key={`${a.origem}:${a.id}`}>
                    <button type="button" className="item-alimento" onClick={() => escolher(a)}>
                      <span className="item-alimento__nome">
                        {a.nome} {a.origem === 'proprio' && <span className="selo">meu</span>}
                      </span>
                      <span className="item-alimento__detalhe">
                        {a.origem === 'proprio' ? 'Meu alimento' : a.categoria} ·{' '}
                        <Valor valor={a.por100.kcal} casas={0} unidade={`kcal/100 ${a.unidade}`} />
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ) : (
            <>
              <ListaAtalhos titulo="Recentes" itens={atalhos.recentes} aoEscolher={escolherAtalho} />
              <ListaAtalhos titulo="Frequentes" itens={atalhos.frequentes} aoEscolher={escolherAtalho} />
            </>
          )}

          <button type="button" className="botao botao--secundario botao--bloco" onClick={() => navegar('dia')}>
            Concluir
          </button>
        </div>
      )}
    </>
  );
}

function ListaAtalhos({ titulo, itens, aoEscolher }: { titulo: string; itens: Atalho[]; aoEscolher: (a: Atalho) => void }) {
  if (itens.length === 0) return null;
  return (
    <section className="secao">
      <h2 className="secao__titulo">{titulo}</h2>
      <ul className="lista cartao lista--compacta">
        {itens.map((a) => (
          <li key={`${a.origem}:${a.alimentoId}`}>
            <button type="button" className="item-alimento" onClick={() => aoEscolher(a)}>
              <span className="item-alimento__nome">{a.nome}</span>
              <span className="item-alimento__detalhe">
                Última vez: <Valor valor={a.ultimaQuantidade} unidade={a.unidade} />
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
