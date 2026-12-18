import { useState, type FormEvent } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { formatarDataCompleta } from '../../domain/datas';
import {
  AJUSTE_OBJETIVO, FATORES_ATIVIDADE, metaVigente, ordenarHistorico, sugerirMeta, TOLERANCIA_PADRAO, type SugestaoMeta,
} from '../../domain/metas';
import { formatarNumero, lerDecimal } from '../../domain/numeros';
import type { Meta } from '../../domain/tipos';
import { validarNovaMeta } from '../../domain/validacao';
import { useServicos } from '../app/contexto';
import type { PropsTela } from '../app/tipos';
import { Cabecalho } from '../comum/Cabecalho';
import { CampoNumero, CampoTexto, textoParaNumero } from '../comum/Campo';
import { errosPorCampo, mensagemDeErro } from '../comum/erros';
import { useToast } from '../comum/Toast';

const CAMPOS = ['kcal', 'proteinaG', 'carboG', 'gorduraG', 'fibraMinG', 'sodioMaxMg', 'toleranciaPct'] as const;
type CampoNum = (typeof CAMPOS)[number];
type Form = Record<CampoNum, string> & { inicio: string };

const formVazio = (hoje: string): Form => ({
  inicio: hoje, kcal: '', proteinaG: '', carboG: '', gorduraG: '', fibraMinG: '', sodioMaxMg: '',
  toleranciaPct: String(TOLERANCIA_PADRAO),
});

export function resumoMeta(m: Pick<Meta, 'kcal' | 'proteinaG' | 'carboG' | 'gorduraG' | 'fibraMinG' | 'sodioMaxMg' | 'toleranciaPct'>): string {
  const partes = [`${formatarNumero(m.kcal, 0)} kcal`];
  if (m.proteinaG !== undefined) partes.push(`proteína ${formatarNumero(m.proteinaG, 0)} g`);
  if (m.carboG !== undefined) partes.push(`carboidratos ${formatarNumero(m.carboG, 0)} g`);
  if (m.gorduraG !== undefined) partes.push(`gorduras ${formatarNumero(m.gorduraG, 0)} g`);
  if (m.fibraMinG !== undefined) partes.push(`fibras ≥ ${formatarNumero(m.fibraMinG, 0)} g`);
  if (m.sodioMaxMg !== undefined) partes.push(`sódio ≤ ${formatarNumero(m.sodioMaxMg, 0)} mg`);
  partes.push(`tolerância ±${formatarNumero(m.toleranciaPct, 1)}%`);
  return partes.join(' · ');
}

export default function TelaMetas({ hoje, navegar }: PropsTela) {
  const { repos } = useServicos();
  const mostrarToast = useToast();
  const metas = useLiveQuery(() => repos.metas.listar(), []);
  const [form, setForm] = useState<Form>(() => formVazio(hoje));
  const [erros, setErros] = useState<Record<string, string>>({});
  const [sugestao, setSugestao] = useState<SugestaoMeta | null>(null);
  const [semPerfil, setSemPerfil] = useState(false);

  const vigente = metas ? metaVigente(metas, hoje) : undefined;
  const substitui = metas?.find((m) => m.inicio === form.inicio);
  const mudar = (campo: keyof Form, valor: string) => setForm((f) => ({ ...f, [campo]: valor }));

  async function sugerir() {
    const perfil = await repos.config.obterPerfil();
    if (!perfil) {
      setSemPerfil(true);
      return;
    }
    setSemPerfil(false);
    const s = sugerirMeta(perfil);
    setSugestao(s);
    setForm((f) => ({
      ...f,
      kcal: String(s.kcal), proteinaG: String(s.proteinaG), carboG: String(s.carboG), gorduraG: String(s.gorduraG),
      fibraMinG: String(s.fibraMinG), sodioMaxMg: String(s.sodioMaxMg),
    }));
    setErros({});
  }

  async function salvar(e: FormEvent) {
    e.preventDefault();
    const candidato: Record<string, unknown> = { inicio: form.inicio };
    for (const campo of CAMPOS) {
      const n = textoParaNumero(form[campo], lerDecimal);
      if (n !== null) candidato[campo] = n;
    }
    const r = validarNovaMeta(candidato);
    if (!r.ok) {
      const mapa = errosPorCampo(r.erros);
      if (!('kcal' in candidato)) mapa.kcal = 'Informe a meta de energia.';
      setErros(mapa);
      return;
    }
    try {
      await repos.metas.salvar(r.valor);
      mostrarToast(substitui ? 'Meta substituída.' : 'Meta salva.');
      setForm(formVazio(hoje));
      setSugestao(null);
      setErros({});
    } catch (erro) {
      setErros({ '': mensagemDeErro(erro) });
    }
  }

  return (
    <>
      <Cabecalho titulo="Metas" />

      <section className="cartao" aria-labelledby="meta-vigente">
        <h2 id="meta-vigente" className="secao__titulo">Meta de hoje</h2>
        {vigente ? (
          <>
            <p>{resumoMeta(vigente)}</p>
            <p className="suave pequeno">Em vigor desde {formatarDataCompleta(vigente.inicio)}.</p>
          </>
        ) : (
          <p className="suave">{metas ? 'Nenhuma meta definida ainda.' : 'Carregando…'}</p>
        )}
      </section>

      <section className="secao" aria-labelledby="nova-meta">
        <h2 id="nova-meta" className="secao__titulo">Nova meta</h2>
        <p className="suave pequeno">
          Cada meta vale a partir da data de início até a próxima. Trocar a meta hoje não muda a avaliação dos dias anteriores.
        </p>

        <div className="acoes">
          <button type="button" className="botao botao--secundario" onClick={() => void sugerir()}>Sugerir a partir do meu perfil</button>
          <button type="button" className="botao botao--texto" onClick={() => navegar('perfil')}>Editar perfil</button>
        </div>

        {semPerfil && (
          <div className="aviso">
            <p>Para sugerir uma meta, preencha seu perfil primeiro.</p>
            <button type="button" className="botao botao--texto" onClick={() => navegar('perfil')}>Preencher perfil</button>
          </div>
        )}
        {sugestao && <ExplicacaoSugestao s={sugestao} />}

        <form className="formulario" onSubmit={salvar} noValidate>
          <CampoTexto
            rotulo="Início da vigência"
            type="date"
            value={form.inicio}
            onChange={(e) => mudar('inicio', e.target.value)}
            erro={erros.inicio}
            ajuda={form.inicio < hoje ? 'Data no passado: muda a avaliação dos dias a partir dela.' : undefined}
            required
          />
          <CampoNumero rotulo="Energia (obrigatório)" unidade="kcal" value={form.kcal} onChange={(v) => mudar('kcal', v)} erro={erros.kcal} obrigatorio />
          <div className="grade-2">
            <CampoNumero rotulo="Proteína" unidade="g" value={form.proteinaG} onChange={(v) => mudar('proteinaG', v)} erro={erros.proteinaG} />
            <CampoNumero rotulo="Carboidratos" unidade="g" value={form.carboG} onChange={(v) => mudar('carboG', v)} erro={erros.carboG} />
            <CampoNumero rotulo="Gorduras" unidade="g" value={form.gorduraG} onChange={(v) => mudar('gorduraG', v)} erro={erros.gorduraG} />
            <CampoNumero rotulo="Fibras (mínimo)" unidade="g" value={form.fibraMinG} onChange={(v) => mudar('fibraMinG', v)} erro={erros.fibraMinG} />
            <CampoNumero rotulo="Sódio (máximo)" unidade="mg" value={form.sodioMaxMg} onChange={(v) => mudar('sodioMaxMg', v)} erro={erros.sodioMaxMg} />
            <CampoNumero rotulo="Tolerância" unidade="%" value={form.toleranciaPct} onChange={(v) => mudar('toleranciaPct', v)} erro={erros.toleranciaPct} ajuda="Margem para contar como “na meta”." />
          </div>
          {substitui && (
            <p className="aviso pequeno">Já existe uma meta começando em {formatarDataCompleta(substitui.inicio)}. Ela será substituída.</p>
          )}
          {Object.keys(erros).length > 0 && <p className="campo__erro" role="alert">{erros[''] ?? 'Confira os campos destacados.'}</p>}
          <button type="submit" className="botao botao--primario">Salvar meta</button>
        </form>
      </section>

      {metas && metas.length > 0 && (
        <section className="secao" aria-labelledby="historico-metas">
          <h2 id="historico-metas" className="secao__titulo">Histórico de metas</h2>
          <ul className="lista cartao">
            {ordenarHistorico(metas).map((m) => (
              <li key={m.id} className="item-meta">
                <p>
                  <strong>A partir de {formatarDataCompleta(m.inicio)}</strong>{' '}
                  {m.id === vigente?.id && <span className="selo">vigente</span>}
                  {m.inicio > hoje && <span className="selo">futura</span>}
                </p>
                <p className="suave pequeno">{resumoMeta(m)}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

function ExplicacaoSugestao({ s }: { s: SugestaoMeta }) {
  return (
    <div className="cartao pequeno" role="status">
      <p><strong>Como calculamos (Mifflin-St Jeor):</strong></p>
      <p>
        Metabolismo basal {formatarNumero(s.tmb, 0)} kcal × fator de atividade = gasto de {formatarNumero(s.gastoTotal, 0)} kcal.
        Ajuste do objetivo aplicado: {formatarNumero(s.kcal, 0)} kcal.
      </p>
      <p className="suave">
        Fatores: {Object.values(FATORES_ATIVIDADE).map((f) => formatarNumero(f, 3)).join(' / ')} · Objetivo:{' '}
        {Object.values(AJUSTE_OBJETIVO).map((a) => `${a > 1 ? '+' : ''}${formatarNumero((a - 1) * 100, 0)}%`).join(' / ')}.
        Proteína pelo seu g/kg, gordura 0,8 g/kg e carboidratos completam o total.
      </p>
      {s.avisos.includes('piso-tmb') && <p className="aviso">A meta foi limitada ao seu metabolismo basal: não sugerimos menos que isso.</p>}
      {s.avisos.includes('carbo-zerado') && <p className="aviso">Proteína e gordura já somam a energia total: os carboidratos ficaram em zero. Revise o perfil.</p>}
      <p className="suave">Confira os valores e clique em “Salvar meta”. Esta sugestão não substitui orientação de nutricionista.</p>
    </div>
  );
}
