# Como contribuir

[Voltar ao README](README.md)

## Preparar o ambiente

Use Node.js 24 e npm. Instale as dependências com `npm ci` e abra a demonstração com `npm run preview`. Para usar o modo pessoal, consulte o [guia de configuração](docs/configuracao.md).

Adicione pacotes com `npx expo install <pacote>` para receber versões compatíveis com o SDK do Expo.

## Branches

- `main` contém a versão publicada. Cada push nela executa as verificações e publica a demonstração.
- `features` reúne o trabalho em andamento. Cada push nela e cada pull request executam as mesmas verificações, sem publicar.

## Commits

As mensagens seguem o [Conventional Commits](https://www.conventionalcommits.org/pt-br/v1.0.0/), em português e no presente:

```text
feat: adiciona calendário financeiro
fix: evita quebra do selo Demonstração
```

Tipos usados: `feat`, `fix`, `docs`, `refactor`, `test`, `ci` e `chore`. Mantenha cada commit em um assunto.

## Organização do código

| Pasta | O que colocar |
| --- | --- |
| `src/app` | Somente rotas e layouts do Expo Router. |
| `src/features/<funcionalidade>` | Componentes e lógica de uma funcionalidade. |
| `src/components` | Componentes visuais usados por várias funcionalidades. |
| `src/state` | Estado compartilhado e tema. |
| `src/domain` | Regras puras, sem React nem acesso à rede. |
| `src/backend` | Supabase, sessão, armazenamento e fila offline. |

- Use `@/` para importar de outra pasta de `src` e `./` na mesma pasta. Em `src/domain`, use caminhos relativos com extensão, porque os testes executam esses arquivos diretamente no Node.
- Guarde valores monetários em centavos inteiros.
- Não edite uma migração já aplicada. Crie outra em `supabase/migrations`.
- As pastas `android/` e `ios/` são geradas. Configure recursos nativos em `app.json`.

## Antes de enviar

Execute `npm run check`. Se mudar uma tela da demonstração, execute também `npm run demo:build` e `npm run test:e2e`, que precisa do Google Chrome instalado. Inclua testes quando mudar uma regra financeira, uma função do servidor ou uma migração.

Nunca envie `.env.local`, chaves de serviço, tokens ou dados financeiros reais.
