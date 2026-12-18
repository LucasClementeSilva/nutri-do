# Nutri.do

Diário de calorias, macronutrientes e micronutrientes com a **Tabela TACO**, em português do Brasil.

- Instalável no celular (PWA) e 100% offline.
- **Seus dados ficam só no seu aparelho.** Nada é enviado a servidores ou terceiros, e não há contas, anúncios ou rastreadores.
- Backup em arquivo, com criptografia opcional por senha.

> Em desenvolvimento. O app não substitui a orientação de nutricionista ou médico.

## Desenvolvimento

Requer Node.js 22.12+ (o `.nvmrc` indica a versão usada no CI).

```sh
npm ci
npm run dev        # http://localhost:5173
npm run check      # typecheck, testes, checagens de segurança e build
```

Veja [CLAUDE.md](CLAUDE.md) para a arquitetura e as regras do projeto, e [SECURITY.md](SECURITY.md) para reportar vulnerabilidades.

## Documentação

- [Segurança](docs/SEGURANCA.md): checklist OWASP ASVS nível 1 e modelo de ameaças.
- [Privacidade e LGPD](docs/PRIVACIDADE.md): dados tratados, finalidade, retenção e direitos do titular.
- [Roadmap](docs/ROADMAP.md): o que está preparado e as opções de sincronização sem custo.
- [Deploy no Cloudflare Workers](docs/DEPLOY.md): passo a passo, verificação dos cabeçalhos e teste no celular.
- [Proteção da branch main](docs/BRANCH-PROTECTION.md).

## Fonte dos dados

NEPA – Núcleo de Estudos e Pesquisas em Alimentação / Unicamp. *Tabela Brasileira de Composição de Alimentos (TACO)*, 4ª ed. revisada e ampliada. Campinas: NEPA-Unicamp, 2011.

Dados em formato aberto obtidos de [raulfdm/taco-api](https://github.com/raulfdm/taco-api) (licença MIT).

## Licença

[MIT](LICENSE).
