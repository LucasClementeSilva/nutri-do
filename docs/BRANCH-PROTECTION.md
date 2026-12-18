# Proteção da branch `main`

Passo a passo com **Rulesets** do GitHub, gratuitos em repositório público.

> Faça isso **depois** que o CI tiver rodado pelo menos uma vez. A verificação
> obrigatória `verificar` só aparece na lista depois da primeira execução.

## 1. Criar o ruleset

1. Abra o repositório no GitHub → **Settings** → **Rules** → **Rulesets**.
2. **New ruleset** → **New branch ruleset**.
3. **Ruleset name:** `proteger-main`.
4. **Enforcement status:** `Active`.
5. **Bypass list:** deixe **vazia** (nem o administrador pula as regras).
6. **Target branches** → **Add target** → **Include default branch**.

## 2. Marcar as regras

Em **Branch rules**, marque:

| Regra | Por quê |
|---|---|
| **Restrict deletions** | ninguém apaga a `main` |
| **Block force pushes** | o histórico não pode ser reescrito |
| **Require linear history** | histórico limpo e fácil de auditar |
| **Require a pull request before merging** → *Required approvals*: `0` | toda mudança passa por um PR (sozinho, você não consegue aprovar o próprio PR, por isso 0) |
| **Require status checks to pass** → **Add checks** → `verificar` | só entra na `main` o que passou no CI. Marque também *Require branches to be up to date before merging* |

Clique em **Create**.

## 3. Ajustes recomendados no repositório

Em **Settings** → **General** → **Pull Requests**:

- deixe só **Allow squash merging** ou **Allow rebase merging**, para combinar com o histórico linear;
- marque **Automatically delete head branches**.

Em **Settings** → **Advanced Security** (ou **Code security**):

- **Private vulnerability reporting:** `Enable` (usado pelo [SECURITY.md](../SECURITY.md));
- **Dependabot alerts** e **Dependabot security updates:** `Enable`;
- **Secret scanning** e **Push protection:** `Enable` (gratuitos em repositório público).

Em **Settings** → **Actions** → **General**:

- **Workflow permissions:** `Read repository contents and packages permissions`;
- desmarque **Allow GitHub Actions to create and approve pull requests**.

## 4. Como o trabalho flui depois disso

1. Cada etapa é feita numa branch (`etapa-3-dados`, por exemplo), com um commit por tarefa.
2. Ao fim da etapa, abre-se um PR para a `main`. O CI roda.
3. Você revisa o PR. O merge é o seu "ok" para a etapa.
