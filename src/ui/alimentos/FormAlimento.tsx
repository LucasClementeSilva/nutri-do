import { useState, type FormEvent } from 'react';
import type { NovoAlimentoProprio } from '../../data/repos';
import { formatarNumero, lerDecimal } from '../../domain/numeros';
import { INFO_NUTRIENTES } from '../../domain/rotulos';
import { rotuloParaPor100 } from '../../domain/rotulo';
import type { AlimentoProprio, ChaveNutriente, Unidade } from '../../domain/tipos';
import { LIMITES, validarNovoAlimentoProprio } from '../../domain/validacao';
import { CampoNumero, CampoTexto, textoParaNumero } from '../comum/Campo';
import { errosPorCampo } from '../comum/erros';

const PRINCIPAIS: ChaveNutriente[] = ['kcal', 'c', 'p', 'f', 'fib', 'na'];
const OUTROS: ChaveNutriente[] = ['col', 'k', 'ca', 'mg', 'pho', 'fe', 'zn', 'cu', 'mn', 'vitA', 'b1', 'b2', 'b3', 'b6', 'vc'];

type Valores = Record<ChaveNutriente, string>;

function inicial(alimento?: AlimentoProprio) {
  const valores = Object.fromEntries(
    [...PRINCIPAIS, ...OUTROS].map((k) => {
      const v = alimento?.por100[k];
      return [k, v === null || v === undefined ? '' : formatarNumero(v, 3)];
    }),
  ) as Valores;
  return {
    nome: alimento?.nome ?? '',
    unidade: alimento?.unidade ?? ('g' as Unidade),
    base: '100',
    porcao: alimento?.porcaoPadrao ? formatarNumero(alimento.porcaoPadrao, 1) : '',
    valores,
  };
}

export function FormAlimento({ alimento, aoSalvar, aoCancelar }: {
  alimento?: AlimentoProprio;
  aoSalvar: (dados: NovoAlimentoProprio) => Promise<void>;
  aoCancelar: () => void;
}) {
  const [f, setF] = useState(() => inicial(alimento));
  const [erros, setErros] = useState<Record<string, string>>({});
  const u = f.unidade;

  const mudarValor = (k: ChaveNutriente, v: string) => setF((x) => ({ ...x, valores: { ...x.valores, [k]: v } }));

  async function salvar(e: FormEvent) {
    e.preventDefault();
    const novos: Record<string, string> = {};
    const base = lerDecimal(f.base);
    if (base === null || base <= 0 || base > LIMITES.porcaoMax) novos.base = `Informe um valor maior que 0 e até ${formatarNumero(LIMITES.porcaoMax, 0)}.`;

    const lidos: Partial<Record<ChaveNutriente, number | null>> = {};
    for (const k of [...PRINCIPAIS, ...OUTROS]) {
      const n = textoParaNumero(f.valores[k], lerDecimal);
      if (Number.isNaN(n)) novos[`por100.${k}`] = 'Número inválido.';
      lidos[k] = n;
    }
    if (lidos.kcal === null) novos['por100.kcal'] = 'Informe a energia do rótulo.';
    const porcao = textoParaNumero(f.porcao, lerDecimal);

    if (Object.keys(novos).length > 0 || base === null) {
      setErros(novos);
      return;
    }
    const candidato = { nome: f.nome, unidade: f.unidade, porcaoPadrao: porcao, por100: rotuloParaPor100(lidos, base) };
    const r = validarNovoAlimentoProprio(candidato);
    if (!r.ok) {
      const mapa = errosPorCampo(r.erros);
      // Erros de teto em por100 se referem ao valor convertido para 100: mostra no campo digitado.
      for (const chave of Object.keys(mapa)) if (chave.startsWith('por100.')) mapa[chave] = 'Valor acima do possível para 100 ' + u + '.';
      setErros(mapa);
      return;
    }
    setErros({});
    await aoSalvar(r.valor);
  }

  const campo = (k: ChaveNutriente) => (
    <CampoNumero key={k} rotulo={INFO_NUTRIENTES[k].nome} unidade={INFO_NUTRIENTES[k].unidade}
      value={f.valores[k]} onChange={(v) => mudarValor(k, v)} erro={erros[`por100.${k}`]} />
  );

  return (
    <form className="formulario cartao" onSubmit={salvar} noValidate>
      <CampoTexto rotulo="Nome" value={f.nome} onChange={(e) => setF({ ...f, nome: e.target.value })} maxLength={120}
        erro={erros.nome} autoComplete="off" required ajuda="Ex.: Iogurte natural marca X" />

      <fieldset className="grupo-opcoes">
        <legend>Medido em</legend>
        {(['g', 'ml'] as const).map((op) => (
          <label key={op} className="opcao">
            <input type="radio" name="unidade" checked={f.unidade === op} onChange={() => setF({ ...f, unidade: op })} />
            {op === 'g' ? 'gramas (g)' : 'mililitros (ml)'}
          </label>
        ))}
      </fieldset>

      <div className="grade-2">
        <CampoNumero rotulo="Valores do rótulo para" unidade={u} value={f.base} onChange={(v) => setF({ ...f, base: v })}
          erro={erros.base} ajuda={`Use a porção do rótulo (ex.: 30). Convertemos para 100 ${u}.`} />
        <CampoNumero rotulo="Porção habitual (opcional)" unidade={u} value={f.porcao} onChange={(v) => setF({ ...f, porcao: v })}
          erro={erros.porcaoPadrao} ajuda="Sugerida ao registrar." />
      </div>

      <div className="grade-2">{PRINCIPAIS.map(campo)}</div>

      <details>
        <summary>Mais nutrientes (opcional)</summary>
        <div className="grade-2">{OUTROS.map(campo)}</div>
      </details>

      <p className="suave pequeno">Campos vazios ficam como “sem dado” e aparecem com * nos totais.</p>
      {Object.keys(erros).length > 0 && <p className="campo__erro" role="alert">Confira os campos destacados.</p>}
      <div className="acoes">
        <button type="submit" className="botao botao--primario">Salvar alimento</button>
        <button type="button" className="botao botao--secundario" onClick={aoCancelar}>Cancelar</button>
      </div>
    </form>
  );
}
