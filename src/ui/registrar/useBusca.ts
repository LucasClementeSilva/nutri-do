import { useEffect, useState } from 'react';
import type { AlimentoFonte } from '../../data/fonte-alimentos';
import { useServicos } from '../app/contexto';

/** Busca com pequeno atraso e descarte de respostas antigas (a última digitação vence). */
export function useBusca(termo: string): { resultados: AlimentoFonte[]; carregando: boolean } {
  const { fonte } = useServicos();
  const [estado, setEstado] = useState<{ termo: string; resultados: AlimentoFonte[] }>({ termo: '', resultados: [] });

  useEffect(() => {
    const t = termo.trim();
    if (t === '') {
      setEstado({ termo: '', resultados: [] });
      return;
    }
    let cancelado = false;
    const timer = window.setTimeout(() => {
      fonte.buscar(t).then(
        (resultados) => { if (!cancelado) setEstado({ termo: t, resultados }); },
        () => { if (!cancelado) setEstado({ termo: t, resultados: [] }); },
      );
    }, 120);
    return () => {
      cancelado = true;
      window.clearTimeout(timer);
    };
  }, [termo, fonte]);

  return { resultados: estado.resultados, carregando: termo.trim() !== '' && estado.termo !== termo.trim() };
}
