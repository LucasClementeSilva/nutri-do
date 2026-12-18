import { useEffect, useState, type FormEvent } from 'react';
import { formatarNumero, lerDecimal } from '../../domain/numeros';
import type { NivelAtividade, Objetivo, Perfil, Sexo } from '../../domain/tipos';
import { validarPerfil } from '../../domain/validacao';
import { useServicos } from '../app/contexto';
import { voltar } from '../app/rotas';
import type { PropsTela } from '../app/tipos';
import { Cabecalho } from '../comum/Cabecalho';
import { CampoNumero, CampoSelecao, textoParaNumero } from '../comum/Campo';
import { errosPorCampo } from '../comum/erros';
import { useToast } from '../comum/Toast';

export const NIVEIS: { valor: NivelAtividade; rotulo: string }[] = [
  { valor: 'sedentario', rotulo: 'Sedentário (pouco ou nenhum exercício)' },
  { valor: 'leve', rotulo: 'Leve (exercício 1–3 dias/semana)' },
  { valor: 'moderado', rotulo: 'Moderado (3–5 dias/semana)' },
  { valor: 'intenso', rotulo: 'Intenso (6–7 dias/semana)' },
  { valor: 'muito-intenso', rotulo: 'Muito intenso (treino pesado ou trabalho físico)' },
];

export const OBJETIVOS: { valor: Objetivo; rotulo: string }[] = [
  { valor: 'perder', rotulo: 'Perder peso (−20%)' },
  { valor: 'manter', rotulo: 'Manter o peso' },
  { valor: 'ganhar', rotulo: 'Ganhar peso (+10%)' },
];

interface Form {
  sexo: Sexo | '';
  idade: string;
  pesoKg: string;
  alturaCm: string;
  nivelAtividade: NivelAtividade | '';
  objetivo: Objetivo | '';
  proteinaGPorKg: string;
}

const VAZIO: Form = { sexo: '', idade: '', pesoKg: '', alturaCm: '', nivelAtividade: '', objetivo: '', proteinaGPorKg: '1,6' };

const paraForm = (p: Perfil): Form => ({
  sexo: p.sexo, idade: String(p.idade), pesoKg: formatarNumero(p.pesoKg, 1), alturaCm: formatarNumero(p.alturaCm, 1),
  nivelAtividade: p.nivelAtividade, objetivo: p.objetivo, proteinaGPorKg: formatarNumero(p.proteinaGPorKg, 1),
});

export default function TelaPerfil({ navegar }: PropsTela) {
  const { repos } = useServicos();
  const mostrarToast = useToast();
  const [form, setForm] = useState<Form | null>(null);
  const [erros, setErros] = useState<Record<string, string>>({});

  useEffect(() => {
    let ativo = true;
    void repos.config.obterPerfil().then((p) => { if (ativo) setForm(p ? paraForm(p) : VAZIO); });
    return () => { ativo = false; };
  }, [repos]);

  if (!form) return <Cabecalho titulo="Perfil" aoVoltar={() => voltar(navegar)} />;

  const mudar = <K extends keyof Form>(campo: K, valor: Form[K]) => setForm({ ...form, [campo]: valor });

  async function salvar(e: FormEvent) {
    e.preventDefault();
    if (!form) return;
    const candidato = {
      sexo: form.sexo || undefined,
      idade: textoParaNumero(form.idade, lerDecimal),
      pesoKg: textoParaNumero(form.pesoKg, lerDecimal),
      alturaCm: textoParaNumero(form.alturaCm, lerDecimal),
      nivelAtividade: form.nivelAtividade || undefined,
      objetivo: form.objetivo || undefined,
      proteinaGPorKg: textoParaNumero(form.proteinaGPorKg, lerDecimal),
    };
    const r = validarPerfil(Object.fromEntries(Object.entries(candidato).filter(([, v]) => v !== undefined && v !== null)));
    if (!r.ok) {
      setErros(errosPorCampo(r.erros));
      return;
    }
    setErros({});
    await repos.config.salvarPerfil(r.valor);
    mostrarToast('Perfil salvo.');
    voltar(navegar);
  }

  return (
    <>
      <Cabecalho titulo="Perfil" aoVoltar={() => voltar(navegar)} />
      <p className="suave pequeno">
        Usado para sugerir metas e calcular as referências de micronutrientes. Fica só neste aparelho.
      </p>
      <form className="formulario secao" onSubmit={salvar} noValidate>
        <fieldset className="grupo-opcoes" aria-describedby={erros.sexo ? 'erro-sexo' : undefined}>
          <legend>Sexo biológico <span className="suave pequeno">(usado só para os cálculos)</span></legend>
          {(['feminino', 'masculino'] as const).map((s) => (
            <label key={s} className="opcao">
              <input type="radio" name="sexo" value={s} checked={form.sexo === s} onChange={() => mudar('sexo', s)} />
              {s === 'feminino' ? 'Feminino' : 'Masculino'}
            </label>
          ))}
          {erros.sexo && <p id="erro-sexo" className="campo__erro">Escolha uma opção.</p>}
        </fieldset>
        <div className="grade-2">
          <CampoNumero rotulo="Idade" unidade="anos" value={form.idade} onChange={(v) => mudar('idade', v)} erro={erros.idade} ajuda="A partir de 19 anos." />
          <CampoNumero rotulo="Peso" unidade="kg" value={form.pesoKg} onChange={(v) => mudar('pesoKg', v)} erro={erros.pesoKg} />
          <CampoNumero rotulo="Altura" unidade="cm" value={form.alturaCm} onChange={(v) => mudar('alturaCm', v)} erro={erros.alturaCm} />
          <CampoNumero rotulo="Proteína" unidade="g/kg" value={form.proteinaGPorKg} onChange={(v) => mudar('proteinaGPorKg', v)} erro={erros.proteinaGPorKg} ajuda="Entre 0,5 e 4." />
        </div>
        <CampoSelecao rotulo="Nível de atividade" valor={form.nivelAtividade} opcoes={NIVEIS} aoMudar={(v) => mudar('nivelAtividade', v)} erro={erros.nivelAtividade && 'Escolha uma opção.'} />
        <CampoSelecao rotulo="Objetivo" valor={form.objetivo} opcoes={OBJETIVOS} aoMudar={(v) => mudar('objetivo', v)} erro={erros.objetivo && 'Escolha uma opção.'} />
        {Object.keys(erros).length > 0 && <p className="campo__erro" role="alert">Confira os campos destacados.</p>}
        <button type="submit" className="botao botao--primario">Salvar perfil</button>
      </form>
    </>
  );
}
