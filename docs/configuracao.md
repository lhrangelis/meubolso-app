# Configuração e acesso

[Voltar ao README](../README.md)

## Preparar o ambiente

Use Node.js 24 com npm e execute `npm.cmd ci` na raiz do repositório. O arquivo de dependências travadas acompanha o projeto. A demonstração funciona sem configuração de nuvem.

| Comando no Windows | Uso |
| --- | --- |
| `npm.cmd run preview` ou [Previa.cmd](../scripts/Previa.cmd) | Servidor web local na porta 3000. |
| `npm.cmd start` ou [Iniciar.cmd](../scripts/Iniciar.cmd) | Servidor de desenvolvimento para a rede local com QR Code. |
| `Ctrl+C` no terminal correspondente | Encerrar o servidor. |

## Habilitar o modo pessoal em uma nova instalação

1. Crie um projeto Supabase isolado. Antes de aplicar as [migrações](../supabase/migrations), confira Auth, Vault, Cron e pg_net. Revise `20261224235312_pluggy_net_privado.sql` se o banco já tiver outros agendamentos. Em um ambiente existente, compare o histórico e aplique somente as versões pendentes.
2. Aplique todas as migrações em ordem crescente e mantenha `financas` e `pluggy` fora dos esquemas expostos pela Data API. Antes de cadastrar aparelhos, defina o [destino do push](#destino-do-push).
3. Habilite e-mail e senha, com confirmação de e-mail. Configure a Site URL de desenvolvimento como `http://localhost:3000`.
4. Copie o exemplo e preencha os dois valores no arquivo local com a URL HTTPS e a chave publicável do seu projeto.

```powershell
Copy-Item .env.example .env.local
```

5. Reinicie o Expo e abra [a prévia](http://localhost:3000). Confira se os campos de acesso aparecem. Quando a URL ou o formato da chave forem inválidos, a demonstração continuará disponível.

O cliente aceita URLs no domínio padrão do Supabase e chaves com prefixo `sb_publishable_`. Valores com prefixo `EXPO_PUBLIC_` são incluídos no aplicativo. Nunca use chaves administrativas, senhas do banco ou segredos da Pluggy nesses campos. O Git ignora `.env.local`.

### Destino do push

A migração `20261229120000_push_destino.sql` substitui o endereço fixo das duas migrações de push anteriores, que não precisam ser editadas. Depois de aplicá-la, execute no SQL Editor de cada ambiente, com a URL do próprio projeto e sem barra final:

```sql
insert into financas.push_target(url) values ('https://SEU-PROJETO.supabase.co')
on conflict (id) do update set url = excluded.url;
```

- **Ambiente existente.** Execute o comando logo após a migração. Até lá, os envios remotos ficam parados. Ao retomar, avisos vencidos há mais de um dia são descartados.
- **Sem configuração.** O agendamento falha com `push_target_missing` em `cron.job_run_details` quando há aviso ou recibo a processar. Nenhuma chamada é feita.
- **Backup restaurado em outro projeto.** O destino acompanha a cópia. Suspenda o agendamento `meubolso-push` e corrija a URL antes de reativá-lo.

## Cadastro e recuperação

Escolha **Criar conta**, use uma senha exclusiva com ao menos 12 caracteres e confirme o cadastro pelo link enviado ao seu e-mail. Abra esse link onde fez o pedido e entre com a senha. O primeiro acesso cria uma conta manual com saldo inicial de R$ 0,00.

Para redefinir a senha, use **Esqueci a senha**. O link volta para o lugar do pedido.

- **Celular.** O link abre o aplicativo instalado. A troca só funciona no aparelho que fez o pedido, com o pedido mais recente. O Expo Go não recebe esses links.
- **Web.** O link abre a origem em que o pedido foi feito. Em `localhost`, o servidor precisa estar ativo no mesmo PC.

No Supabase, em **Authentication → URL Configuration → Redirect URLs**, cadastre os retornos usados:

| Retorno | Uso |
| --- | --- |
| `financasdemo:///**` | Aplicativo instalado, incluindo cadastro, recuperação e Google |
| `http://localhost:3000/` | Prévia local |
| `https://SEU-DOMINIO/` | Web publicada com acesso pessoal na raiz do domínio, se houver |

Sem o retorno cadastrado, o Supabase usa a Site URL. Mantenha `{{ .ConfirmationURL }}` nos modelos de e-mail **Confirm signup** e **Reset password**.

O [envio padrão do Supabase](https://supabase.com/docs/guides/auth/auth-smtp) restringe destinatários à equipe do projeto. Cada pessoa que clonar o repositório pode usar a demonstração ou configurar seu próprio projeto. Para testar com outros destinatários, configure SMTP próprio sem conceder acesso administrativo.

## Exclusão de conta

No Início da conta pessoal, **Excluir conta** pede a palavra EXCLUIR e uma nova entrada, por senha ou Google. O recurso exige a migração `20261229150000_excluir_conta.sql`. Sem ela, o app avisa que a exclusão está indisponível e nada é apagado.

- **O que é apagado.** O usuário do Supabase Auth, suas sessões e todos os registros ligados a ele: dados financeiros, vínculos bancários, segredos no Vault, avisos, aparelhos e convites. No aparelho usado, o app também remove o cache e as preferências de avisos.
- **Espaços compartilhados.** Os espaços administrados pela pessoa são encerrados para todos. Os dados pessoais dos demais participantes permanecem.
- **Proteção no servidor.** A função só aceita uma entrada por senha ou Google feita nos últimos cinco minutos. Renovar a sessão não conta.
- **O que permanece.** Backups e logs do Supabase seguem a retenção do projeto. A autorização na Pluggy deve ser revogada por lá. Se a conta excluída era a do titular configurado, remova também `PLUGGY_OWNER_ID` e os itens das variáveis das funções. Outros aparelhos mantêm a cópia local cifrada até a limpeza dos dados do app.
- **Projeto compartilhado.** O acesso apagado é o do projeto Supabase inteiro. Não use o mesmo projeto para outros aplicativos.

## Privacidade e termos

Os textos ficam em [src/domain/legal.ts](../src/domain/legal.ts) e valem para a instalação de quem os publica. Defina `EXPO_PUBLIC_LEGAL_NAME` e `EXPO_PUBLIC_LEGAL_CONTACT` no `.env.local` e no ambiente do EAS. Esses valores são públicos e aparecem no app. Sem eles, as telas mostram **Versão preliminar**.

Na demonstração do GitHub Pages, cadastre `LEGAL_NAME` e `LEGAL_CONTACT` em **Settings → Secrets and variables → Actions → Variables**. Os endereços `/privacidade` e `/termos` podem ser informados às lojas.

Ao mudar os dados coletados, os serviços usados ou os prazos, atualize o texto e a data. Peça uma revisão jurídica antes de distribuir o app ao público.

## Atualizar a partir da Fase 4

As duas primeiras migrações foram renomeadas para coincidir com as versões do projeto original. Se o banco já contém a estrutura da Fase 4, confira o histórico e aplique somente a terceira migração se ausente. Não recrie as tabelas. O aplicativo anterior não persiste os novos campos. Atualize os clientes antes de testar mudanças simultâneas.

## Android e iPhone pelo Windows

### Teste rápido no Android com a Fase 4.1

1. Em **Configurações → Sobre o dispositivo → Informações do software**, confirme o modelo e a versão do Android. O [Expo SDK 58](https://docs.expo.dev/versions/v58.0.0/) exige Android 7.0 ou posterior. Confira também se a Play Store oferece o [Expo Go compatível com o SDK 58](https://expo.dev/go?device=true&platform=android&sdkVersion=58) para aquele aparelho.
2. Conecte o Android e o computador à mesma rede Wi-Fi privada. Em aparelhos que deixaram de receber atualizações de segurança, use somente a demonstração com dados fictícios.
3. No Windows, com as dependências já instaladas, abra **scripts/Iniciar.cmd**. Aceite uma porta alternativa se a padrão estiver ocupada. A prévia web local iniciada com **scripts/Previa.cmd** é exclusiva do PC.
4. No Expo Go, abra o leitor de QR Code, permita o acesso à câmera e leia o código do terminal no Windows. Deixe o terminal aberto. O primeiro carregamento pode demorar enquanto o Metro prepara o aplicativo.
5. Toque em **Explorar demonstração**. Em **Início**, use **Reiniciar demonstração → Começar só com R$ 1.000**. Adicione uma despesa de R$ 45,00 com a data de hoje. O saldo deve cair para R$ 955,00 e o Extrato deve exibir a conta e a despesa.
6. Crie uma conta de saldo zero com referência em hoje. Transfira R$ 100,00 para ela, também com a data de hoje. Confira R$ 855,00 na origem, R$ 100,00 no destino e R$ 955,00 no consolidado. O Dashboard deve manter R$ 45,00 de despesas.
7. Para terminar, pressione **Ctrl+C** no terminal que iniciou o Expo. O teste com Expo Go usa o servidor do PC. Uma instalação independente exige uma build Android.

Se o QR Code não funcionar, verifique se os dois dispositivos podem se comunicar na rede e se o firewall permite o Node.js apenas na rede privada confiável. No terminal aberto na pasta do projeto, tente `npx.cmd expo start --go --lan --port 8082`. Leia o novo código. Consulte o [guia de conexão do Expo](https://docs.expo.dev/get-started/start-developing/) e o [roteiro de testes](qa/testes-por-fase.md).

### Orientações gerais para as duas plataformas

1. Conecte o computador e o aparelho a uma mesma rede Wi-Fi confiável. Execute `npm.cmd start` em outro terminal se a prévia web estiver aberta.
2. Use uma versão do Expo Go compatível com o SDK 58. No Android, use o leitor da aplicação. No iPhone, use a câmera e a mesma conta Expo no aparelho e na CLI. Para autenticar a CLI, execute `npx.cmd expo login` antes de iniciar o servidor.
3. Abra a demonstração antes de testar uma conta pessoal. Para Face ID, use uma build de desenvolvimento compatível. Veja os guias de [Expo Go](https://docs.expo.dev/tutorial/create-your-first-app/) e [biometria](https://docs.expo.dev/versions/latest/sdk/local-authentication/).

## Diagnóstico

| Sintoma | Verificação |
| --- | --- |
| Acesso pessoal indisponível | Verifique as variáveis em `.env.local` e reinicie o Expo. |
| E-mail não recebido | Confira spam, endereço, limites de envio e configuração de SMTP. |
| Link não abre no celular | Confira `financasdemo:///**` nas Redirect URLs e se o aplicativo instalado é uma build com este recurso. Peça um novo link pelo próprio celular. |
| Link expirado ou já usado | Solicite outro em **Esqueci a senha**. Verificadores de e-mail que abrem links automaticamente podem consumi-lo. |
| Conta pessoal pede login após minimizar | Sem biometria compatível, o app encerra a sessão ao entrar em segundo plano ou após cinco minutos de inatividade. No Android 9, cadastre uma digital compatível e entre novamente para testar o desbloqueio. |
| A aba atual não recarrega ao tocar | Para preservar os filtros, toque em **Atualizar dados** no Início ou puxe a consulta para baixo no celular. O gesto só está disponível na conta pessoal, fora dos formulários de edição. |
| Dados divergentes entre aparelhos | Use **Atualizar dados** no fim do Início. Se houver conflito, recarregue e confira o extrato antes de repetir a alteração. |
| Erro ao carregar dados | Verifique conexão e migração. Evite desabilitar as políticas de segurança para corrigir um erro de acesso. |

## Integrações opcionais

- [Google](integracoes/login-google.md) usa o navegador para autenticar o usuário e retornar ao app. Preserve os endereços de recuperação de senha.
- [Pluggy Passport](integracoes/pluggy-supabase.md) exige as funções `pluggy-check` e `pluggy-sync` e a configuração do titular no servidor. O painel de gestão está disponível em desenvolvimento.
- [Push no Android](qa/build-android.md) exige o cadastro do app no Firebase, o arquivo local `google-services.json`, FCM V1 no EAS e a função `meubolso-push`. O arquivo de configuração não acompanha o clone. A demonstração web não precisa dele.

## Atualizar uma instalação existente

O ambiente de desenvolvimento já está preparado para [QA com usuários fictícios](qa/ambiente-supabase.md). Em outros ambientes, confira backup e histórico antes de atualizar. Aplique apenas as versões pendentes em ordem e atualize os clientes antes de gravar. Se os scripts de cartões, fluxo local ou espaços foram aplicados com nomes antigos, compare o conteúdo e reconcilie o histórico antes de qualquer aplicação.

Execute `npm.cmd ci` e depois `npm.cmd run preview`. Para celulares, use `npm.cmd start`. Verifique o retorno do seletor de documentos com o bloqueio biométrico ativo.
