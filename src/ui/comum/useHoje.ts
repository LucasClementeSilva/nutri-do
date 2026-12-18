import { useEffect, useState } from 'react';
import { hoje as hojeLocal } from '../../domain/datas';

/** Data de hoje (fuso local), atualizada ao virar o dia e ao voltar para o app. */
export function useHoje(): string {
  const [hoje, setHoje] = useState(hojeLocal);
  useEffect(() => {
    const atualizar = () => setHoje(hojeLocal());
    const timer = window.setInterval(atualizar, 60_000);
    document.addEventListener('visibilitychange', atualizar);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', atualizar);
    };
  }, []);
  return hoje;
}
