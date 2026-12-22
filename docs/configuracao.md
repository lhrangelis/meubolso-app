# Configuração e acesso

[Voltar ao README](../README.md)

## Preparar o ambiente

Use Node.js 24 com npm e execute `npm.cmd ci` na raiz do repositório. O arquivo de dependências travadas acompanha o projeto. A demonstração funciona sem configuração de nuvem.

| Comando no Windows | Uso |
| --- | --- |
| `npm.cmd run preview` ou [Previa.cmd](../Previa.cmd) | Servidor web local na porta 3000. |
| `npm.cmd start` ou [Iniciar.cmd](../Iniciar.cmd) | Servidor de desenvolvimento para a rede local com QR Code. |
| `Ctrl+C` no terminal correspondente | Encerrar o servidor. |

## Habilitar o modo pessoal em uma nova instalação

1. Crie um projeto Supabase de desenvolvimento. Para o projeto original, as três migrações já foram aplicadas.
2. Em um banco vazio, execute uma vez a [migração inicial](../supabase/migrations/20261221144210_financas_initial.sql), a [migração de categorias](../supabase/migrations/20261221165404_categorias_pessoais.sql) e a [migração de referência e planejamento](../supabase/migrations/20261221200814_referencia_e_planejamento.sql) no SQL Editor, nessa ordem. Os scripts dependem de Supabase Auth. Mantenha o esquema `financas` fora dos esquemas expostos pela Data API.
3. Habilite e-mail e senha, com confirmação de e-mail. Configure a Site URL de desenvolvimento como `http://localhost:3000`.
4. Copie o exemplo e preencha os dois valores no arquivo local com a URL HTTPS e a chave publicável do seu projeto.

```powershell
Copy-Item .env.example .env.local
```

5. Reinicie o Expo e abra [a prévia](http://localhost:3000). Confira se os campos de acesso aparecem. Quando a URL ou o formato da chave forem inválidos, a demonstração continuará disponível.

O cliente aceita URLs no domínio padrão do Supabase e chaves com prefixo `sb_publishable_`. Valores com prefixo `EXPO_PUBLIC_` são incluídos no aplicativo. Nunca use chaves administrativas, senhas do banco ou segredos da Pluggy nesses campos. O Git ignora `.env.local`.

## Cadastro e recuperação

Escolha **Criar conta**, use uma senha exclusiva com ao menos 12 caracteres e confirme o cadastro pelo link enviado ao seu e-mail. Abra esse link no PC com o servidor da porta 3000 ativo. Volte ao aplicativo e entre. O primeiro acesso cria uma conta manual com saldo inicial de R$ 0,00.

Para redefinir a senha, use **Esqueci a senha** e abra o link no mesmo PC. O retorno está configurado para localhost. Para disponibilizar esse fluxo fora do ambiente local, revise os redirecionamentos no Supabase e em [client.ts](../src/backend/client.ts) e [access.tsx](../src/backend/access.tsx).

O [envio padrão do Supabase](https://supabase.com/docs/guides/auth/auth-smtp) restringe destinatários à equipe do projeto. Cada pessoa que clonar o repositório pode usar a demonstração ou configurar seu próprio projeto. Para testar com outros destinatários, configure SMTP próprio sem conceder acesso administrativo.

## Atualizar a partir da Fase 4

As duas primeiras migrações foram renomeadas para coincidir com as versões do projeto original. Se o banco já contém a estrutura da Fase 4, confira o histórico e aplique somente a terceira migração se ausente. Não recrie as tabelas. O aplicativo anterior não persiste os novos campos. Atualize os clientes antes de testar mudanças simultâneas.

## Android e iPhone pelo Windows

### Teste rápido no Android com a Fase 4.1

1. Em **Configurações → Sobre o dispositivo → Informações do software**, confirme o modelo e a versão do Android. O [Expo SDK 58](https://docs.expo.dev/versions/v58.0.0/) exige Android 7.0 ou posterior. Confira também se a Play Store oferece o [Expo Go compatível com o SDK 58](https://expo.dev/go?device=true&platform=android&sdkVersion=58) para aquele aparelho.
2. Conecte o Android e o computador à mesma rede Wi-Fi privada. Em aparelhos que deixaram de receber atualizações de segurança, use somente a demonstração com dados fictícios.
3. No Windows, com as dependências já instaladas, abra **Iniciar.cmd** na pasta do projeto. Aceite uma porta alternativa se a padrão estiver ocupada. A prévia web local iniciada com **Previa.cmd** é exclusiva do PC.
4. No Expo Go, abra o leitor de QR Code, permita o acesso à câmera e leia o código do terminal no Windows. Deixe o terminal aberto. O primeiro carregamento pode demorar enquanto o Metro prepara o aplicativo.
5. Toque em **Explorar demonstração**. Em **Início**, use **Reiniciar demonstração → Começar só com R$ 1.000**. Adicione uma despesa de R$ 45,00 com a data de hoje. O saldo deve cair para R$ 955,00 e o Extrato deve exibir a conta e a despesa.
6. Crie uma conta de saldo zero com referência em hoje. Transfira R$ 100,00 para ela, também com a data de hoje. Confira R$ 855,00 na origem, R$ 100,00 no destino e R$ 955,00 no consolidado. O Dashboard deve manter R$ 45,00 de despesas.
7. Para terminar, pressione **Ctrl+C** no terminal que iniciou o Expo. O teste com Expo Go usa o servidor do PC. Uma instalação independente exige uma build Android.

Se o QR Code não funcionar, verifique se os dois dispositivos podem se comunicar na rede e se o firewall permite o Node.js apenas na rede privada confiável. No terminal aberto na pasta do projeto, tente `npx.cmd expo start --go --lan --port 8082`. Leia o novo código. Consulte o [guia de conexão do Expo](https://docs.expo.dev/get-started/start-developing/) e o [roteiro de testes](testes.md).

### Orientações gerais para as duas plataformas

1. Conecte o computador e o aparelho a uma mesma rede Wi-Fi confiável. Execute `npm.cmd start` em outro terminal se a prévia web estiver aberta.
2. Use uma versão do Expo Go compatível com o SDK 58. No Android, use o leitor da aplicação. No iPhone, use a câmera e a mesma conta Expo no aparelho e na CLI. Para autenticar a CLI, execute `npx.cmd expo login` antes de iniciar o servidor.
3. Abra a demonstração antes de testar uma conta pessoal. Para Face ID, use uma build de desenvolvimento compatível. Veja os guias de [Expo Go](https://docs.expo.dev/tutorial/create-your-first-app/) e [biometria](https://docs.expo.dev/versions/latest/sdk/local-authentication/).

## Diagnóstico

| Sintoma | Verificação |
| --- | --- |
| Acesso pessoal indisponível | Verifique as variáveis em `.env.local` e reinicie o Expo. |
| E-mail não recebido | Confira spam, endereço, limites de envio e configuração de SMTP. |
| Link não abre no celular | Abra o e-mail pelo PC da prévia. No celular, localhost aponta para o próprio aparelho. |
| Conta pessoal pede login após minimizar | Sem biometria compatível, o app encerra a sessão ao entrar em segundo plano ou após cinco minutos de inatividade. No Android 9, cadastre uma digital compatível e entre novamente para testar o desbloqueio. |
| A aba atual não recarrega ao tocar | Para preservar os filtros, toque em **Atualizar dados** no Início ou puxe a consulta para baixo no celular. O gesto só está disponível na conta pessoal, fora dos formulários de edição. |
| Dados divergentes entre aparelhos | Use **Atualizar dados** no fim do Início. Se houver conflito, recarregue e confira o extrato antes de repetir a alteração. |
| Erro ao carregar dados | Verifique conexão e migração. Evite desabilitar as políticas de segurança para corrigir um erro de acesso. |

## Atualização da branch features

1. Use um ambiente de desenvolvimento com backup. Em uma instalação vazia siga primeiro as instruções da Fase 4.1 acima. Se já usa a Fase 4.1, confira se as três migrações anteriores estão presentes.
2. No SQL Editor do ambiente de teste execute uma vez [20261222042408_evolucao.sql](../supabase/migrations/20261222042408_evolucao.sql). Mantenha financas privado. Atualize todos os clientes antes de gravar. Versões antigas desconhecem pendências e cartões.
3. Execute `npm.cmd ci` e depois `npm.cmd run preview`. Para celulares, use `npm.cmd start`. Refaça a build de desenvolvimento para incorporar expo-document-picker, expo-file-system e expo-sharing quando o cliente instalado não incluir os módulos. Verifique o retorno do seletor de documentos com o bloqueio biométrico ativo.
4. Sem a quarta migração o cliente permite consultar a Fase 4.1 e bloqueia gravações que exigem os campos novos. A demonstração continua independente. Não houve implantação remota nesta entrega.
