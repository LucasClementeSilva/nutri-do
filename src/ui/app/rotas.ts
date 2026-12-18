import { useCallback, useEffect, useState } from 'react';

/**
 * Navegação pelo hash (#/dia, #/metas...). O hash carrega só o nome da tela:
 * nunca datas, quantidades ou qualquer dado de saúde.
 */
export const ROTAS = ['dia', 'registrar', 'historico', 'metas', 'perfil', 'micros', 'alimentos', 'mais', 'dados', 'privacidade'] as const;
export type Rota = (typeof ROTAS)[number];

const ROTA_INICIAL: Rota = 'dia';

function lerHash(): Rota {
  const nome = window.location.hash.replace(/^#\/?/, '');
  return (ROTAS as readonly string[]).includes(nome) ? (nome as Rota) : ROTA_INICIAL;
}

export function useRota(): [Rota, (rota: Rota) => void] {
  const [rota, setRota] = useState<Rota>(lerHash);

  useEffect(() => {
    const aoMudar = () => setRota(lerHash());
    window.addEventListener('hashchange', aoMudar);
    return () => window.removeEventListener('hashchange', aoMudar);
  }, []);

  const navegar = useCallback((nova: Rota) => {
    if (lerHash() !== nova) window.location.hash = `/${nova}`;
  }, []);

  return [rota, navegar];
}

/** Volta para a tela anterior se houver histórico do app; senão vai para o Dia. */
export function voltar(navegar: (r: Rota) => void): void {
  if (window.history.length > 1) window.history.back();
  else navegar('dia');
}
