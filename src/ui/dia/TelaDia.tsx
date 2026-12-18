import { useLiveQuery } from 'dexie-react-hooks';
import { somarDias } from '../../domain/datas';
import { totaisDe } from '../../domain/nutrientes';
import { agruparPorRefeicao } from '../../domain/refeicoes';
import type { Refeicao, Registro } from '../../domain/tipos';
import { useServicos } from '../app/contexto';
import type { PropsTela } from '../app/tipos';
import { Cabecalho } from '../comum/Cabecalho';
import { Icone } from '../comum/Icone';
import { useToast } from '../comum/Toast';
import { Valor } from '../comum/Valor';
import { ResumoDia } from '../resumo/ResumoDia';
import { ItemRegistro } from './ItemRegistro';
import { LembreteBackup } from './LembreteBackup';
import { NavegadorDia } from './NavegadorDia';

export function TelaDia({ data, hoje, setData, navegar }: PropsTela) {
  const { repos } = useServicos();
  const mostrarToast = useToast();
  const ontem = somarDias(data, -1);
  const registros = useLiveQuery(() => repos.registros.listarPorData(data), [data]);
  const deOntem = useLiveQuery(() => repos.registros.listarPorData(ontem), [ontem]);

  async function excluir(r: Registro) {
    await repos.registros.excluir(r.id);
    mostrarToast(`${r.nome} excluído.`, { rotulo: 'Desfazer', executar: () => repos.registros.restaurar(r.id) });
  }

  async function repetir(refeicao: Refeicao) {
    const n = await repos.registros.copiarRefeicao(ontem, data, refeicao);
    mostrarToast(`${n} item(ns) copiado(s) para ${refeicao}.`);
  }

  const carregado = registros !== undefined;
  const grupos = agruparPorRefeicao(registros ?? []);
  const gruposOntem = new Map(agruparPorRefeicao(deOntem ?? []));

  return (
    <>
      <Cabecalho titulo="Nutri.do" />
      <LembreteBackup navegar={navegar} />
      <NavegadorDia data={data} hoje={hoje} setData={setData} />

      <ResumoDia data={data} registros={registros} navegar={navegar} />

      {carregado && registros.length === 0 && (
        <div className="cartao vazio">
          <p>Nada registrado neste dia.</p>
          <button type="button" className="botao botao--primario" onClick={() => navegar('registrar')}>
            <Icone nome="adicionar" /> Adicionar alimento
          </button>
        </div>
      )}

      {grupos.map(([refeicao, itens], indice) => {
        const ontemItens = gruposOntem.get(refeicao) ?? [];
        if (itens.length === 0 && ontemItens.length === 0) return null;
        const subtotal = totaisDe(itens);
        return (
          <section key={refeicao} className="secao" aria-labelledby={`ref-${indice}`}>
            <div className="secao__topo">
              <h2 id={`ref-${indice}`} className="secao__titulo">{refeicao}</h2>
              {itens.length > 0 && (
                <span className="suave">
                  <Valor valor={subtotal.valores.kcal} casas={0} unidade="kcal" incompleto={subtotal.incompletos.kcal} />
                </span>
              )}
            </div>
            {itens.length > 0 ? (
              <ul className="lista cartao lista--compacta">
                {itens.map((r) => (
                  <li key={r.id}>
                    <ItemRegistro
                      registro={r}
                      aoSalvar={(alteracao) => repos.registros.atualizar(r.id, alteracao)}
                      aoExcluir={() => void excluir(r)}
                    />
                  </li>
                ))}
              </ul>
            ) : (
              <button type="button" className="botao botao--secundario" onClick={() => void repetir(refeicao)}>
                <Icone nome="repetir" /> Repetir {refeicao.toLowerCase()} de ontem ({ontemItens.length})
              </button>
            )}
          </section>
        );
      })}

      {carregado && registros.length > 0 && (
        <p className="secao">
          <button type="button" className="botao botao--texto" onClick={() => navegar('micros')}>
            Ver micronutrientes do dia
          </button>
        </p>
      )}

      <button type="button" className="botao botao--primario botao-flutuante" onClick={() => navegar('registrar')}>
        <Icone nome="adicionar" /> Adicionar
      </button>
    </>
  );
}
