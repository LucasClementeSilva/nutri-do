import { useState } from 'react';
import { criarServicos } from './data/instancia';
import { ProvedorServicos } from './ui/app/contexto';
import { Shell } from './ui/app/Shell';
import { ProvedorToast } from './ui/comum/Toast';

export function App() {
  const [servicos] = useState(criarServicos);
  return (
    <ProvedorServicos servicos={servicos}>
      <ProvedorToast>
        <Shell />
      </ProvedorToast>
    </ProvedorServicos>
  );
}
