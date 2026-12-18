import { useState, type FormEvent } from 'react';
import { nomeArquivoBackup, serializarBackup } from '../../domain/backup';
import { cifrar, SENHA_MIN, validarSenha } from '../../domain/cripto';
import { formatarDataCompleta, hoje as hojeLocal, dataLocal } from '../../domain/datas';
import { useServicos } from '../app/contexto';
import { baixarArquivo } from '../comum/arquivo';
import { CampoTexto } from '../comum/Campo';
import { useToast } from '../comum/Toast';

export function Exportar({ ultimoBackupEm }: { ultimoBackupEm: number | undefined }) {
  const { backup, repos } = useServicos();
  const mostrarToast = useToast();
  const [comSenha, setComSenha] = useState(true);
  const [senha, setSenha] = useState('');
  const [confirmacao, setConfirmacao] = useState('');
  const [erro, setErro] = useState('');
  const [ocupado, setOcupado] = useState(false);

  async function exportar(e: FormEvent) {
    e.preventDefault();
    setErro('');
    if (comSenha) {
      const v = validarSenha(senha);
      if (!v.ok) return setErro(v.erros[0] ?? 'Senha inválida.');
      if (senha !== confirmacao) return setErro('As senhas não conferem.');
    }
    setOcupado(true);
    try {
      const texto = serializarBackup(await backup.exportar());
      const conteudo = comSenha ? await cifrar(texto, senha) : texto;
      baixarArquivo(nomeArquivoBackup(hojeLocal(), comSenha), conteudo);
      await repos.config.registrarBackup(Date.now());
      setSenha('');
      setConfirmacao('');
      mostrarToast('Backup gerado. Guarde o arquivo em local seguro.');
    } catch {
      setErro('Não foi possível gerar o backup. Tente de novo.');
    } finally {
      setOcupado(false);
    }
  }

  return (
    <section className="secao" aria-labelledby="titulo-exportar">
      <h2 id="titulo-exportar" className="secao__titulo">Fazer backup</h2>
      <p className="suave pequeno">
        {ultimoBackupEm ? `Último backup em ${formatarDataCompleta(dataLocal(new Date(ultimoBackupEm)))}.` : 'Você ainda não fez nenhum backup.'}{' '}
        Seus dados ficam só neste aparelho: sem backup, perder ou trocar o celular apaga tudo.
      </p>
      <form className="formulario cartao" onSubmit={exportar} noValidate>
        <fieldset className="grupo-opcoes">
          <legend>Tipo de arquivo</legend>
          <label className="opcao">
            <input type="radio" name="tipo-backup" checked={comSenha} onChange={() => setComSenha(true)} /> Com senha (recomendado)
          </label>
          <label className="opcao">
            <input type="radio" name="tipo-backup" checked={!comSenha} onChange={() => setComSenha(false)} /> Sem senha
          </label>
        </fieldset>
        {comSenha ? (
          <>
{/* Usuário oculto: ajuda gerenciadores de senha a associar a senha do backup a este app. */}
            <input type="text" name="usuario" autoComplete="username" value="Backup do Nutri.do" readOnly hidden />
            <CampoTexto rotulo="Senha" type="password" autoComplete="new-password" value={senha}
              onChange={(e) => setSenha(e.target.value)} ajuda={`Pelo menos ${SENHA_MIN} caracteres. Sem a senha, o backup não pode ser aberto: não há como recuperá-la.`} />
            <CampoTexto rotulo="Confirme a senha" type="password" autoComplete="new-password" value={confirmacao}
              onChange={(e) => setConfirmacao(e.target.value)} />
          </>
        ) : (
          <p className="aviso pequeno">
            O arquivo sem senha contém seus dados de alimentação, peso e metas em texto legível. Qualquer pessoa com acesso a ele
            pode lê-lo.
          </p>
        )}
        {erro && <p className="campo__erro" role="alert">{erro}</p>}
        <button type="submit" className="botao botao--primario" disabled={ocupado}>
          {ocupado ? (comSenha ? 'Protegendo com a senha…' : 'Gerando…') : 'Baixar backup'}
        </button>
      </form>
    </section>
  );
}
