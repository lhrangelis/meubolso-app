# Finanças · Fase 1

Aplicativo de estudo em React Native, Expo SDK 58, Expo Router e TypeScript. A demonstração abre com duas contas e seis meses de exemplos. Os lançamentos ficam na memória e desaparecem ao recarregar. Cada dispositivo tem sua própria sessão. Não insira dados reais.

## Executar no Windows

As dependências já estão instaladas neste computador. Em uma cópia nova, instale o Node 24 LTS e execute `npm.cmd ci` na pasta do projeto.

1. Abra **Iniciar.cmd** nesta pasta ou rode `npm.cmd start` no PowerShell. Deixe o terminal aberto. Para testar no celular, use o servidor de rede local com QR, aceitando outra porta se necessário.
2. Coloque o computador e o celular na mesma rede Wi-Fi confiável. Instale o Expo Go compatível com o SDK 58.
3. No Android, abra o leitor de QR do Expo Go. No iPhone, entre na mesma conta gratuita do Expo Go e da CLI (execute `npx.cmd expo login` no PC antes de iniciar) e leia o QR pela câmera. Veja o [guia do Expo](https://docs.expo.dev/tutorial/create-your-first-app/).
4. Para testar no navegador, pressione **w** no terminal. Encerre o servidor com **Ctrl+C**.

## Roteiro de teste em cada plataforma

- Em Dashboard, selecione uma conta e toque numa barra para mudar o mês. Toque numa linha do gráfico de categorias para conferir os gastos no Extrato.
- Em Contas, crie uma carteira com saldo zero. Pelo botão +, transfira R$ 50 da conta pessoal. Confira que o saldo consolidado continua igual.
- Em Planejar, ajuste o limite de alimentação. Registre uma compra nessa categoria e confira o novo saldo do orçamento. Crie uma meta e atualize o valor acumulado.
- Toque em um lançamento no Extrato para editá-lo ou excluí-lo.
- Em Início, toque em Reiniciar demonstração e escolha Começar só com R$ 1.000. Essa opção substitui os dados da sessão.
- Selecione Adicionar lançamento. Tente zero e verifique a mensagem de erro. Volte sem salvar e confira que o saldo permaneceu igual.
- Registre 45,00 com descrição Almoço. Confira R$ 955,00 em saldo, R$ 45,00 em despesas e uma única saída no extrato.
- Oculte e revele os valores pelo olho. Reinicie a demonstração e confirme o retorno ao saldo inicial.

## Como estudar o projeto

| Arquivo | Conceito para quem vem do Delphi |
|---|---|
| [Tela inicial](src/app/index.tsx) | O componente descreve a tela a partir do estado, sem atribuir texto a cada controle manualmente. |
| [Adicionar e editar](src/app/despesa.tsx) | O evento de salvar valida a entrada, registra o lançamento e volta ao painel. |
| [Estado](src/state/ledger.tsx) | O contexto fornece a mesma lista às telas durante a sessão. |
| [Regras financeiras](src/domain/ledger.ts) | Funções puras convertem valores e calculam saldo em centavos. |
| [Testes](tests/ledger.test.mjs) | Exercitam as regras sem precisar abrir o aplicativo. |

Execute `npm.cmd test`, `npm.cmd run typecheck` e `npm.cmd run lint` antes de cada commit. A exportação com `npx.cmd expo export --platform all` verifica o empacotamento, sem criar APK ou IPA.

O repositório é local. Supabase, autenticação, persistência, biometria e Meu Pluggy ficam para fases posteriores. Mantenha segredos fora do aplicativo e do histórico Git.
