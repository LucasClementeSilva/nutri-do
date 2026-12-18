import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';

interface Aviso {
  id: number;
  mensagem: string;
  acao?: { rotulo: string; executar: () => void | Promise<void> };
}

type Mostrar = (mensagem: string, acao?: Aviso['acao']) => void;

const ContextoToast = createContext<Mostrar>(() => undefined);
const DURACAO_MS = 6000;

export function ProvedorToast({ children }: { children: ReactNode }) {
  const [aviso, setAviso] = useState<Aviso | null>(null);
  const seq = useRef(0);

  const mostrar = useCallback<Mostrar>((mensagem, acao) => {
    seq.current += 1;
    setAviso(acao ? { id: seq.current, mensagem, acao } : { id: seq.current, mensagem });
  }, []);

  useEffect(() => {
    if (!aviso) return;
    const t = window.setTimeout(() => setAviso((a) => (a?.id === aviso.id ? null : a)), DURACAO_MS);
    return () => window.clearTimeout(t);
  }, [aviso]);

  return (
    <ContextoToast.Provider value={mostrar}>
      {children}
      <div className="toast-regiao" role="status" aria-live="polite">
        {aviso && (
          <div className="toast" key={aviso.id}>
            <span>{aviso.mensagem}</span>
            {aviso.acao && (
              <button
                type="button"
                className="botao botao--texto toast__acao"
                onClick={() => {
                  const acao = aviso.acao;
                  setAviso(null);
                  void acao?.executar();
                }}
              >
                {aviso.acao.rotulo}
              </button>
            )}
          </div>
        )}
      </div>
    </ContextoToast.Provider>
  );
}

export const useToast = (): Mostrar => useContext(ContextoToast);
