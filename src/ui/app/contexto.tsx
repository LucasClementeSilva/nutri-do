import { createContext, useContext, type ReactNode } from 'react';
import type { Servicos } from '../../data/instancia';

const ContextoServicos = createContext<Servicos | null>(null);

export function ProvedorServicos({ servicos, children }: { servicos: Servicos; children: ReactNode }) {
  return <ContextoServicos.Provider value={servicos}>{children}</ContextoServicos.Provider>;
}

export function useServicos(): Servicos {
  const s = useContext(ContextoServicos);
  if (!s) throw new Error('ProvedorServicos ausente.');
  return s;
}
