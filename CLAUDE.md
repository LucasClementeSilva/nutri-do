# CLAUDE.md — Nutri.do

PWA pessoal de controle de calorias, macros e micronutrientes com a Tabela TACO.
A especificação completa é [ESPECIFICACAO.md](ESPECIFICACAO.md): ela é a fonte da verdade.

## Premissas (valem para toda decisão)

1. **Gratuito:** custo zero. Nenhum serviço pago, nenhuma API com chave, nenhum servidor próprio.
2. **Enxuto:** mínimo de dependências e código. Toda dependência nova precisa de justificativa (o que resolve, tamanho, manutenção). Prefira APIs nativas.
3. **Escalável:** local-first e estático (CDN). Cada usuário guarda os próprios dados no aparelho. Repositórios atrás de interfaces para plugar sincronização no futuro.
4. **Seguro e em conformidade:** OWASP Top 10, ASVS nível 1, LGPD (dados de saúde = dados sensíveis). Nada sai do aparelho sem ação explícita do usuário.

## Arquitetura

```
src/domain   funções puras (sem React, sem IndexedDB): tipos, nutrientes, metas, datas, busca, validacao, cripto
src/data     taco.json, FonteAlimentos, interfaces de repositório (repos.ts), Dexie (db.ts) e implementações
src/ui       componentes React; acessam dados só pelos repositórios
scripts/     build-taco.mjs, check-src.mjs, check-dist.mjs, check-deploy.mjs, gerar-icones.mjs
data/        CSVs da TACO + LICENSE MIT do taco-api
docs/        SEGURANCA.md, PRIVACIDADE.md, ROADMAP.md, DEPLOY.md, BRANCH-PROTECTION.md
public/      ícones, robots.txt, _headers (cabeçalhos do site)
```

Stack: Vite 8 + React 19 + TypeScript 7 (strict) + vite-plugin-pwa + Dexie 4 + Vitest. CSS puro, fontes do sistema.

## Comandos

```
npm ci                 instala exatamente o lockfile
npm run dev            servidor de desenvolvimento (vite --host para testar no celular)
npm run build:taco     regenera src/data/taco.json a partir de data/taco-csv
npm run check:taco     falha se o taco.json estiver desatualizado
npm run typecheck      tsc --noEmit
npm test               vitest run
npm run check:src      APIs proibidas em src/
npm run build          build de produção em dist/
npm run check:dist     dist/ sem inline, domínios externos, segredos ou source maps
npm run check          tudo acima, na ordem (é o build command do Workers Builds)
npm run check:deploy -- https://nutri-do.<conta>.workers.dev   confere cabeçalhos, cache e HTML do site publicado
node scripts/gerar-icones.mjs   regenera favicon.svg e os PNG de public/icons (usa o Chrome local; resultado versionado)
```

## Regras de engenharia

- Uma etapa por vez (ESPECIFICACAO.md §9). Ao fim de cada etapa: typecheck, testes e build; mostrar o que mudou e esperar o ok.
- Um commit por tarefa, em Conventional Commits, em português.
- Proibido: `innerHTML`, `dangerouslySetInnerHTML`, `eval`, `new Function`, `document.write`, `console.*` em `src/` (o `check:src` falha).
- Nenhum dado de saúde em URL, log, título de página ou mensagem de erro.
- Datas do dia sempre no fuso local, 'AAAA-MM-DD', via `src/domain/datas.ts`. Nunca `toISOString()`.
- Carimbos de tempo (`criadoEm`, `atualizadoEm`, `excluidoEm`) em milissegundos (`Date.now()`).
- `null` em nutriente = não analisado. Nunca somar como zero sem sinalizar (*) na interface.
- Toda entrada validada em `src/domain/validacao.ts` (funções próprias e tipadas).
- Esquema Dexie versionado: para mudar, `db.version(n + 1)` com `upgrade`. Nunca alterar uma versão publicada.
- Números formatados em pt-BR. Acessibilidade WCAG 2.1 AA (labels, contraste, foco visível, alvos ≥ 44 px, `inputmode="decimal"`).
- CSP sem `'unsafe-inline'`/`'unsafe-eval'`: nada de `<script>`/`<style>` inline nem atributos `style=` no HTML (a prop `style` do React é permitida, pois usa o CSSOM).
- Dependências com versão exata (`.npmrc` com `save-exact`); `ignore-scripts=true` bloqueia scripts de instalação.
- Orçamento: JS inicial < 150 KB gzip; `taco.json` por import dinâmico.

## Decisões tomadas (Etapa 1)

- Repositório GitHub público; deploy em `*.workers.dev` (sem domínio próprio). Licença MIT. Nome do app: "Nutri.do".
- Vitamina A = coluna `rae` (µg RAE) do CSV. "Tr" (traço) → 0; não analisado → `null`.
- Alimentos da TACO só em gramas (o usuário pesa tudo, inclusive líquidos). `ml` só em alimento próprio cujo rótulo é por 100 ml.
- DRI por sexo e faixa etária (19–30, 31–50, 51–70, > 70). Sem gestação/lactação. Sem perfil → pedir para preencher.
- Sexo no perfil: só masculino/feminino, rotulado "sexo biológico, usado só para os cálculos".
- Colesterol: valor absoluto, sem % (não há DRI).
- Sugestão de meta: Mifflin-St Jeor × fator (1,2 / 1,375 / 1,55 / 1,725 / 1,9); objetivo perder −20%, manter 0, ganhar +10%; nunca abaixo da TMB; proteína em g/kg, gordura 0,8 g/kg, carboidrato completa.
- Tolerância vale para kcal e para cada macro com meta. Dia "na meta" = kcal e macros definidos dentro da tolerância. Micronutrientes, fibra e sódio são indicadores à parte.
- Dia sem registro = "sem dados" e quebra a sequência. Hoje só entra na sequência quando já está na meta.
- Exclusão lógica (`excluidoEm`) em registros e alimentos próprios, para sincronização futura. "Apagar todos os meus dados" apaga de verdade.
- Itens excluídos logicamente são apagados de vez após 7 dias (`RETENCAO_EXCLUIDOS_DIAS`, minimização de dados). `excluidoEm` só existe no objeto quando ele está excluído.
- Textos (nomes) recusam `<`, `>`, caracteres de controle, de direção bidi e BOM. Mensagens de erro citam o campo, nunca o valor.
- Perfil: idade mínima 19 (DRI de adultos). A B3 da TACO é niacina pré-formada; a DRI é em equivalentes (o % tende a ficar subestimado).
- Backup cifrado: os parâmetros do cabeçalho entram como AAD do AES-GCM; ao abrir, iterações entre 600 mil e 10 milhões.
- Sugestão de meta também propõe fibra (14 g/1.000 kcal) e sódio máximo (2.300 mg).
- Metas com o mesmo início se substituem (índice único `&inicio`). Histórico só leitura.
- Sem PIN no app no MVP (risco aceito e documentado).
- `taco.json` versionado; o CI confere que é igual ao regenerado e que os CSVs batem com os hashes de `data/taco-csv/ORIGEM.md`.
- Os CSVs do taco-api conferem 100% com a planilha original da Unicamp (ver ORIGEM.md). 6 alimentos não têm kcal na TACO ("*", em reavaliação), entre eles leite integral e desnatado UHT: a UI sinaliza e sugere cadastrar pelo rótulo.
- Cores: grená, verde e branco (só as cores; nenhum escudo, nome ou símbolo de clube).
- Ícones: anel de progresso branco + folha verde sobre fundo grená, gerados de um único desenho em `scripts/gerar-icones.mjs`.
- Nova versão: faixa "Nova versão disponível" com Atualizar/Depois (nunca recarrega sozinho); verificação ao voltar ao app, no máximo 1×/hora.
- Deploy: Cloudflare Workers só com arquivos estáticos (Workers Builds ligado ao GitHub, só este repositório), build command `npm run check`, deploy `npx wrangler deploy`. `wrangler.jsonc` versionado (evita a configuração automática, que alterava o build do Vite). Sem analytics que injete script. Avisos aceitos: `http://` sem redirecionar (TLD `.dev` é HSTS pré-carregado) e `NEL`/`Report-To` do Cloudflare.
- Teste de instalação/offline no celular no endereço `*.workers.dev` publicado (SW exige HTTPS). A categoria "PWA" do Lighthouse não existe mais: usar checklist manual.
