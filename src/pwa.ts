import { registerSW } from 'virtual:pwa-register';

/**
 * Registra o service worker. O aviso "nova versão disponível" é ligado na etapa 7;
 * até lá, a nova versão é ativada quando todas as abas do app forem fechadas.
 */
export function registrarServiceWorker(): void {
  if (!('serviceWorker' in navigator)) return;
  registerSW({ immediate: true });
}
