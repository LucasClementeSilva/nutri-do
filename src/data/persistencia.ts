/**
 * Armazenamento persistente: pede ao navegador para não apagar o IndexedDB quando
 * faltar espaço. Chrome decide sozinho (engajamento/instalação), Firefox pergunta,
 * Safari concede a apps instalados na tela inicial.
 */
export type EstadoPersistencia = 'persistente' | 'nao-persistente' | 'indisponivel';

export async function estadoPersistencia(): Promise<EstadoPersistencia> {
  if (!navigator.storage?.persisted) return 'indisponivel';
  try {
    return (await navigator.storage.persisted()) ? 'persistente' : 'nao-persistente';
  } catch {
    return 'indisponivel';
  }
}

export async function pedirPersistencia(): Promise<EstadoPersistencia> {
  if (!navigator.storage?.persist) return 'indisponivel';
  try {
    return (await navigator.storage.persist()) ? 'persistente' : 'nao-persistente';
  } catch {
    return 'indisponivel';
  }
}

/** Espaço usado pelo app neste aparelho, em bytes (aproximado). */
export async function espacoUsado(): Promise<number | null> {
  try {
    return (await navigator.storage?.estimate?.())?.usage ?? null;
  } catch {
    return null;
  }
}
