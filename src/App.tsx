import { useEffect, useState } from 'react';
import { estadoPersistencia, pedirPersistencia } from './data/persistencia';
import { criarServicos } from './data/instancia';
import { ProvedorServicos } from './ui/app/contexto';
import { Shell } from './ui/app/Shell';
import { ProvedorToast } from './ui/comum/Toast';

export function App() {
  const [servicos] = useState(criarServicos);

  // Pede armazenamento persistente quando já há dados a proteger (sem incomodar no primeiro acesso).
  useEffect(() => {
    void (async () => {
      if ((await estadoPersistencia()) === 'nao-persistente' && (await servicos.backup.temDados())) await pedirPersistencia();
    })().catch(() => undefined);
  }, [servicos]);
  return (
    <ProvedorServicos servicos={servicos}>
      <ProvedorToast>
        <Shell />
      </ProvedorToast>
    </ProvedorServicos>
  );
}
