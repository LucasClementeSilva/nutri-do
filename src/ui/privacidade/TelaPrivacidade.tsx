import type { PropsTela } from '../app/tipos';
import { voltar } from '../app/rotas';
import { Cabecalho } from '../comum/Cabecalho';

const REPOSITORIO = 'https://github.com/LucasClementeSilva/nutri-do';

export default function TelaPrivacidade({ navegar }: PropsTela) {
  return (
    <>
      <Cabecalho titulo="Privacidade e sobre" aoVoltar={() => voltar(navegar)} />
      <div className="texto-longo">
        <p className="aviso">
          O Nutri.do é uma ferramenta de registro. <strong>Não substitui a orientação de nutricionista ou médico.</strong>
        </p>

        <h2>Quais dados são guardados</h2>
        <ul>
          <li>O que você registra: alimentos, quantidades, refeições e datas.</li>
          <li>Alimentos que você cadastra pelo rótulo.</li>
          <li>Suas metas diárias e o histórico delas.</li>
          <li>Seu perfil, se você preencher: sexo biológico, idade, peso, altura, nível de atividade e objetivo.</li>
          <li>A data do seu último backup.</li>
        </ul>
        <p>
          Pela LGPD (Lei 13.709/2018, art. 5º, II), dados sobre alimentação, peso e saúde são <strong>dados pessoais
          sensíveis</strong>. Por isso o app foi feito para que eles nunca saiam do seu aparelho sem uma ação sua.
        </p>

        <h2>Onde ficam</h2>
        <p>
          <strong>Só neste aparelho</strong>, no armazenamento do navegador (IndexedDB). Não existe conta, login nem servidor
          com os seus dados. Ninguém, inclusive quem fez o app, tem acesso a eles.
        </p>

        <h2>O que é enviado pela internet</h2>
        <p>
          <strong>Nenhum dado seu.</strong> O app não usa analytics, anúncios, rastreadores, fontes nem scripts de terceiros.
          A internet só é usada para baixar os arquivos do próprio app (que depois funcionam offline). Como em qualquer site, o
          serviço que hospeda esses arquivos (Cloudflare Pages) recebe o endereço IP e o tipo de navegador de quem os baixa, mas
          nunca o que você registra.
        </p>

        <h2>Seus direitos</h2>
        <ul>
          <li><strong>Acesso e portabilidade:</strong> em “Meus dados”, baixe um backup completo em arquivo aberto (JSON).</li>
          <li><strong>Correção:</strong> edite registros, alimentos, metas e perfil a qualquer momento.</li>
          <li><strong>Eliminação:</strong> em “Meus dados”, “Apagar todos os meus dados” remove tudo deste aparelho.</li>
        </ul>

        <h2>Por quanto tempo</h2>
        <p>
          Até você apagar. Itens que você exclui ficam guardados por até 7 dias (para permitir desfazer) e depois são removidos
          de vez. Backups baixados ficam sob a sua guarda: prefira o backup com senha.
        </p>

        <h2>Fonte dos dados nutricionais</h2>
        <p>
          NEPA – Núcleo de Estudos e Pesquisas em Alimentação / Unicamp. <cite>Tabela Brasileira de Composição de Alimentos
          (TACO)</cite>, 4ª ed. revisada e ampliada. Campinas: NEPA-Unicamp, 2011. Dados em formato aberto do projeto taco-api
          (licença MIT).
        </p>
        <p>
          Referências de micronutrientes: Dietary Reference Intakes (DRI) para adultos, National Academies of Sciences,
          Engineering, and Medicine. Sugestão de meta: equação de Mifflin-St Jeor.
        </p>

        <h2>Sobre</h2>
        <p>
          Nutri.do, versão {__VERSAO_APP__}. Código aberto, licença MIT. Para relatar uma falha de segurança, veja o arquivo
          SECURITY.md do repositório:
        </p>
        <p>
          <a className="link-bloco" href={REPOSITORIO} target="_blank" rel="noopener noreferrer">{REPOSITORIO.replace('https://', '')}</a>
        </p>
      </div>
    </>
  );
}
