# Segurança do Nutri.do

O Nutri.do é um PWA estático e local-first: não tem servidor, contas nem API. Os dados de saúde ficam no
IndexedDB do aparelho e só saem dele quando a pessoa baixa um backup. Este documento registra o que foi
verificado, como, e o que fica como risco aceito.

Revisado em 18/12/2026 (Etapa 8). Reveja a cada mudança que toque em dados, rede, dependências ou cabeçalhos.

## 1. Superfície de ataque

| Entrada | Origem | Defesa principal |
|---|---|---|
| Campos de formulário (nomes, quantidades, metas, perfil) | usuário | `src/domain/validacao.ts`, renderização só como texto |
| Arquivo de backup importado | arquivo externo, possivelmente adulterado | limite de 10 MB antes de ler, validação completa, gravação tudo ou nada |
| `taco.json` | build (CSVs versionados) | hashes dos CSVs e regeneração conferidos no CI |
| URL (`#/rota`) | usuário/links | só nomes de tela; rota desconhecida cai em "Dia" |
| Código do app | Cloudflare Workers (só arquivos estáticos) + service worker | HTTPS, CSP estrita, precache só da mesma origem |
| Dependências npm | registro npm | lockfile, versões exatas, `ignore-scripts`, `npm audit`, Dependabot |

Não existem: autenticação, sessão, cookies, chamadas de rede em tempo de uso, upload para servidor,
`postMessage`, `iframe`, WebRTC.

## 2. Checklist OWASP ASVS 5.0.0, nível 1

Organizado pelos capítulos do ASVS 5.0.0 (maio de 2025). O nível 1 reúne os requisitos mínimos, a "primeira
camada de defesa". Legenda: ✅ atendido · ➖ não se aplica (com motivo) · ⚠️ atendido em parte / risco aceito.

### V1 Codificação e sanitização
- ✅ Todo texto do usuário é renderizado pelo React como texto (escape automático). Proibidos em `src/`:
  `innerHTML`, `outerHTML`, `insertAdjacentHTML`, `dangerouslySetInnerHTML`, `document.write`, `eval`,
  `new Function`, `setTimeout` com string. O `npm run check:src` falha se aparecerem (roda no CI).
- ✅ Sem montagem de HTML, SQL, comandos ou URLs a partir de dados do usuário. O IndexedDB é acessado por API
  (Dexie), sem linguagem de consulta interpretada.
- ✅ Nomes recusam `<`, `>`, caracteres de controle, de direção bidi (U+202A–U+202E, U+2066–U+2069), separadores de linha (U+2028, U+2029) e BOM: defesa
  em profundidade contra HTML e contra textos que enganam visualmente ("trojan source").
- ✅ SVGs do app são componentes React (sem SVG vindo do usuário).

### V2 Validação e regras de negócio
- ✅ Validação própria e tipada em `src/domain/validacao.ts`, aplicada nos repositórios (toda gravação) e na
  importação. Limites: nome ≤ 120; quantidade e porção ≤ 10.000; nutrientes ≥ 0 com teto por nutriente
  (`TETO_NUTRIENTE`); metas e perfil com faixas plausíveis (`LIMITES`); datas `AAAA-MM-DD` válidas no calendário.
- ✅ Objetos com chaves desconhecidas são recusados; a saída é sempre um objeto novo (sem `__proto__` herdado
  do JSON de entrada).
- ✅ Backup: ids únicos, metas com início único, versão de formato conhecida. Inválido em qualquer ponto →
  recusado por inteiro, nada é gravado (teste em `backup-servico.test.ts` e E2E).
- ✅ Mensagens de erro citam o campo, nunca o valor (nada de dado de saúde ecoado; até 20 erros listados).

### V3 Segurança do front-end web
- ✅ CSP em `public/_headers`, sem `'unsafe-inline'`/`'unsafe-eval'`: `default-src 'self'`, `connect-src 'self'`,
  `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`, `frame-ancestors 'none'`,
  `upgrade-insecure-requests`. O `check:dist` confere que o `dist/` não tem script/style inline, atributos
  `style=`/`on*=`, recursos externos nem source maps.
- ✅ Anti-clickjacking: `frame-ancestors 'none'` + `X-Frame-Options: DENY`.
- ✅ `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `Cross-Origin-Opener-Policy: same-origin`,
  `Cross-Origin-Resource-Policy: same-origin`, `Permissions-Policy` desligando câmera, microfone, geolocalização,
  pagamento e USB.
- ✅ Link externo único (código-fonte) com `rel="noopener noreferrer"`.
- ✅ Nenhum dado de saúde em URL, título da página (`document.title` é fixo por tela) ou nome de arquivo
  (`nutrido-backup-AAAA-MM-DD.json`).
- ➖ Cookies: o app não usa.

### V4 API e web service
- ➖ Não há API. A única "rede" é baixar os arquivos estáticos do próprio app.

### V5 Manipulação de arquivos
- ✅ Importação: tamanho conferido (`File.size` ≤ 10 MB) **antes** de ler; leitura como texto; `JSON.parse` em
  `try`; validação completa. O arquivo nunca é executado nem interpretado como HTML.
- ✅ Exportação: gerada no aparelho via `Blob` (`application/json`), sem passar por servidor.
- ➖ Não há upload para servidor nem armazenamento de arquivos servidos a terceiros.

### V6 Autenticação · V7 Sessão · V8 Autorização · V9 Tokens · V10 OAuth/OIDC
- ➖ Não há contas, login, sessão nem tokens: cada aparelho é de uma pessoa e os dados não saem dele.
- ⚠️ Sem PIN/senha para abrir o app (decisão do MVP). Ver ameaça "aparelho perdido" na seção 3.
- A sincronização futura (docs/ROADMAP.md) trará esses capítulos para o escopo.

### V11 Criptografia
- ✅ Só Web Crypto nativa (`crypto.subtle`), nada de criptografia própria.
- ✅ Backup com senha: PBKDF2-HMAC-SHA-256 com 600.000 iterações (valor recomendado pelo OWASP Password Storage
  Cheat Sheet), sal aleatório de 16 bytes, AES-GCM 256 com IV aleatório de 12 bytes, novo a cada exportação
  (`crypto.getRandomValues`).
- ✅ O cabeçalho (formato, versão, KDF, iterações, sal, IV) entra como dado autenticado (AAD): trocar qualquer
  parâmetro invalida o arquivo. Ao abrir, iterações fora de 600 mil–10 milhões são recusadas (evita
  travar o aparelho com um arquivo forjado).
- ✅ Erro único e genérico ao abrir ("Senha incorreta ou arquivo corrompido."): não revela qual etapa falhou.
- ✅ Senha de 8 a 256 caracteres, normalizada em NFC (a mesma senha digitada em teclados diferentes funciona).
  Não é guardada; o campo é limpo após o uso.
- ✅ Ids gerados com `crypto.randomUUID()`.
- ⚠️ Sem medidor de força de senha: o aviso explica que não há recuperação. Senhas fracas reduzem a proteção
  de um backup vazado (ver seção 3).

### V12 Comunicação segura
- ✅ Servido por HTTPS (Cloudflare Workers, `*.workers.dev`) com `Strict-Transport-Security: max-age=63072000;
  includeSubDomains; preload`. O domínio de topo `.dev` inteiro está na lista de pré-carregamento HSTS dos
  navegadores, então eles nunca usam `http://` (o `http://` de `*.workers.dev` não redireciona, mas não é alcançável
  por navegadores).
- ⚠️ O Cloudflare acrescenta `NEL`/`Report-To` (Network Error Logging): o navegador pode relatar falhas de rede ao
  próprio Cloudflare (`success_fraction: 0.0`, ou seja, só falhas). Não carrega dados do app; o provedor já vê
  o IP de quem acessa.
- ✅ Nenhuma requisição a outros domínios durante o uso (`connect-src 'self'`; confirmado no E2E, inclusive offline).

### V13 Configuração
- ✅ Sem segredos: não há chave de API, `.env` ou credencial. `gitleaks` varre o histórico e o `dist/` no CI;
  secret scanning com push protection ativo no GitHub; `.gitignore` cobre `.env*`, chaves e backups.
- ✅ Build sem source maps e sem mensagens de depuração (`console.*` proibido em `src/`).
- ✅ Service worker: precache só dos arquivos do build, sem cache em tempo de execução de outras origens;
  `cleanupOutdatedCaches`. Versão nova só entra quando o usuário toca em "Atualizar".
- ✅ Cache HTTP: `no-cache` para `index.html`, `sw.js`, manifesto e ícones; `immutable` para `/assets/*` (com hash).

### V14 Proteção de dados
- ✅ Dados só no IndexedDB da origem do app; nada é enviado. Nenhum analytics, rastreador, fonte ou script de
  terceiros.
- ✅ Minimização: só os campos necessários; itens excluídos são apagados de vez após 7 dias
  (`RETENCAO_EXCLUIDOS_DIAS`); o backup leva só itens ativos.
- ✅ Direitos do titular na própria interface: exportar (acesso/portabilidade), editar (correção), apagar tudo
  (eliminação, apaga de verdade todas as tabelas). Ver docs/PRIVACIDADE.md.
- ✅ Backup sem senha exige escolha explícita e mostra aviso de que o arquivo é legível.
- ⚠️ O app não cifra o IndexedDB: a proteção em repouso depende do bloqueio de tela e da criptografia do sistema
  operacional (padrão em Android e iOS atuais).

### V15 Código seguro e arquitetura
- ✅ Dependências mínimas em produção: `react`, `react-dom`, `dexie`, `dexie-react-hooks`, `workbox-window`.
- ✅ `package-lock.json` versionado, `npm ci`, versões exatas (`save-exact`), `ignore-scripts=true` (nenhum script
  de instalação roda), `engine-strict`, `npm audit signatures` no CI.
- ✅ `npm audit --audit-level=high` no CI; Dependabot (npm e GitHub Actions) semanal; actions fixadas por SHA;
  permissões do `GITHUB_TOKEN` só leitura.
- ⚠️ `npm audit` aponta 4 vulnerabilidades **moderadas** em `glob`/`minimatch`, dependências de build do
  `workbox-build` (usado pelo `vite-plugin-pwa` só ao gerar o service worker). Não vão para o app publicado
  e não processam entrada não confiável; a correção exige versão maior do Workbox. `npm audit --omit=dev`: 0.
- ✅ Domínio puro e testado (160 testes), separado de armazenamento e interface.
- ✅ Dados da TACO com origem rastreável: CSVs com hash SHA-256 conferido no CI e `taco.json` regenerado e
  comparado em toda execução do CI.

### V16 Registro de eventos e tratamento de erros
- ✅ Nenhum log com dados: `console.*` proibido em `src/`. Erros mostrados ao usuário são genéricos ou citam só o campo.
- ➖ Registro de eventos de segurança: não há servidor nem contas para auditar.

### V17 WebRTC
- ➖ Não usado.

### Repositório
- ✅ `SECURITY.md` com reporte privado de vulnerabilidades (habilitado no GitHub).
- ⚠️ Proteção da branch `main`: passo a passo em docs/BRANCH-PROTECTION.md; **depende de o mantenedor aplicar
  as regras no GitHub**.

## 3. Modelo de ameaças (STRIDE)

S = falsificação, T = adulteração, R = repúdio, I = divulgação de informação, D = negação de serviço,
E = elevação de privilégio.

### 3.1 Aparelho perdido, roubado ou emprestado
- **STRIDE:** I (ler o diário e o perfil), T (alterar registros), D (apagar tudo).
- **Mitigações:** dados só nesse aparelho, protegidos pelo bloqueio de tela e pela criptografia do sistema; não
  há conta para invadir a partir dele nem dados em outros lugares; o backup com senha permite recuperar
  os dados em outro aparelho; o lembrete de backup a cada 7 dias reduz a perda.
- **Risco residual (aceito no MVP):** com o aparelho desbloqueado, quem estiver com ele vê os dados (não há PIN
  no app). Recomendação: bloqueio de tela. Um PIN com cifragem local está no ROADMAP.

### 3.2 XSS (injeção de script)
- **STRIDE:** E (rodar código na origem do app), I (ler o IndexedDB inteiro), T.
- **Vetores considerados:** nome de alimento próprio, backup adulterado, `taco.json`.
- **Mitigações:** renderização só como texto (React); APIs perigosas proibidas e checadas no CI; nomes com `<`/`>`
  recusados; validação completa do backup; CSP sem inline e sem `eval`, `connect-src 'self'` (mesmo que um
  script rodasse, não conseguiria enviar dados a outro domínio via `fetch`/XHR); sem scripts de terceiros.
  Teste E2E confirma a recusa de `<script>` e de `<img onerror>`.
- **Risco residual:** baixo. Navegação para outro domínio (ex.: `location = ...`) não é bloqueada pela CSP; só
  seria explorável com uma falha de XSS que as camadas acima impedem.

### 3.3 Backup vazado (arquivo enviado por engano, nuvem comprometida, celular de terceiros)
- **STRIDE:** I (conteúdo), T (arquivo adulterado devolvido ao app).
- **Mitigações:** backup com senha é o padrão (PBKDF2 600 mil + AES-GCM 256); nome do arquivo sem dados pessoais;
  backup sem senha só com escolha explícita e aviso. Adulteração é detectada pelo AES-GCM (com AAD) ou pela
  validação, e o arquivo é recusado por inteiro.
- **Risco residual:** senha fraca permite ataque de dicionário offline contra um arquivo vazado; backup sem senha
  vazado é legível. Ambos dependem da escolha do usuário, que é avisado.

### 3.4 Dependência comprometida (cadeia de suprimentos)
- **STRIDE:** E e I (código malicioso entraria no app publicado), T.
- **Mitigações:** só 5 dependências em produção, de projetos grandes e ativos; lockfile com integridade, `npm ci`,
  versões exatas; `ignore-scripts=true` impede código na instalação; `npm audit signatures`; Dependabot e
  revisão de cada atualização por PR com CI; actions fixadas por SHA; gitleaks com binário de hash conferido;
  CSP limita a exfiltração (`connect-src 'self'`) e o `check:dist` barra domínios externos no build.
- **Risco residual:** uma versão maliciosa aceita numa atualização. Por isso: revisar o diff de dependências
  antes de aceitar PRs do Dependabot e não automatizar o merge.

### 3.5 Extensão maliciosa no navegador
- **STRIDE:** I (ler a página e o IndexedDB), T (alterar dados), S (falsificar a interface).
- **Mitigações possíveis do lado do app são limitadas:** extensões com permissão no site rodam fora da CSP. O que
  ajuda: usar o app **instalado** (PWA abre em janela própria; no celular, extensões em geral não rodam) ou
  um perfil de navegador sem extensões. A tela "Privacidade e sobre" já informa que os dados ficam no
  navegador.
- **Risco residual:** aceito e documentado; está fora do controle de um app web.

### Outras ameaças consideradas
- **Hospedagem comprometida ou domínio sequestrado (T/E):** um atacante que publique um build alterado teria
  acesso aos dados de quem atualizar. Mitigações: deploy só a partir do repositório com CI verde, conta do
  Cloudflare com 2FA (guia da Etapa 9), branch protegida, atualização só com toque do usuário.
- **Arquivo enorme ou forjado para travar o app (D):** limite de 10 MB antes da leitura; iterações do PBKDF2
  limitadas a 10 milhões; até 20 mensagens de erro.
- **Repúdio (R):** não se aplica (uso individual, sem transações entre pessoas).

## 4. OWASP Top 10: onde cada risco é tratado

| Risco | Onde |
|---|---|
| Controle de acesso quebrado | Sem contas nem servidor; dados presos à origem pelo navegador (V8 ➖, 3.1) |
| Falhas criptográficas | V11, V12 |
| Injeção (incluindo XSS) | V1, V2, V3, 3.2 |
| Design inseguro | Modelo de ameaças (3), local-first, nada sai do aparelho |
| Configuração insegura | V3, V13, `_headers`, `check:dist` |
| Componentes vulneráveis / cadeia de suprimentos | V15, 3.4 |
| Falhas de identificação e autenticação | ➖ (sem contas); PIN no ROADMAP |
| Falhas de integridade de software e dados | lockfile, SHA nas actions, AES-GCM + validação no backup, hashes da TACO |
| Falhas de registro e monitoramento | V16 (sem servidor; sem logs com dados) |
| SSRF | ➖ (sem servidor) |

## 5. Como verificar

```
npm run check        typecheck, testes, APIs proibidas, TACO, build e dist/
npm audit --omit=dev dependências que vão para o app publicado
```

No navegador (após `npm run build && npm run preview`, que usa a mesma CSP da produção): DevTools → Network sem
requisições a outros domínios; Console sem violações de CSP; Application → Service Workers e Cache Storage só
com arquivos da própria origem. Depois do deploy: `npm run check:deploy -- https://<endereço publicado>` (docs/DEPLOY.md).
