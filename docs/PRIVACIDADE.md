# Privacidade e LGPD

Mapeamento do tratamento de dados do Nutri.do segundo a Lei Geral de Proteção de Dados (Lei 13.709/2018).
Revisado em 18/12/2026. O texto mostrado ao usuário está na tela "Privacidade e sobre"
(`src/ui/privacidade/TelaPrivacidade.tsx`). Os dois devem ser atualizados juntos.

> Este documento descreve o funcionamento técnico do app e os pontos da LGPD que ele envolve. Não é parecer
> jurídico.

## 1. Resumo

- Os dados são criados pela própria pessoa e ficam **só no aparelho dela** (IndexedDB do navegador).
- **Nada é enviado** a servidor, ao autor do app ou a terceiros. Não há contas, analytics, rastreadores nem
  anúncios.
- Dados de alimentação, peso e saúde são **dados pessoais sensíveis** (art. 5º, II). Por isso o app foi
  desenhado para que eles nunca saiam do aparelho sem uma ação explícita do titular (baixar um backup).
- Enquanto for assim, quem trata os dados é a própria pessoa, para fins particulares. O art. 4º, I, exclui
  esse caso da LGPD. O autor do app não tem acesso a nenhum dado de uso. Mesmo assim, o app segue os
  princípios da lei (art. 6º) e oferece os direitos do titular na interface.

## 2. Dados tratados

| Dado | Campos | Finalidade | Onde fica | Retenção |
|---|---|---|---|---|
| Registros de consumo | alimento (id, origem, nome), quantidade (g/ml), refeição, data, cópia dos nutrientes por 100 g/ml, carimbos de tempo | diário, totais, histórico | IndexedDB, tabela `registros` | até a pessoa excluir; excluídos somem de vez após 7 dias |
| Alimentos próprios | nome, unidade, porção padrão, nutrientes por 100 g/ml | cadastrar alimentos fora da TACO | IndexedDB, `alimentosProprios` | idem |
| Metas | início, kcal, macros, fibra, sódio, tolerância | comparar o dia com a meta; histórico só leitura | IndexedDB, `metas` | até a pessoa apagar tudo |
| Perfil (opcional) | sexo biológico, idade, peso, altura, nível de atividade, objetivo, proteína g/kg | sugerir meta (Mifflin-St Jeor) e escolher a DRI | IndexedDB, `config` | até a pessoa alterar ou apagar tudo |
| Último backup | data e hora | lembrete de backup | IndexedDB, `config` | idem |
| Backup baixado | tudo acima (itens ativos) | cópia de segurança e portabilidade | arquivo no aparelho/nuvem escolhida pela pessoa | sob guarda da pessoa |

**Não são coletados:** nome, e-mail, telefone, localização, identificadores de aparelho, fotos, contatos,
dados de uso ou de navegação.

**Hospedagem:** ao baixar os arquivos do app, o Cloudflare (Workers, só arquivos estáticos) recebe, como qualquer
site, o IP e os cabeçalhos da requisição (ex.: navegador). Ele também pede ao navegador, pelos cabeçalhos
`NEL`/`Report-To`, que relate **falhas** de rede ao próprio Cloudflare; esses relatórios não contêm dados do app. Esses registros técnicos são do provedor. O app não os coleta, não
os consulta e não envia dados de saúde nessas requisições. Os dados de saúde não aparecem em URLs, títulos
nem nomes de arquivo.

## 3. Princípios (art. 6º) na prática

| Princípio | Como o app atende |
|---|---|
| Finalidade e adequação | cada dado tem uso declarado na tabela acima, e só esse |
| Necessidade | perfil opcional; só os campos usados nos cálculos; itens excluídos apagados após 7 dias |
| Livre acesso | todos os dados visíveis nas telas e exportáveis em JSON aberto |
| Qualidade | edição a qualquer momento; validação de faixas plausíveis |
| Transparência | tela "Privacidade e sobre"; código aberto (MIT) |
| Segurança e prevenção | docs/SEGURANCA.md (CSP, validação, backup cifrado, sem terceiros) |
| Não discriminação | nenhum dado é compartilhado ou usado para decisão sobre a pessoa |
| Responsabilização | este documento, testes automatizados e CI |

## 4. Direitos do titular (art. 18)

| Direito | Como exercer no app |
|---|---|
| Confirmação e acesso (I, II) | telas Dia, Histórico, Metas, Perfil, Meus alimentos; "Meus dados" → backup |
| Correção (III) | editar registro, alimento próprio, perfil; nova meta a partir de uma data |
| Anonimização, bloqueio ou eliminação (IV) e eliminação (VI) | excluir item a item; "Meus dados" → "Apagar todos os meus dados" (remove todas as tabelas de verdade) |
| Portabilidade (V) | backup em JSON documentado, com ou sem senha |
| Informação sobre compartilhamento (VII) | não há compartilhamento (tela "Privacidade e sobre") |
| Revogação do consentimento (IX) | apagar tudo; desinstalar o app ou limpar os dados do site no navegador |

Não há canal para pedidos ao autor, porque ele não tem nenhum dado para entregar ou apagar. Dúvidas e falhas de
segurança: ver `SECURITY.md`.

## 5. Público

O perfil aceita idade a partir de 19 anos (as referências DRI usadas são de adultos). O app não é destinado a
crianças e adolescentes (art. 14).

## 6. Se um dia houver sincronização em nuvem ou outros usuários

Assim que qualquer dado sair do aparelho para um serviço operado pelo projeto, o cenário muda: passa a haver
um agente de tratamento além da própria pessoa, e a LGPD se aplica por inteiro. Antes de lançar, será
preciso:

1. **Base legal para dado sensível (art. 11):** em regra, **consentimento específico e destacado** (art. 11,
   I), separado de outros termos, para a finalidade "sincronizar meus dados entre meus aparelhos". A
   sincronização deve ser opcional e desligada por padrão. Revogar deve ser tão fácil quanto consentir
   (art. 8º, §5º) e deve apagar os dados no servidor.
2. **Papéis definidos:** quem opera o serviço é **controlador** (art. 5º, VI). O provedor de nuvem é
   **operador** (art. 5º, VII; art. 39), com contrato ou termos que limitem o uso às instruções do
   controlador.
3. **Criptografia ponta a ponta:** cifrar no aparelho antes de enviar, com chave que o servidor nunca vê (o
   mesmo esquema do backup cifrado). O servidor guarda só blobs cifrados e metadados mínimos (id, versão,
   data). Isso reduz muito o impacto de um vazamento.
4. **Transferência internacional (art. 33):** planos gratuitos costumam armazenar fora do Brasil. É preciso
   verificar a região e a hipótese legal aplicável (ex.: cláusulas-padrão contratuais da ANPD).
5. **Registro das operações (art. 37)** e **relatório de impacto (RIPD, art. 38)**, recomendável por se tratar de
   dado sensível.
6. **Encarregado (art. 41):** indicar ou avaliar a dispensa prevista para agentes de pequeno porte na
   regulamentação da ANPD, considerando que há dado sensível.
7. **Incidentes (art. 48):** procedimento para comunicar à ANPD e aos titulares em prazo, conforme a
   regulamentação vigente da ANPD.
8. **Segurança (art. 46) e autenticação:** contas com autenticação forte, sessões e tokens. Os capítulos V6–V10 do
   ASVS entram no escopo (docs/SEGURANCA.md).
9. **Retenção e eliminação:** prazo para contas inativas; apagar a conta apaga os blobs no servidor e nos
   backups do provedor, dentro de um prazo declarado.
10. **Política de privacidade** publicada e atualizada na tela "Privacidade e sobre", com data de vigência.

O caminho técnico e as opções gratuitas estão em docs/ROADMAP.md.
