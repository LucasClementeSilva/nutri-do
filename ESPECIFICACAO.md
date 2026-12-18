# Prompt — PWA "Diário de calorias" (cole no Claude do VS Code)

Você vai atuar como engenheiro de software sênior (fullstack, dados e segurança de aplicações) e me ajudar a construir, do zero e em etapas, um PWA de controle de calorias da minha dieta. Trabalhe neste repositório. Antes de escrever código, leia todo este prompt, explore a pasta e me apresente um plano. Só comece a implementar depois que eu aprovar.

## 0. Premissas que guiam todas as decisões

1. **Gratuito:** custo zero para operar. Nenhum serviço pago, nenhuma API com chave obrigatória, nenhum servidor próprio.
2. **Enxuto:** o mínimo de dependências e de código. Cada dependência nova precisa de justificativa (o que resolve, tamanho, manutenção). Prefira APIs nativas do navegador.
3. **Escalável:** arquitetura *local-first* e estática. O app é servido por CDN, e cada usuário processa e guarda os próprios dados no aparelho. Assim, 1 ou 100 mil usuários custam o mesmo (zero). Deixe portas (interfaces) prontas para, no futuro, plugar sincronização em nuvem sem reescrever o domínio.
4. **Seguro e em conformidade:** OWASP Top 10 e OWASP ASVS nível 1 como referência; LGPD (dados de alimentação, peso e metas são dados de saúde, logo dados pessoais sensíveis, art. 5º, II); privacidade por padrão (nenhum dado sai do aparelho sem ação explícita minha).

Se alguma escolha minha abaixo conflitar com essas premissas, me avise antes de seguir.

## 1. Objetivo do produto

Quero registrar ao longo do dia tudo o que como e bebo, em gramas (g) ou mililitros (ml). O app calcula automaticamente calorias, macronutrientes (proteína, carboidratos, gorduras, fibras) e micronutrientes (sódio, potássio, cálcio, magnésio, fósforo, ferro, zinco, cobre, manganês, vitamina A, B1, B2, B3, B6, vitamina C, colesterol). Também quero cadastrar metas diárias e acompanhar, dia a dia, se estou dentro delas.

Uso principal no celular (Android/iPhone), instalável e 100% funcional offline. Interface em português do Brasil.

## 2. Fonte de dados: TACO embarcada no app

- Base: **TACO 4ª ed. (NEPA/Unicamp, 2011)**, cerca de 597 alimentos com valores por 100 g de parte comestível. A publicação permite reprodução total ou parcial desde que a fonte seja citada: exiba a citação no rodapé e na tela "Sobre".
- Origem dos dados em formato aberto: CSVs do repositório https://github.com/raulfdm/taco-api (licença MIT), pasta `references/csv` (`food.csv`, `categories.csv`, `nutrients.csv`). Copie esses três arquivos para `data/taco-csv/` e mantenha o arquivo de licença MIT junto.
- Script `npm run build:taco` (Node puro, sem dependências) converte os CSVs em `src/data/taco.json` com chaves curtas: `id, nome, categoria, kcal, p, c, f, fib, col, na, k, ca, mg, pho, fe, zn, cu, mn, vitA, b1, b2, b3, b6, vc`. Campo vazio na TACO vira `null` (não analisado ou traço). Nunca trate `null` como zero sem sinalizar na interface.
- O JSON entra no bundle e no cache do service worker: busca instantânea, offline, sem chave, sem custo e sem enviar nada para terceiros.
- **APIs externas (como a TACO API da Codivatech) ficam fora do MVP.** Exigiriam chave, proxy e plano pago para escalar. Crie apenas a interface `FonteAlimentos { buscar(termo), obter(id) }` com a implementação `TacoLocalFonte`, para que outra fonte possa ser plugada no futuro.
- Alimentos próprios: cadastro manual pelo rótulo (por 100 g ou 100 ml), salvo no IndexedDB, aparecendo primeiro na busca.

## 3. Stack (mínima)

- Vite + React + TypeScript (`strict`)
- `vite-plugin-pwa` (manifest, service worker com precache, atualização automática)
- Dexie (IndexedDB) + `dexie-react-hooks`
- Vitest para os testes
- CSS puro, mobile-first, tema claro e escuro via `prefers-color-scheme`
- **Fontes e ícones locais.** Nada de Google Fonts, CDNs ou scripts de terceiros, nem analytics ou rastreadores.
- Hospedagem: **Cloudflare Pages, plano gratuito** (deploy a cada push no GitHub). Alternativa: GitHub Pages.
- Sem backend no MVP.

## 4. Modelo de dados (IndexedDB)

- `registros`: { id (`crypto.randomUUID()`), data 'AAAA-MM-DD', refeicao ('Café da manhã' | 'Almoço' | 'Lanche' | 'Jantar' | 'Ceia'), alimentoId, origem ('taco' | 'proprio'), nome, unidade ('g' | 'ml'), quantidade, por100 (cópia dos nutrientes no momento do registro), criadoEm, atualizadoEm }. Índices: `data`, `[data+refeicao]`.
  - A cópia `por100` garante que o histórico não muda se a base for atualizada.
  - `atualizadoEm` e ids UUID deixam o modelo pronto para uma futura sincronização (*last-write-wins* por registro).
- `alimentosProprios`: mesmos campos de nutrientes + unidade + porcaoPadrao.
- `metas`: { id, inicio 'AAAA-MM-DD', kcal, proteinaG?, carboG?, gorduraG?, fibraMinG?, sodioMaxMg?, toleranciaPct (padrão 5) }.
  - **Metas com vigência:** cada meta vale de `inicio` até a próxima. Trocar a meta hoje não altera a avaliação dos dias passados. Função pura `metaVigente(metas, data)`.
- `config`: perfil { sexo, idade, pesoKg, alturaCm, nivelAtividade, objetivo, proteinaGPorKg }.
- Esquema versionado: para mudar, crie `db.version(n+1)` com `upgrade`. Nunca altere uma versão já publicada.
- Acesso ao banco só pela camada `src/data` (repositórios), nunca direto da UI.

## 5. Funcionalidades do MVP

1. **Registrar consumo:** busca tolerante a acentos e à ordem das palavras ("frango peito grelhado" acha "Frango, peito, sem pele, grelhado"), priorizando preparos prontos (cozido, grelhado, assado) sobre crus. Quantidade em g/ml (aceita vírgula ou ponto), refeição sugerida pelo horário, prévia de kcal e macros. Enter adiciona.
2. **Dia:** lista por refeição com subtotal; editar quantidade, mover de refeição, excluir com "Desfazer"; navegar entre dias; "repetir refeição de ontem"; alimentos recentes e frequentes como atalho.
3. **Resumo do dia:** anel de kcal consumidas × meta; barras de proteína, carbo e gordura × meta; quanto falta ou quanto passou.
4. **Micronutrientes:** % da ingestão diária de referência para adultos (DRI) por sexo; sódio tratado como limite máximo; marcar com * os totais subestimados por falta de dado na TACO.
5. **Metas diárias:**
   - Cadastro manual: kcal (obrigatório), macros em g (opcional), fibra mínima, sódio máximo, tolerância % e data de início da vigência.
   - "Sugerir a partir do meu perfil": Mifflin-St Jeor × fator de atividade ± ajuste do objetivo; proteína em g/kg; gordura 0,8 g/kg; carboidrato completa o restante. A sugestão só preenche o formulário, eu confirmo.
   - Histórico das metas anteriores.
6. **Acompanhamento:** gráfico de 7/14/30 dias (HTML/CSS ou SVG próprio, sem biblioteca de gráficos) com as kcal do dia e a meta vigente de cada dia; status abaixo / na meta / acima com tolerância; média, dias na meta e sequência atual.
7. **Meus dados (LGPD):**
   - Exportar backup em JSON e importar com validação.
   - Backup **criptografado** opcional, com senha (Web Crypto: PBKDF2-SHA-256 com ≥ 600.000 iterações e salt aleatório → AES-GCM 256 com IV aleatório). Nenhuma biblioteca de criptografia.
   - "Apagar todos os meus dados", com confirmação digitada.
   - Pedir `navigator.storage.persist()` para o navegador não apagar o banco, e lembrar de fazer backup se o último tiver mais de 7 dias.
   - Tela "Privacidade e sobre": quais dados são guardados, onde ficam (só no aparelho), que nada é enviado a terceiros, fonte TACO e aviso de que o app não substitui orientação de nutricionista ou médico.
8. **PWA:** instalável, ícones (incluindo *maskable*), offline completo, aviso "nova versão disponível".

## 6. Segurança (obrigatório, verificar em cada etapa)

**No navegador**
- Sem `dangerouslySetInnerHTML`, `innerHTML`, `eval` ou `new Function`. Todo texto do usuário é renderizado como texto.
- **Validação de toda entrada**, com limites: nomes até 120 caracteres; quantidades entre 0 e 10.000; nutrientes ≥ 0 e com teto plausível; datas no formato correto. O backup importado é validado campo a campo antes de gravar, com tamanho máximo de arquivo (ex.: 10 MB), e rejeitado por inteiro se for inválido. Faça a validação com funções próprias e tipadas em `src/domain/validacao.ts`. Se uma biblioteca for realmente necessária, proponha a menor (ex.: valibot) e justifique.
- Nenhum dado de saúde em URL, `console.log`, títulos de página ou mensagens de erro.
- Service worker só faz cache de recursos do próprio app (mesma origem).

**Cabeçalhos HTTP** (arquivo `public/_headers` do Cloudflare Pages)
- `Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; manifest-src 'self'; worker-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'; upgrade-insecure-requests`. Ajuste o build para não precisar de `'unsafe-inline'` nem `'unsafe-eval'`.
- `Strict-Transport-Security: max-age=63072000; includeSubDomains; preload`
- `X-Content-Type-Options: nosniff`
- `Referrer-Policy: no-referrer`
- `Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=()`
- `Cross-Origin-Opener-Policy: same-origin`
- `Cache-Control: no-cache` para `index.html` e `sw.js`; cache longo e imutável para os assets com hash.

**Cadeia de suprimentos e repositório**
- `package-lock.json` versionado; usar `npm ci` no CI; versões fixas.
- GitHub Actions (gratuito) em todo push e pull request: `npm ci` → typecheck → `npm test` → `npm run build` → `npm audit --audit-level=high` → varredura de segredos (gitleaks) → checagem de que o `dist/` não contém `unsafe-inline`, domínios externos nem segredos.
- Dependabot ativado para npm e para as GitHub Actions; actions fixadas por SHA.
- `SECURITY.md` explicando como reportar vulnerabilidades. `.gitignore` cobrindo `.env*`, `dist`, `node_modules`.
- Branch `main` protegida (me passe o passo a passo).

**Conformidade**
- Crie `docs/SEGURANCA.md` com um checklist OWASP ASVS nível 1 aplicável a um PWA local-first, marcando o que foi atendido e como, e um *threat model* curto (STRIDE): aparelho perdido, XSS, backup vazado, dependência comprometida, extensão maliciosa no navegador.
- Crie `docs/PRIVACIDADE.md` com o mapeamento LGPD: dados tratados, finalidade, onde ficam, retenção, direitos do titular (acesso = exportar; eliminação = apagar tudo). Se um dia houver sincronização em nuvem ou outros usuários, liste o que passa a ser exigido (base legal e consentimento específico para dados sensíveis, operador, criptografia, registro de operações).

## 7. Escalabilidade futura (só deixar preparado, não implementar)

- Domínio puro e independente de armazenamento; repositórios atrás de interfaces (`RegistrosRepo`, `MetasRepo`...).
- Caminho sugerido para sincronização opcional entre aparelhos, mantendo o custo zero: criptografia ponta a ponta no cliente antes de enviar (o servidor só guarda blobs cifrados) sobre um backend com plano gratuito. Documente as opções em `docs/ROADMAP.md`, com prós, contras e limites gratuitos atuais (verifique na documentação oficial antes de afirmar).
- Orçamento de desempenho: JS inicial < 150 KB gzip; Lighthouse ≥ 90 em Performance, Acessibilidade, Boas práticas e PWA; carregar o `taco.json` sob demanda (import dinâmico) se pesar no carregamento inicial.

## 8. Estrutura e regras de engenharia

```
src/domain   funções puras: nutrientes, metas, datas, busca, validacao, cripto (sem React e sem IndexedDB)
src/data     taco.json, FonteAlimentos, repositórios Dexie
src/ui       componentes React
scripts/     build-taco.mjs
data/        CSVs da TACO + LICENSE
docs/        SEGURANCA.md, PRIVACIDADE.md, ROADMAP.md
public/      ícones, _headers
```

- Testes Vitest para todo o domínio: escalar e somar nutrientes (com `null`), `metaVigente` (troca de meta no meio do período), situação do dia com tolerância, sequência na meta, sugestão de meta, busca, validação (casos maliciosos: strings enormes, números negativos, `NaN`, `__proto__`, HTML/script em nomes) e ida e volta da criptografia do backup.
- Datas sempre no fuso local, no formato 'AAAA-MM-DD'. Nunca use `toISOString()` para a data do dia.
- Números formatados em pt-BR.
- Acessibilidade (WCAG 2.1 AA): labels, contraste, foco visível, alvos de toque ≥ 44 px, `inputmode="decimal"`.
- Commits pequenos (Conventional Commits), um por etapa.
- Crie e mantenha um `CLAUDE.md` na raiz com as premissas, a arquitetura, os comandos e estas regras.

## 9. Ordem de trabalho

Uma etapa por vez. Ao fim de cada uma, rode typecheck, testes e build, mostre o que mudou e espere meu ok.

1. **Plano:** explore o repositório, proponha a estrutura final, liste tarefas, riscos e dúvidas.
2. **Base:** Vite + React + TS + PWA + Dexie + Vitest, `CLAUDE.md`, `.gitignore`, `_headers`, CI no GitHub Actions, Dependabot, `SECURITY.md`.
3. **Dados:** CSVs da TACO + `build:taco` + testes conferindo alguns alimentos contra a tabela.
4. **Domínio + testes:** nutrientes, metas com vigência, datas, busca, validação.
5. **Telas do MVP:** registrar → dia → resumo → metas → acompanhamento → micronutrientes.
6. **Meus dados:** exportar/importar, backup criptografado, apagar tudo, persistência, tela de privacidade.
7. **PWA, desempenho e acessibilidade:** offline, ícones, Lighthouse, teste no celular (`vite --host`).
8. **Segurança e conformidade:** `docs/SEGURANCA.md`, `docs/PRIVACIDADE.md`, revisão final contra o checklist e correção do que faltar.
9. **Deploy:** passo a passo no Cloudflare Pages (gratuito) ligado ao GitHub; verificação dos cabeçalhos em produção (ex.: securityheaders.com deve dar nota A ou superior).

## 10. Critérios de aceite

- Registrar "150 g de Arroz, tipo 1, cozido" mostra kcal e macros iguais aos da TACO × 1,5.
- Em modo avião, o app abre, busca, registra e mostra o resumo.
- Trocar a meta de 2.000 para 1.800 kcal hoje mantém os dias anteriores comparados a 2.000.
- Importar um backup adulterado (campo com `<script>`, número negativo, arquivo de 50 MB) é rejeitado com uma mensagem clara, sem gravar nada.
- Um backup criptografado só abre com a senha correta.
- O DevTools não mostra nenhuma requisição para domínios externos durante o uso.
- O CI fica verde: typecheck, testes, build, `npm audit` sem vulnerabilidades altas e gitleaks sem achados.
- Custo mensal de operação: R$ 0.

Comece pela etapa 1.
