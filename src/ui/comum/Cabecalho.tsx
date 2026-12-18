import type { ReactNode } from 'react';
import { Icone } from './Icone';

/** Título da tela (recebe o foco ao navegar) e, opcionalmente, botão de voltar. */
export function Cabecalho({ titulo, aoVoltar, acoes }: { titulo: string; aoVoltar?: () => void; acoes?: ReactNode }) {
  return (
    <header className="cabecalho">
      {aoVoltar && (
        <button type="button" className="botao botao--icone" onClick={aoVoltar} aria-label="Voltar">
          <Icone nome="voltar" />
        </button>
      )}
      <h1 id="titulo-tela" className="cabecalho__titulo" tabIndex={-1}>
        {titulo}
      </h1>
      {acoes && <div className="cabecalho__acoes">{acoes}</div>}
    </header>
  );
}
