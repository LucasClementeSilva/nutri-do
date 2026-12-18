import { useLiveQuery } from 'dexie-react-hooks';
import { precisaLembrarBackup } from '../../domain/backup';
import { useServicos } from '../app/contexto';
import type { Rota } from '../app/rotas';

/** Aviso discreto quando há dados e o último backup tem mais de 7 dias (ou nunca foi feito). */
export function LembreteBackup({ navegar }: { navegar: (r: Rota) => void }) {
  const { repos, backup } = useServicos();
  const mostrar = useLiveQuery(async () => {
    const [ultimo, temDados] = await Promise.all([repos.config.obterUltimoBackupEm(), backup.temDados()]);
    return precisaLembrarBackup(ultimo, Date.now(), temDados);
  }, []);
  if (!mostrar) return null;
  return (
    <div className="aviso lembrete">
      <p className="pequeno">Seus dados ficam só neste aparelho e o último backup tem mais de 7 dias (ou ainda não foi feito).</p>
      <button type="button" className="botao botao--texto" onClick={() => navegar('dados')}>Fazer backup</button>
    </div>
  );
}
