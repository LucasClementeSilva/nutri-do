import { useState, type FormEvent } from 'react';
import { useServicos } from '../app/contexto';
import type { Rota } from '../app/rotas';
import { CampoTexto } from '../comum/Campo';
import { useToast } from '../comum/Toast';

const PALAVRA = 'APAGAR';

export function ApagarTudo({ navegar }: { navegar: (r: Rota) => void }) {
  const { backup } = useServicos();
  const mostrarToast = useToast();
  const [texto, setTexto] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState('');
  const confirmado = texto.trim().toUpperCase() === PALAVRA;

  async function apagar(e: FormEvent) {
    e.preventDefault();
    if (!confirmado) return;
    setOcupado(true);
    try {
      await backup.apagarTudo();
      setTexto('');
      mostrarToast('Todos os seus dados foram apagados deste aparelho.');
      navegar('dia');
    } catch {
      setErro('Não foi possível apagar. Tente de novo.');
    } finally {
      setOcupado(false);
    }
  }

  return (
    <section className="secao" aria-labelledby="titulo-apagar">
      <h2 id="titulo-apagar" className="secao__titulo">Apagar todos os meus dados</h2>
      <form className="cartao formulario" onSubmit={apagar} noValidate>
        <p className="pequeno">
          Apaga de vez deste aparelho todos os registros, alimentos próprios, metas, perfil e a data do último backup. Não dá para
          desfazer. Backups que você já baixou não são afetados.
        </p>
        <CampoTexto rotulo={`Para confirmar, digite ${PALAVRA}`} value={texto} onChange={(e) => setTexto(e.target.value)}
          autoComplete="off" autoCapitalize="characters" spellCheck={false} />
        {erro && <p className="campo__erro" role="alert">{erro}</p>}
        <button type="submit" className="botao botao--perigo" disabled={!confirmado || ocupado}>
          {ocupado ? 'Apagando…' : 'Apagar tudo'}
        </button>
      </form>
    </section>
  );
}
