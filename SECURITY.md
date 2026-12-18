# Política de segurança

## Como reportar uma vulnerabilidade

Por favor, **não abra uma issue pública**.

Use o reporte privado do GitHub: na aba **Security** deste repositório, clique em
**Report a vulnerability**. Só os mantenedores veem o relato.

Inclua, se possível:

- o que você encontrou e o impacto;
- os passos para reproduzir (navegador, sistema, versão do app);
- uma sugestão de correção, se tiver.

Respondemos em até 7 dias. Este é um projeto pessoal e voluntário, sem programa de recompensa.

## Escopo

O Nutri.do é um app estático e local-first: não há servidor nem contas, e os dados ficam
só no aparelho de cada pessoa. São relevantes, por exemplo:

- XSS ou qualquer forma de executar código no app;
- falhas na validação do backup importado;
- falhas na criptografia do backup (PBKDF2 + AES-GCM);
- qualquer caminho em que dados saiam do aparelho sem ação explícita do usuário;
- dependências vulneráveis que afetem o app publicado.

**Não envie dados de saúde reais** nos relatos. Use dados fictícios.

## Versões suportadas

Só a versão publicada mais recente recebe correções.

O checklist de segurança e o modelo de ameaças do projeto estão em [docs/SEGURANCA.md](docs/SEGURANCA.md).
