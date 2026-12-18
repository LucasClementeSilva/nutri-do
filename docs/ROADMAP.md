# Roadmap

O MVP é local-first e sem servidor. Este documento registra o que já ficou preparado para o futuro e as opções
para uma **sincronização opcional entre aparelhos**, mantendo as premissas: custo zero, enxuto, seguro e LGPD.
Nada aqui está implementado.

## 1. O que já está preparado

- **Domínio puro** (`src/domain`): cálculos, validação, metas, backup e criptografia não dependem de IndexedDB
  nem de React.
- **Repositórios atrás de interfaces** (`src/data/repos.ts`): `RegistrosRepo`, `AlimentosPropriosRepo`,
  `MetasRepo`, `ConfigRepo`. Uma implementação sincronizada pode embrulhar a atual sem mexer na interface.
- **Campos de sincronização** em registros e alimentos próprios (`Sincronizavel`): `id` UUID gerado no aparelho,
  `criadoEm`, `atualizadoEm` (ms) e exclusão lógica com `excluidoEm`. Metas têm `id`, `criadoEm` e
  `atualizadoEm`, e se substituem pelo índice único de `inicio`.
- **Criptografia pronta** (`src/domain/cripto.ts`): PBKDF2 + AES-GCM com cabeçalho autenticado, a mesma base
  para cifrar ponta a ponta.
- **Formato de backup versionado** (`nutrido-backup` v1), que serve de formato de troca.
- **Esquema Dexie versionado**: novos índices (ex.: `atualizadoEm` em metas) entram com `db.version(n + 1)`.

**Ponto de atenção:** hoje os itens excluídos são apagados de vez após 7 dias (`RETENCAO_EXCLUIDOS_DIAS`). Com
sincronização, um aparelho que ficar mais de 7 dias sem sincronizar poderia "ressuscitar" itens excluídos em
outro. Ao implementar, guardar a data da última sincronização e só apagar marcas de exclusão já sincronizadas
(ou mais antigas que um prazo longo, com sincronização completa depois disso).

## 2. Opções de sincronização (custo zero)

Limites conferidos nas páginas oficiais em **18/12/2026**. Eles mudam: confira de novo antes de decidir.

### A. Arquivo de backup na nuvem da própria pessoa (já funciona)
Exportar o backup com senha e guardar no Google Drive, iCloud, OneDrive etc.; importar no outro aparelho.
- **Prós:** zero código e zero servidor; a pessoa escolhe onde guardar; o arquivo já é cifrado.
- **Contras:** manual; importar substitui tudo (não mescla).
- **Evolução barata:** importar **mesclando** por `id` + `atualizadoEm` (último a editar vence), sem servidor.

### B. Armazenamento da própria pessoa via API (Google Drive ou Dropbox), sem backend
O app guarda um blob cifrado numa pasta exclusiva do app, na conta da pessoa.
- **Google Drive, pasta `appDataFolder`:** escopo `drive.appdata`, descrito como não sensível; pasta oculta da
  pessoa e de outros apps; API no nível padrão sem cobrança; cotas por minuto (por usuário, 325.000 unidades,
  com escrita a 50 unidades). Recomenda-se o fluxo Authorization Code com PKCE (o implícito é legado). Pode
  exigir verificação da marca do app no Google. Não confirmamos na documentação se a pasta conta para a cota
  de armazenamento da pessoa.
  [appdata](https://developers.google.com/workspace/drive/api/guides/appdata) ·
  [limites](https://developers.google.com/workspace/drive/api/guides/limits)
- **Dropbox, acesso "App Folder":** OAuth com PKCE para apps só em JavaScript (sem segredo de cliente); o app só
  enxerga a própria pasta. [OAuth](https://docs.dropboxapi.com/dropbox-api/docs/oauth)
- **Prós:** sem servidor próprio, sem custo para o projeto; os dados ficam na conta da pessoa; com E2E, o
  provedor só vê um blob cifrado.
- **Contras:** login com terceiros; `connect-src` passa a liberar o domínio da API; código de OAuth e de
  renovação de token no navegador; cadastro e possível verificação do app no provedor.

### C. Cloudflare Workers + KV / D1 / R2 (mesmo provedor da hospedagem)
Um Worker pequeno recebe e devolve blobs cifrados.

| Serviço | Plano gratuito |
|---|---|
| Workers | 100.000 requisições/dia; 10 ms de CPU por requisição |
| KV | 100.000 leituras/dia; 1.000 gravações/dia; 1 GB; valor até 25 MiB |
| D1 | 5 milhões de linhas lidas/dia; 100.000 gravadas/dia; 5 GB no total; 500 MB por banco |
| R2 | 10 GB-mês; 1 milhão de operações classe A e 10 milhões classe B por mês; sem custo de saída |

Fontes: [Workers](https://developers.cloudflare.com/workers/platform/pricing/) ·
[KV](https://developers.cloudflare.com/kv/platform/limits/) ·
[D1](https://developers.cloudflare.com/d1/platform/pricing/) ·
[R2](https://developers.cloudflare.com/r2/pricing/)
- **Prós:** mesmo provedor e mesma conta do deploy; limites folgados para uso pessoal; servidor mínimo.
- **Contras:** passa a existir um servidor do projeto (controlador na LGPD, ver docs/PRIVACIDADE.md §6);
  precisa de autenticação (ex.: chave derivada no aparelho, ou passkeys); 1.000 gravações/dia no KV limitam o
  uso a poucas pessoas (D1 ou R2 vão mais longe). O preço do R2 acima da faixa gratuita muda em 01/01/2027.

### D. Supabase (plano Free)
Postgres gerenciado com autenticação pronta.
- **Limites:** banco de 500 MB por projeto; 1 GB de arquivos; 5 GB de egress; 50.000 usuários ativos/mês; 2
  projetos ativos; **projetos parados após 1 semana sem atividade**. [preços](https://supabase.com/pricing)
- **Prós:** autenticação e controle de acesso por linha (RLS) prontos.
- **Contras:** a pausa por inatividade não combina com um app pessoal de uso irregular; mais uma conta e mais
  um provedor; dependência de SDK maior.

### E. Firebase (plano Spark)
- **Limites:** Firestore com 1 GiB armazenado, 50 mil leituras, 20 mil gravações e 20 mil exclusões por dia,
  10 GiB/mês de saída; autenticação com 50 mil usuários ativos/mês; **Cloud Storage não está no Spark** (exige
  o plano Blaze, com conta de faturamento). Sem forma de pagamento no Spark.
  [preços](https://firebase.google.com/pricing)
- **Prós:** SDK maduro, offline e autenticação prontos.
- **Contras:** SDK grande (pesa no orçamento de 150 KB); risco de migrar para o Blaze; mais uma conta.

### Recomendação
1. **Primeiro, A com mesclagem:** resolve o caso "trocar de celular" e "usar em dois aparelhos de vez em
   quando" sem servidor, sem conta e sem custo.
2. **Se for preciso automático, B (Google Drive `appDataFolder` ou Dropbox App Folder):** mantém o custo zero
   para o projeto e os dados na conta da pessoa, sem servidor próprio.
3. **C só se houver outros usuários** e a disposição de assumir o papel de controlador (LGPD §6).

Em qualquer opção: **criptografia ponta a ponta** (chave derivada de uma senha de sincronização ou chave
aleatória com código de recuperação, nunca enviada); sincronização **opcional e desligada por padrão**;
mesclagem por `id` + `atualizadoEm` com marcas de exclusão; o servidor ou provedor vê só blobs cifrados.

## 3. Outras ideias (fora do MVP)

- **PIN ou senha para abrir o app**, com cifragem local do IndexedDB (fecha o risco aceito de "aparelho
  desbloqueado", docs/SEGURANCA.md §3.1).
- **Importar mesclando** em vez de substituir (base para a opção A).
- **Medidor de força** da senha do backup.
- **Gestação e lactação** nas referências DRI.
- **Alimentos próprios em porções caseiras** (colher, xícara) com conversão para gramas.
- **Atualizar o Workbox** quando sair a versão maior que corrige os avisos moderados de build (docs/SEGURANCA.md V15).
