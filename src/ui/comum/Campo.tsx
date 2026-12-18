import { useId, type InputHTMLAttributes, type ReactNode } from 'react';

interface PropsCampo {
  rotulo: string;
  erro?: string | undefined;
  ajuda?: ReactNode;
  unidade?: string;
}

/** Campo de texto com rótulo, ajuda e erro associados (acessível). */
export function CampoTexto({ rotulo, erro, ajuda, unidade, ...input }: PropsCampo & InputHTMLAttributes<HTMLInputElement>) {
  const id = useId();
  const descricao = [ajuda ? `${id}-ajuda` : '', erro ? `${id}-erro` : ''].filter(Boolean).join(' ') || undefined;
  const entrada = (
    <input
      id={id}
      className="entrada"
      aria-invalid={erro ? true : undefined}
      aria-describedby={descricao}
      {...input}
    />
  );
  return (
    <div className="campo">
      <label className="campo__rotulo" htmlFor={id}>{rotulo}</label>
      {unidade ? <div className="entrada--com-unidade">{entrada}<span>{unidade}</span></div> : entrada}
      {ajuda && <p id={`${id}-ajuda`} className="campo__ajuda">{ajuda}</p>}
      {erro && <p id={`${id}-erro`} className="campo__erro">{erro}</p>}
    </div>
  );
}

/** Campo numérico: teclado decimal, aceita vírgula. */
export function CampoNumero(props: PropsCampo & { value: string; onChange: (v: string) => void; obrigatorio?: boolean; placeholder?: string }) {
  const { value, onChange, obrigatorio, ...resto } = props;
  return (
    <CampoTexto
      {...resto}
      type="text"
      inputMode="decimal"
      autoComplete="off"
      maxLength={10}
      required={obrigatorio}
      value={value}
      onChange={(e) => onChange(e.target.value)}
    />
  );
}

export function CampoSelecao<T extends string>({ rotulo, valor, opcoes, aoMudar, erro, ajuda }: {
  rotulo: string;
  valor: T | '';
  opcoes: readonly { valor: T; rotulo: string }[];
  aoMudar: (v: T) => void;
  erro?: string | undefined;
  ajuda?: ReactNode;
}) {
  const id = useId();
  return (
    <div className="campo">
      <label className="campo__rotulo" htmlFor={id}>{rotulo}</label>
      <select
        id={id}
        className="entrada"
        value={valor}
        onChange={(e) => aoMudar(e.target.value as T)}
        aria-invalid={erro ? true : undefined}
        aria-describedby={erro ? `${id}-erro` : ajuda ? `${id}-ajuda` : undefined}
      >
        {valor === '' && <option value="">Escolha…</option>}
        {opcoes.map((o) => <option key={o.valor} value={o.valor}>{o.rotulo}</option>)}
      </select>
      {ajuda && <p id={`${id}-ajuda`} className="campo__ajuda">{ajuda}</p>}
      {erro && <p id={`${id}-erro`} className="campo__erro">{erro}</p>}
    </div>
  );
}

/** Converte texto de formulário em número, null (vazio) ou NaN (inválido). */
export function textoParaNumero(texto: string, ler: (t: string) => number | null): number | null {
  if (texto.trim() === '') return null;
  return ler(texto) ?? Number.NaN;
}
