import type { Rota } from './rotas';

/** Propriedades comuns a todas as telas. */
export interface PropsTela {
  navegar: (rota: Rota) => void;
  hoje: string;
  /** Dia selecionado (Dia, Registrar e Micronutrientes). */
  data: string;
  setData: (data: string) => void;
}
