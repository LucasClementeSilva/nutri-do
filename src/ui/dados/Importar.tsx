import { useId, useRef, useState, type FormEvent } from 'react';
import { lerBackup, lerJson, resumoBackup, TAMANHO_MAXIMO_BACKUP, validarArquivoBackup, type ArquivoBackup } from '../../domain/backup';
import { decifrar, ehEnvelopeCifrado } from '../../domain/cripto';
import { dataLocal, formatarDataCompleta } from '../../domain/datas';
import { useServicos } from '../app/contexto';
import { CampoTexto } from '../comum/Campo';
import { useToast } from '../comum/Toast';

type Estado =
  | { etapa: 'escolher' }
  | { etapa: 'senha'; envelope: unknown }
  | { etapa: 'confirmar'; arquivo: ArquivoBackup }
  | { etapa: 'erro'; erros: string[] };

export function Importar() {
  const { backup } = useServicos();
  const mostrarToast = useToast();
  const id = useId();
  const entrada = useRef<HTMLInputElement>(null);
  const [estado, setEstado] = useState<Estado>({ etapa: 'escolher' });
  const [senha, setSenha] = useState('');
  const [ocupado, setOcupado] = useState(false);

  function reiniciar() {
    setEstado({ etapa: 'escolher' });
    setSenha('');
    if (entrada.current) entrada.current.value = '';
  }

  async function aoEscolher(arquivo: File | undefined) {
    if (!arquivo) return;
    // Recusa antes de ler: não carrega arquivos enormes na memória.
    if (arquivo.size > TAMANHO_MAXIMO_BACKUP) {
      setEstado({ etapa: 'erro', erros: ['O arquivo passa do tamanho máximo de 10 MB.'] });
      return;
    }
    setOcupado(true);
    try {
      const json = lerJson(await arquivo.text());
      if (!json.ok) return setEstado({ etapa: 'erro', erros: json.erros });
      if (ehEnvelopeCifrado(json.valor)) return setEstado({ etapa: 'senha', envelope: json.valor });
      const r = validarArquivoBackup(json.valor);
      setEstado(r.ok ? { etapa: 'confirmar', arquivo: r.valor } : { etapa: 'erro', erros: r.erros });
    } catch {
      setEstado({ etapa: 'erro', erros: ['Não foi possível ler o arquivo.'] });
    } finally {
      setOcupado(false);
    }
  }

  async function abrirComSenha(e: FormEvent) {
    e.preventDefault();
    if (estado.etapa !== 'senha') return;
    setOcupado(true);
    try {
      const aberto = await decifrar(estado.envelope, senha);
      if (!aberto.ok) return setEstado({ etapa: 'erro', erros: aberto.erros });
      const r = lerBackup(aberto.valor);
      setEstado(r.ok ? { etapa: 'confirmar', arquivo: r.valor } : { etapa: 'erro', erros: r.erros });
    } finally {
      setSenha('');
      setOcupado(false);
    }
  }

  async function confirmar() {
    if (estado.etapa !== 'confirmar') return;
    setOcupado(true);
    try {
      await backup.importar(estado.arquivo);
      mostrarToast('Backup restaurado.');
      reiniciar();
    } catch {
      setEstado({ etapa: 'erro', erros: ['Não foi possível restaurar. Nada foi alterado.'] });
    } finally {
      setOcupado(false);
    }
  }

  return (
    <section className="secao" aria-labelledby="titulo-importar">
      <h2 id="titulo-importar" className="secao__titulo">Restaurar backup</h2>
      <div className="cartao formulario">
        <div className="campo">
          <label className="campo__rotulo" htmlFor={id}>Arquivo de backup (.json)</label>
          <input ref={entrada} id={id} className="entrada" type="file" accept=".json,application/json"
            disabled={ocupado} onChange={(e) => void aoEscolher(e.target.files?.[0])} />
          <p className="campo__ajuda">O arquivo é lido só neste aparelho. Ele é conferido por inteiro antes de qualquer alteração.</p>
        </div>

        {estado.etapa === 'senha' && (
          <form className="formulario" onSubmit={abrirComSenha} noValidate>
{/* Usuário oculto: ajuda gerenciadores de senha a associar a senha do backup a este app. */}
            <input type="text" name="usuario" autoComplete="username" value="Backup do Nutri.do" readOnly hidden />
            <CampoTexto rotulo="Senha do backup" type="password" autoComplete="current-password" value={senha}
              onChange={(e) => setSenha(e.target.value)} autoFocus />
            <div className="acoes">
              <button type="submit" className="botao botao--primario" disabled={ocupado || senha === ''}>
                {ocupado ? 'Abrindo…' : 'Abrir'}
              </button>
              <button type="button" className="botao botao--secundario" onClick={reiniciar}>Cancelar</button>
            </div>
          </form>
        )}

        {estado.etapa === 'erro' && (
          <div className="aviso" role="alert">
            <p><strong>Arquivo recusado. Nada foi alterado.</strong></p>
            <ul className="pequeno">
              {estado.erros.slice(0, 5).map((e) => <li key={e}>{e}</li>)}
            </ul>
            <button type="button" className="botao botao--texto" onClick={reiniciar}>Escolher outro arquivo</button>
          </div>
        )}

        {estado.etapa === 'confirmar' && <Confirmacao arquivo={estado.arquivo} ocupado={ocupado} aoConfirmar={() => void confirmar()} aoCancelar={reiniciar} />}
      </div>
    </section>
  );
}

function Confirmacao({ arquivo, ocupado, aoConfirmar, aoCancelar }: {
  arquivo: ArquivoBackup; ocupado: boolean; aoConfirmar: () => void; aoCancelar: () => void;
}) {
  const r = resumoBackup(arquivo.dados);
  return (
    <div className="aviso" role="status">
      <p><strong>Backup válido, de {formatarDataCompleta(dataLocal(new Date(arquivo.exportadoEm)))}.</strong></p>
      <p className="pequeno">
        {r.registros} registro(s), {r.alimentosProprios} alimento(s) próprio(s), {r.metas} meta(s){r.temPerfil ? ' e perfil' : ''}.
      </p>
      <p className="pequeno">Restaurar <strong>substitui todos os dados atuais</strong> deste aparelho pelos do backup.</p>
      <div className="acoes">
        <button type="button" className="botao botao--perigo" onClick={aoConfirmar} disabled={ocupado}>
          {ocupado ? 'Restaurando…' : 'Substituir meus dados'}
        </button>
        <button type="button" className="botao botao--secundario" onClick={aoCancelar}>Cancelar</button>
      </div>
    </div>
  );
}
