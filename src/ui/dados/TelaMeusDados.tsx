import { useLiveQuery } from 'dexie-react-hooks';
import { useServicos } from '../app/contexto';
import { voltar } from '../app/rotas';
import type { PropsTela } from '../app/tipos';
import { Cabecalho } from '../comum/Cabecalho';
import { ApagarTudo } from './ApagarTudo';
import { Armazenamento } from './Armazenamento';
import { Exportar } from './Exportar';
import { Importar } from './Importar';

export default function TelaMeusDados({ navegar }: PropsTela) {
  const { repos } = useServicos();
  const ultimoBackupEm = useLiveQuery(async () => (await repos.config.obterUltimoBackupEm()) ?? null, []);

  return (
    <>
      <Cabecalho titulo="Meus dados" aoVoltar={() => voltar(navegar)} />
      <p className="suave pequeno">
        Seus dados são seus: leve-os para onde quiser ou apague-os quando quiser.
      </p>
      <Exportar ultimoBackupEm={ultimoBackupEm ?? undefined} />
      <Importar />
      <Armazenamento />
      <ApagarTudo navegar={navegar} />
    </>
  );
}
