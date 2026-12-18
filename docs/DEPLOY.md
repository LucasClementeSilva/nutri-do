# Deploy no Cloudflare Workers

O Nutri.do é um site estático publicado como **Worker só com arquivos estáticos** (sem código de servidor): o
Workers Builds baixa o repositório do GitHub, roda o build e publica o `dist/` em
`https://nutri-do.<sua-conta>.workers.dev`. Não há banco, segredo nem variável de ambiente para configurar.

Passos conferidos na documentação oficial em 18/12/2026. Os nomes de menus mudam com o tempo, mas a ordem é esta.

## 1. Conta (uma vez)

1. Conta gratuita em `dash.cloudflare.com` (não precisa de cartão nem de domínio).
2. **Ative a verificação em duas etapas** (My Profile → Authentication). Quem controla a conta controla o
   código que roda no celular de quem usa o app (docs/SEGURANCA.md, "hospedagem comprometida").
3. O subdomínio da conta (`<sua-conta>.workers.dev`) aparece no endereço público do app. Se ele lembrar seu
   e-mail ou nome e você preferir outro, troque em Account home → Account details → Subdomain **antes** de
   divulgar o endereço.

## 2. Criar o Worker ligado ao GitHub

1. **Workers & Pages → Create application → Import a repository** → GitHub.
2. Instale o app "Cloudflare Workers & Pages" com **Only select repositories → nutri-do** (só este repositório).
3. Configure (ou confira depois em **Settings → Build**):

   | Campo | Valor |
   |---|---|
   | Git branch | `main` |
   | Build command | `npm run check` |
   | Deploy command | `npx wrangler deploy` (padrão) |
   | Preview command | `npx wrangler preview` (padrão) |
   | Root directory | (vazio) |
   | Build variables | nenhuma |

   - O `wrangler.jsonc` do repositório define o nome (`nutri-do`), a pasta publicada (`./dist`) e o modo SPA.
     Como ele existe, o Cloudflare **não** aplica a "configuração automática" (que alteraria o build do Vite).
   - `npm run check` roda typecheck, testes, checagens de segurança, build e `check:dist`. **Se algo falhar, nada
     é publicado.**
   - A versão do Node vem do `.nvmrc`. Se o build reclamar, crie a variável `NODE_VERSION` com `24.22.1`
     (padrão atual da imagem de build; o projeto exige ≥ 22.12).
   - As dependências são instaladas com o `.npmrc` do projeto (`ignore-scripts=true` vale também lá).
4. Salve e rode o primeiro deploy.

## 3. Ajustes

1. **Analytics de terceiros: não ligue.** Nada que injete script no HTML (ex.: Web Analytics com snippet). O
   `check:deploy` acusa script injetado.
2. **Prévias** (Settings → Build → Branch control → *Enable Preview Builds*): cada push em outra branch gera uma
   prévia pública em `<nome>-nutri-do.<sua-conta>.workers.dev`. Elas não contêm dados de ninguém (os dados ficam
   no aparelho). Desligue se preferir economizar builds; para restringir o acesso, use Cloudflare Access.
3. **Não crie `404.html`**: o modo SPA do `wrangler.jsonc` já devolve o `index.html` para caminhos desconhecidos.

## 4. Conferir o site publicado

No computador, dentro do projeto:

```
npm run check:deploy -- https://nutri-do.<sua-conta>.workers.dev
```

O script (`scripts/check-deploy.mjs`) faz só GETs ao próprio app e confere:

- todos os cabeçalhos do `public/_headers` com o valor exato (CSP, HSTS, nosniff, Referrer-Policy,
  Permissions-Policy, COOP, CORP, X-Frame-Options), em HTML, service worker, manifesto, ícones e assets;
- cache: `no-cache` no HTML, `sw.js`, manifesto e ícones; `immutable` nos `/assets/*`;
- `Content-Type` de cada arquivo;
- HTML sem script inline, de outra origem ou beacon de analytics;
- manifesto com ícone maskable;
- `http://` → `https://`. Em `*.workers.dev` o `http://` responde sem redirecionar. Isso vira aviso, porque o TLD
  `.dev` inteiro é HSTS pré-carregado: navegadores nunca abrem `http://` nele.

Termina com `0 falha(s)`. Avisos (`!`) são informativos:

- `NEL`/`Report-To`: cabeçalhos que o Cloudflare acrescenta. O navegador só relata **falhas** de rede, e só ao
  próprio Cloudflare (`success_fraction: 0.0`), sem dados do app.
- `Access-Control-Allow-Origin: *`, se aparecer: padrão da plataforma, inofensivo aqui (conteúdo público e
  estático).

**Se aparecer cabeçalho duplicado** (valor com vírgula): quando um caminho casa com várias regras do `_headers`,
os valores repetidos são concatenados. Defina cada cabeçalho numa só regra por caminho e publique de novo.

Opcional: uma nota externa dos cabeçalhos (ex.: securityheaders.com) deve dar **A+**, já que todos os cabeçalhos
avaliados estão presentes e a CSP não tem `unsafe-inline`.

## 5. Teste no celular (checklist manual)

A categoria "PWA" do Lighthouse não existe mais; este é o roteiro equivalente. Use o endereço HTTPS publicado
(o service worker exige HTTPS).

**Android (Chrome)**
- [ ] Abre e mostra a tela Dia; o menu ⋮ oferece **Instalar app**.
- [ ] Instalado, o ícone aparece arredondado ou recortado sem cortar o desenho (ícone maskable).
- [ ] Abre em janela própria (sem barra de endereço), com a barra de status grená.
- [ ] Registrar 150 g de "Arroz, tipo 1, cozido" mostra 192 kcal.
- [ ] **Modo avião:** fechar e reabrir o app; buscar, registrar e ver o resumo funcionam.
- [ ] Meus dados → Armazenamento diz "O navegador não vai apagar seus dados…" (ou oferece o botão para pedir).
- [ ] Backup com senha baixa um arquivo `.cifrado.json`; restaurar com a senha certa funciona.

**iPhone (Safari)**
- [ ] Compartilhar → **Adicionar à Tela de Início**; o ícone aparece sem fundo transparente.
- [ ] Aberto pela tela de início, roda em tela cheia; teclado numérico nos campos de quantidade.
- [ ] Modo avião: abre e registra.
- [ ] Observação: o Safari pode apagar dados de sites não usados por semanas; instalar na tela de início reduz
      esse risco. Faça backups.

**Nova versão**
- [ ] Depois de um novo deploy, ao voltar ao app aparece "Nova versão disponível"; **Atualizar** recarrega na versão
      nova sem perder dados. (A verificação ocorre no máximo 1 vez por hora; fechar e abrir o app também atualiza.)

## 6. Rotina

- **Publicar:** merge na `main` → o Workers Builds roda `npm run check` e publica. Prévias por branch servem
  para testar antes.
- **Voltar uma versão:** Worker → Deployments → ⋯ ao lado da versão → **Rollback** (ou `wrangler rollback`). Os dados
  de quem usa não são afetados (ficam no aparelho).
- **Custo:** R$ 0. Pela documentação de preços, "requests to static assets are free and unlimited": só requisições
  que executam código de Worker contam no limite diário, e o app não tem código de servidor.
- Depois de mudar o `_headers` ou o `wrangler.jsonc`, rode o `check:deploy` de novo.
