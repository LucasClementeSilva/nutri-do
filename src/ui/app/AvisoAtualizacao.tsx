import { useEffect, useSyncExternalStore } from 'react';
import { aplicarAtualizacao, assinarPwa, dispensarAviso, estadoPwa } from '../../pwa';
import { useToast } from '../comum/Toast';

/** Faixa "Nova versão disponível" (fica até o usuário decidir) e aviso único de "pronto offline". */
export function AvisoAtualizacao() {
  const { novaVersao, prontoOffline } = useSyncExternalStore(assinarPwa, estadoPwa);
  const mostrarToast = useToast();

  useEffect(() => {
    if (!prontoOffline) return;
    mostrarToast('Pronto para usar sem internet.');
    dispensarAviso('prontoOffline');
  }, [prontoOffline, mostrarToast]);

  if (!novaVersao) return null;
  return (
    <div className="aviso-atualizacao" role="status">
      <span>Nova versão disponível.</span>
      <div className="aviso-atualizacao__acoes">
        <button type="button" className="botao botao--texto" onClick={() => dispensarAviso('novaVersao')}>Depois</button>
        <button type="button" className="botao botao--primario" onClick={aplicarAtualizacao}>Atualizar</button>
      </div>
    </div>
  );
}
