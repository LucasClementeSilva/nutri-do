# Deploy no Cloudflare Pages

O Nutri.do é um site estático: o Cloudflare Pages (plano gratuito) baixa o repositório do GitHub, roda o build
e publica o `dist/` em `https://<projeto>.pages.dev`. Não há servidor, banco nem segredo para configurar.

Passos conferidos na documentação oficial em 18/12/2026. Os nomes de menus mudam com o tempo, mas a ordem é esta.

## 1. Conta (uma vez)

1. Crie uma conta gratuita em `dash.cloudflare.com` (não precisa de cartão nem de domínio).
2. **Ative a verificação em duas etapas** (My Profile → Authentication). Quem controla a conta controla o
   código que roda no celular de quem usa o app (docs/SEGURANCA.md, "hospedagem comprometida").

## 2. Criar o projeto ligado ao GitHub

1. **Workers & Pages → Create application → Pages → Import an existing Git repository.**
2. Escolha **GitHub** e instale o app "Cloudflare Workers & Pages" com **Only select repositories → nutri-do**
   (só este repositório, não todos).
3. Selecione `nutri-do` → **Begin setup** e preencha:

   | Campo | Valor |
   |---|---|
   | Project name | `nutri-do` (vira `nutri-do.pages.dev`; se estiver ocupado, escolha outro) |
   | Production branch | `main` |
   | Framework preset | `None` |
   | Build command | `npm run check` |
   | Build output directory | `dist` |
   | Root directory | (vazio) |
   | Environment variables | nenhuma |

   - `npm run check` roda typecheck, testes, checagens de segurança, build e `check:dist`. **Se algo falhar, nada
     é publicado.**
   - A versão do Node vem do `.nvmrc`. Se o build reclamar da versão, crie a variável `NODE_VERSION` com
     `22.23.4` (padrão atual do Pages; o projeto exige ≥ 22.12).
   - As dependências são instaladas pelo Pages com o `.npmrc` do projeto (`ignore-scripts=true` vale também lá).
4. **Save and Deploy.** O primeiro build leva poucos minutos.

> A documentação do Cloudflare passou a sugerir "Workers Builds" para projetos novos. O Pages continua
> disponível e atende o projeto (site estático + `_headers`); a decisão foi registrada no CLAUDE.md.

## 3. Ajustes depois do primeiro deploy

1. **Web Analytics: deixe desligado** (projeto → Metrics). Se ligado, o Cloudflare **injeta um script de
   terceiros** no HTML, o que contraria a premissa de privacidade (a CSP também o bloquearia). O
   `check:deploy` acusa se isso acontecer.
2. **Prévias de branch** (Settings → Build → Branch control): mantenha as prévias para `etapa-*` e outras branches
   de trabalho e **exclua `dependabot/*`** (evita gastar builds; o plano gratuito tem 500 por mês). PRs de
   forks não geram prévia.
3. **Prévias são públicas por padrão**, com `X-Robots-Tag: noindex`. Não contêm dados de ninguém (os dados ficam
   no aparelho), então não há risco de privacidade. Se quiser restringir, use Settings → General → *Enable
   access policy* (Cloudflare Access, gratuito para poucos usuários).
4. **Não crie `404.html`**: sem ele, caminhos desconhecidos voltam para o `index.html` (o app usa rotas com `#`).

## 4. Conferir o site publicado

No computador, dentro do projeto:

```
npm run check:deploy -- https://nutri-do.pages.dev
```

O script (`scripts/check-deploy.mjs`) faz só GETs ao próprio app e confere:

- todos os cabeçalhos do `public/_headers` com o valor exato (CSP, HSTS, nosniff, Referrer-Policy,
  Permissions-Policy, COOP, CORP, X-Frame-Options), em HTML, service worker, manifesto, ícones e assets;
- cache: `no-cache` no HTML, `sw.js`, manifesto e ícones; `immutable` nos `/assets/*`;
- `Content-Type` de cada arquivo;
- HTML sem script inline, de outra origem ou beacon de analytics;
- manifesto com ícone maskable;
- `http://` redirecionando para `https://`.

Termina com `0 falha(s)`. Avisos (`!`) são informativos. Exemplo: o Pages acrescenta
`Access-Control-Allow-Origin: *` por padrão, o que é inofensivo aqui, porque o conteúdo é público e estático.

**Se aparecer cabeçalho duplicado** (valor com vírgula, ex.: `Referrer-Policy = strict-origin-when-cross-origin, no-referrer`):
quando um caminho casa com várias regras, o Pages concatena os cabeçalhos repetidos. Corrija o `public/_headers` para
que cada cabeçalho seja definido numa só regra por caminho e publique de novo.

## 5. Teste no celular (checklist manual)

A categoria "PWA" do Lighthouse não existe mais; este é o roteiro equivalente. Use o endereço `*.pages.dev`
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

- **Publicar:** merge na `main` → o Pages faz o build e publica. Prévias por branch servem para testar antes.
- **Voltar uma versão:** projeto → Deployments → escolha um deploy anterior → **Rollback**. Os dados de quem usa
  não são afetados (ficam no aparelho).
- **Custo:** R$ 0 (plano gratuito: 500 builds/mês, até 20.000 arquivos, 25 MiB por arquivo).
- Depois de mudar o `_headers`, rode o `check:deploy` de novo.
