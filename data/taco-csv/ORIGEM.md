# Origem dos dados

## Fonte primária

NEPA – Núcleo de Estudos e Pesquisas em Alimentação / Unicamp. *Tabela Brasileira de
Composição de Alimentos (TACO)*, 4ª ed. revisada e ampliada. Campinas: NEPA-Unicamp, 2011.
A publicação permite reprodução total ou parcial desde que a fonte seja citada.

## Formato aberto

Arquivos copiados **sem alteração** do repositório
[raulfdm/taco-api](https://github.com/raulfdm/taco-api), licença MIT ([LICENSE.md](LICENSE.md)),
pasta `references/csv`, no commit
[`06e466ad2f3d76064b587808b1804564b2c40f67`](https://github.com/raulfdm/taco-api/tree/06e466ad2f3d76064b587808b1804564b2c40f67/references/csv).

| Arquivo | SHA-256 |
|---|---|
| `food.csv` | `b74d52b2762ebe76ef3b0545c0c0a4648a7d97a9f0fea19af7df41251b48e62f` |
| `categories.csv` | `c5e4199e12d2c06ab06c5ad0b4a8b56f352e5ec142afbf3c01e18d38fbcc39d2` |
| `nutrients.csv` | `0750a00affaf3450d635a6ace0ad86d35c9a9c008da74ea0a529de36b4d40f20` |
| `LICENSE.md` | `84531908e18b4cc7fa01b0598f6fca6c194c6224e1ca335bf56cc28a06d62103` |

Os arquivos usam quebra de linha CRLF e o `.gitattributes` os mantém byte a byte
(`-text`). Para conferir: `shasum -a 256 data/taco-csv/*.csv data/taco-csv/LICENSE.md`.

## Tratamento dos valores especiais da TACO

Feito pelo autor do taco-api (ver `references/README.md` no repositório de origem):

| Na TACO original | No CSV | No `src/data/taco.json` |
|---|---|---|
| `Tr` (traço: valor entre 0 e o limite de quantificação) | `0` | `0` |
| `NA` (não aplicável / não analisado) | vazio | `null` |
| `*` (amostras em reavaliação) | vazio | `null` |
| célula vazia | vazio ou um espaço | `null` |

## Conferência com a planilha original (2026-12-17)

Todos os 597 alimentos de `nutrients.csv` e `food.csv` foram comparados com a planilha
original da Unicamp (`references/original-Taco_4a_edicao_2011.xls`, mesmo commit),
em 25 colunas de nutrientes e no nome:

- 0 divergências de valor (tolerância: arredondamento da casa decimal do CSV);
- 0 divergências de nome;
- 1.865 `Tr` → `0`; 907 `NA`, 76 `*` e 1.131 vazios → vazio;
- 193 valores numéricos pequenos que arredondam para `0` na precisão do CSV;
- única anomalia: a planilha original tem `,0,02` (erro de digitação) na piridoxina do
  alimento 373; o CSV traz `0.02`, que é a leitura correta.

## Mapeamento para `src/data/taco.json`

| Chave | Coluna do CSV | Unidade (por 100 g) |
|---|---|---|
| `kcal` | `kcal` | kcal |
| `p` | `protein` | g |
| `c` | `carbohydrates` | g |
| `f` | `lipids` | g |
| `fib` | `dietaryFiber` | g |
| `col` | `cholesterol` | mg |
| `na` | `sodium` | mg |
| `k` | `potassium` | mg |
| `ca` | `calcium` | mg |
| `mg` | `magnesium` | mg |
| `pho` | `phosphorus` | mg |
| `fe` | `iron` | mg |
| `zn` | `zinc` | mg |
| `cu` | `copper` | mg |
| `mn` | `manganese` | mg |
| `vitA` | `rae` | µg RAE |
| `b1` | `thiamin` | mg |
| `b2` | `riboflavin` | mg |
| `b3` | `niacin` | mg |
| `b6` | `pyridoxine` | mg |
| `vc` | `vitaminC` | mg |

Colunas não usadas: `moisture`, `kJ`, `ash`, `retinol`, `re`.
