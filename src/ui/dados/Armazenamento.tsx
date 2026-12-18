import { useEffect, useState } from 'react';
import { espacoUsado, estadoPersistencia, pedirPersistencia, type EstadoPersistencia } from '../../data/persistencia';
import { formatarNumero } from '../../domain/numeros';

const TEXTO: Record<EstadoPersistencia, string> = {
  persistente: 'O navegador não vai apagar seus dados para liberar espaço.',
  'nao-persistente': 'O navegador pode apagar seus dados se o aparelho ficar sem espaço. Mantenha backups em dia.',
  indisponivel: 'Este navegador não informa se os dados são mantidos. Mantenha backups em dia.',
};

export function Armazenamento() {
  const [estado, setEstado] = useState<EstadoPersistencia | null>(null);
  const [usado, setUsado] = useState<number | null>(null);

  useEffect(() => {
    let ativo = true;
    void Promise.all([estadoPersistencia(), espacoUsado()]).then(([e, u]) => {
      if (ativo) { setEstado(e); setUsado(u); }
    });
    return () => { ativo = false; };
  }, []);

  return (
    <section className="secao" aria-labelledby="titulo-armazenamento">
      <h2 id="titulo-armazenamento" className="secao__titulo">Armazenamento neste aparelho</h2>
      <div className="cartao pilha">
        <p role="status">{estado ? TEXTO[estado] : 'Verificando…'}</p>
        {usado !== null && <p className="suave pequeno">Espaço usado pelo app: {formatarNumero(usado / 1_048_576, 1)} MB.</p>}
        {estado === 'nao-persistente' && (
          <div>
            <button type="button" className="botao botao--secundario" onClick={() => void pedirPersistencia().then(setEstado)}>
              Pedir para manter os dados
            </button>
            <p className="campo__ajuda">No iPhone, instalar o app na tela inicial ajuda o Safari a manter os dados.</p>
          </div>
        )}
      </div>
    </section>
  );
}
