import { registerSW } from 'virtual:pwa-register';

/**
 * Service worker e aviso de nova versão.
 *
 * registerType 'prompt': a versão nova fica esperando até o usuário tocar em "Atualizar"
 * (nunca recarrega no meio de um registro). Sem o toque, ela é ativada quando todas as abas fecham.
 */

export interface EstadoPwa {
  /** Há uma versão nova baixada, esperando o usuário. */
  novaVersao: boolean;
  /** O app acabou de ficar disponível offline pela primeira vez. */
  prontoOffline: boolean;
}

const INTERVALO_VERIFICACAO_MS = 60 * 60 * 1000;

let estado: EstadoPwa = { novaVersao: false, prontoOffline: false };
const ouvintes = new Set<() => void>();
let atualizarSW: ((recarregar?: boolean) => Promise<void>) | undefined;

function definir(parcial: Partial<EstadoPwa>): void {
  estado = { ...estado, ...parcial };
  for (const ouvinte of ouvintes) ouvinte();
}

export function assinarPwa(ouvinte: () => void): () => void {
  ouvintes.add(ouvinte);
  return () => ouvintes.delete(ouvinte);
}

export const estadoPwa = (): EstadoPwa => estado;

/** Ativa a versão nova e recarrega a página. */
export function aplicarAtualizacao(): void {
  void atualizarSW?.(true);
}

export function dispensarAviso(campo: keyof EstadoPwa): void {
  definir({ [campo]: false });
}

/** Procura versão nova quando o app volta ao primeiro plano (no máximo 1 vez por hora). */
function verificarAoVoltar(registro: ServiceWorkerRegistration): void {
  let ultima = Date.now();
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible' || !navigator.onLine) return;
    if (Date.now() - ultima < INTERVALO_VERIFICACAO_MS) return;
    ultima = Date.now();
    registro.update().catch(() => undefined);
  });
}

export function registrarServiceWorker(): void {
  if (!('serviceWorker' in navigator)) return;
  atualizarSW = registerSW({
    immediate: true,
    onNeedRefresh: () => definir({ novaVersao: true }),
    onOfflineReady: () => definir({ prontoOffline: true }),
    onRegisteredSW: (_url, registro) => {
      if (registro) verificarAoVoltar(registro);
    },
  });
}
