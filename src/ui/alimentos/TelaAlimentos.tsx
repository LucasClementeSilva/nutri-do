import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import type { AlimentoProprio } from '../../domain/tipos';
import { useServicos } from '../app/contexto';
import { voltar } from '../app/rotas';
import type { PropsTela } from '../app/tipos';
import { Cabecalho } from '../comum/Cabecalho';
import { Icone } from '../comum/Icone';
import { useToast } from '../comum/Toast';
import { Valor } from '../comum/Valor';
import { FormAlimento } from './FormAlimento';

type Modo = { tipo: 'lista' } | { tipo: 'novo' } | { tipo: 'editar'; alimento: AlimentoProprio };

export default function TelaAlimentos({ navegar }: PropsTela) {
  const { repos } = useServicos();
  const mostrarToast = useToast();
  const alimentos = useLiveQuery(() => repos.alimentosProprios.listar(), []);
  const [modo, setModo] = useState<Modo>({ tipo: 'lista' });

  async function excluir(a: AlimentoProprio) {
    await repos.alimentosProprios.excluir(a.id);
    mostrarToast(`${a.nome} excluído.`, { rotulo: 'Desfazer', executar: () => repos.alimentosProprios.restaurar(a.id) });
  }

  if (modo.tipo !== 'lista') {
    const editando = modo.tipo === 'editar' ? modo.alimento : undefined;
    return (
      <>
        <Cabecalho titulo={editando ? 'Editar alimento' : 'Novo alimento'} aoVoltar={() => setModo({ tipo: 'lista' })} />
        <FormAlimento
          {...(editando ? { alimento: editando } : {})}
          aoCancelar={() => setModo({ tipo: 'lista' })}
          aoSalvar={async (dados) => {
            if (editando) await repos.alimentosProprios.atualizar(editando.id, dados);
            else await repos.alimentosProprios.adicionar(dados);
            mostrarToast('Alimento salvo.');
            setModo({ tipo: 'lista' });
          }}
        />
        {editando && (
          <p className="suave pequeno secao">Registros antigos guardam os valores da época e não mudam.</p>
        )}
      </>
    );
  }

  return (
    <>
      <Cabecalho titulo="Meus alimentos" aoVoltar={() => voltar(navegar)} />
      <p className="suave pequeno">
        Cadastre pelo rótulo o que não está na TACO. Eles aparecem primeiro na busca.
      </p>
      <button type="button" className="botao botao--primario secao" onClick={() => setModo({ tipo: 'novo' })}>
        <Icone nome="adicionar" /> Novo alimento
      </button>
      {alimentos && alimentos.length > 0 && (
        <ul className="lista cartao lista--compacta secao">
          {alimentos.map((a) => (
            <li key={a.id} className="item-registro">
              <div className="item-registro__texto">
                <p className="item-registro__nome">{a.nome}</p>
                <p className="suave pequeno">
                  <Valor valor={a.por100.kcal} casas={0} unidade="kcal" /> em 100 {a.unidade}
                </p>
              </div>
              <button type="button" className="botao botao--icone" onClick={() => setModo({ tipo: 'editar', alimento: a })} aria-label={`Editar ${a.nome}`}>
                <Icone nome="editar" />
              </button>
              <button type="button" className="botao botao--icone" onClick={() => void excluir(a)} aria-label={`Excluir ${a.nome}`}>
                <Icone nome="excluir" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {alimentos?.length === 0 && <p className="suave secao">Nenhum alimento cadastrado.</p>}
    </>
  );
}
