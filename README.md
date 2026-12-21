# Finanças · Fase 2

Aplicativo de estudo em React Native, Expo SDK 58, Expo Router e TypeScript. O acesso pessoal usa Supabase Auth e PostgreSQL. A demonstração funciona sem login, mantém seis meses de exemplos em memória e não envia dados ao Supabase.

## Usar a conta pessoal

1. Execute **Previa.cmd** na pasta do projeto se o servidor da porta 3000 ainda não estiver iniciado. Abra [a prévia no PC](http://localhost:3000).
2. Em **Criar conta**, use o endereço que participa da organização do Supabase e uma senha exclusiva de pelo menos 12 caracteres. O cadastro do aplicativo é separado do acesso administrativo ao Supabase.
3. Abra o link de confirmação no PC com o servidor local ativo. Volte ao app e entre com e-mail e senha. O primeiro acesso cria uma conta manual com saldo zero. Para redefinir a senha, selecione **Esqueci a senha** e abra o link no mesmo PC.
4. Para conferir a persistência, registre uma movimentação de teste, saia e entre novamente. No segundo dispositivo use **Atualizar dados** no fim do Início. A atualização entre dispositivos é manual. Uma gravação com versão antiga é rejeitada. Recarregue e confira o extrato antes de repetir a operação.
5. O navegador mantém a sessão apenas em memória. No celular com biometria cadastrada, o token de renovação fica no SecureStore. Após cinco minutos de inatividade ou ao ir para segundo plano, o app solicita autenticação local ou encerra a sessão se o recurso estiver indisponível. Use uma build de desenvolvimento para testar Face ID. 

O envio padrão de e-mail do Supabase tem [limites e restrição de destinatários à equipe](https://supabase.com/docs/guides/auth/auth-smtp). Não adicione pessoas à organização para testar o app. Para distribuir o produto será necessário configurar o serviço de e-mail e substituir localhost pelos domínios e links de produção.

## Configuração para outra cópia

A migração em [supabase/migrations](supabase/migrations/202612210001_financas.sql) já foi aplicada ao projeto atual. Em outro projeto vazio, aplique-a uma única vez e mantenha o esquema financas fora dos esquemas expostos. Configure a Site URL de desenvolvimento como http://localhost:3000 e defina em .env.local apenas EXPO_PUBLIC_SUPABASE_URL e EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY (chave sb_publishable_). Não use chaves administrativas. Sem essas variáveis, a demonstração continua disponível.

O cliente chama financas_read e financas_write com as permissões do usuário. O servidor determina o titular pela sessão. O envio grava uma alteração por transação com controle de revisão. A leitura atual carrega o histórico completo do usuário, adequada ao piloto. Antes de ampliar o volume, adote paginação e agregações no servidor.

## Executar no Windows

As dependências já estão instaladas neste computador. Em uma cópia nova, instale o Node 24 LTS e execute `npm.cmd ci` na pasta do projeto.

1. Abra **Iniciar.cmd** nesta pasta ou rode `npm.cmd start` no PowerShell. Deixe o terminal aberto. Para testar no celular, use o servidor de rede local com QR, aceitando outra porta se necessário.
2. Coloque o computador e o celular na mesma rede Wi-Fi confiável. Instale o Expo Go compatível com o SDK 58.
3. No Android, abra o leitor de QR do Expo Go. No iPhone, entre na mesma conta gratuita do Expo Go e da CLI (execute `npx.cmd expo login` no PC antes de iniciar) e leia o QR pela câmera. Veja o [guia do Expo](https://docs.expo.dev/tutorial/create-your-first-app/).
4. Para testar no navegador, pressione **w** no terminal. Encerre o servidor com **Ctrl+C**.

## Roteiro de teste da demonstração em cada plataforma

Escolha **Explorar demonstração** na tela de acesso.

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

O repositório é local. O teste de PostgreSQL usa PGlite com duas identidades simuladas. A integração com Meu Pluggy fica para uma fase posterior. Mantenha segredos fora do aplicativo e do histórico Git.
