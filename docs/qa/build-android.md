# APKs Android para o QA do MeuBolso

O perfil **development** permite depuração com expo-dev-client e Metro. O perfil **qa** é um APK interno com JavaScript embarcado, apropriado para O02 e abertura por notificação sem Metro. Ambos usam o ambiente EAS development e o identificador Android com.luisangelis.meubolso, escolhido para o projeto. Confirme o identificador caso já haja um app ou credenciais de assinatura vinculados. Instale uma variante por vez e termine a sincronização antes de trocar.

## APK neste computador

`npm run build:apk` gera `builds/meubolso-<versão>-<código>.apk` para celular, sem enviar o código. Aumente `versionCode` em `app.json` a cada versão instalada. Para o emulador, use `npm run build:apk -- x86_64`.

1. Requer Git, Node.js 24, JDK 17 e Android SDK em `C:/veste-android` (pastas `jdk17` e `sdk`), com plataforma 37.0, build-tools 37.0.0, NDK e CMake. A pasta muda com `MEUBOLSO_ANDROID`.
2. Mantenha na raiz o `google-services.json` e o `.env.local`. Só as duas variáveis públicas do Supabase entram no APK.
3. A chave de assinatura é a mesma do EAS. Execute `npx eas-cli@latest credentials -p android`, escolha **qa → credentials.json → Download credentials from EAS to credentials.json** e mova `credentials.json` e `keystore.jks` para `Documentos/MeuBolso-chave`. A pasta muda com `MEUBOLSO_CHAVE`. Nunca envie esses arquivos ao Git.
4. Sem a chave, o nome termina em `-teste` e o Android recusa a instalação sobre a versão do EAS.

O build roda em uma cópia em `C:/m`, porque o Windows limita caminhos e o NDK falha com acentos. A pasta muda com `MEUBOLSO_COPIA`.

## Android 1.0.0 · versionCode 4

[Build QA no EAS](https://expo.dev/accounts/lhrangelis/projects/financas/builds/f5fc7ee3-7769-4139-8e94-9e03315492b2) · [Roteiro de instalação e entrega](testes-pendentes.md)

O APK foi gerado com a configuração do Firebase. A entrega de push no aparelho ainda está pendente. O perfil QA permite receber avisos de vínculos existentes. O painel para adicionar ou reconectar bancos é exclusivo do modo de desenvolvimento.

### Reproduzir em outro ambiente

1. Confira o pacote Android em `app.json` e o projeto EAS da sua equipe. Use o mesmo pacote ao cadastrar o aplicativo no Firebase. Configure o OAuth separadamente conforme o [guia de acesso](../integracoes/login-google.md).
2. Baixe o `google-services.json` do aplicativo Android e coloque-o na raiz. Esse arquivo entra na build e está ignorado pelo Git. Mantenha a chave privada da conta de serviço fora do repositório e do pacote.
3. Cadastre a credencial de envio no EAS com `npx eas-cli@latest credentials -p android` em **Google Service Account → Push Notifications (FCM V1)**. Consulte o [guia do Expo](https://docs.expo.dev/push-notifications/fcm-credentials/).
4. Confira o [banco e as URLs dos agendamentos](../configuracao.md), publique [meubolso-push](../../supabase/functions/meubolso-push/index.ts) junto do [módulo de envio](../../supabase/functions/_shared/push.mjs) e valide o agendamento. A função autentica a chamada por uma autorização de uso único do Cron. A implantação usa `--no-verify-jwt` apenas para essa função neste passo.
5. Configure as duas variáveis públicas do Supabase no ambiente EAS usado pelo perfil. Execute `npx eas-cli@latest build --platform android --profile qa`. Confira o APK, instale e execute P01 a P04. Não use o Expo Go para validar push.

## Rodada 04 · Android versionCode 3

Ambos os APKs mantêm o nome de versão 1.0.0. Verifique o código 3 com ADB e o perfil no EAS. O perfil development tem a marca DEBUGGABLE. O qa deve abrir sem Metro. Use os IDs finais abaixo. Os artefatos intermediários a69196ef e 973cdd43 também mostram código 3 e antecedem o ajuste de autenticação ao tocar em um alerta.

| Perfil | Build no EAS |
| --- | --- |
| development | [ec789565](https://expo.dev/accounts/lhrangelis/projects/financas/builds/ec789565-3d7d-4c9b-b612-83efedcd8389) |
| qa | [bc436a99](https://expo.dev/accounts/lhrangelis/projects/financas/builds/bc436a99-b195-4285-9360-2bff06fc63ec) |

## Histórico da rodada 03 · Android versionCode 2

O projeto [@lhrangelis/financas](https://expo.dev/accounts/lhrangelis/projects/financas) está vinculado à conta pessoal. A chave de assinatura fica no EAS. Os dois perfis usam as mesmas duas variáveis públicas do Supabase de desenvolvimento. O vínculo com o EAS não ativa o envio remoto de notificações.

| Perfil | Build no EAS | Uso |
| --- | --- | --- |
| development | [6852a85f](https://expo.dev/accounts/lhrangelis/projects/financas/builds/6852a85f-2c09-4aa4-b11c-e727f6301882) | Depuração e ensaios antecipados |
| qa | [af45e705](https://expo.dev/accounts/lhrangelis/projects/financas/builds/af45e705-8387-4a43-8341-0730df92b98a) | Testes independentes sem Metro |

Para usar o perfil development no BlueStacks sem ocupar a porta do Expo Go, execute os comandos abaixo e abra o endereço http://127.0.0.1:8082 no cliente de desenvolvimento.

```powershell
& "C:\Program Files\BlueStacks_nxt\HD-Adb.exe" -s emulator-5554 reverse tcp:8082 tcp:8082
npm run start:dev -- --localhost --port 8082
```

## Preparação para futuras builds na máquina autorizada

1. Use o terminal do projeto. Autentique a conta responsável com `npx eas-cli@latest login`, depois confirme com `npx eas-cli@latest whoami`. Não compartilhe credenciais.
2. Confira a associação com `npx eas-cli@latest project:info`. Se o projeto não estiver vinculado, use `npx eas-cli@latest init` e selecione o projeto correto. Não crie um duplicado. Não publique no ambiente de produção.
3. No ambiente development do projeto EAS configure somente EXPO_PUBLIC_SUPABASE_URL e EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY do projeto de desenvolvimento. O arquivo .env.local não acompanha a build. Se usar `npx eas-cli@latest env:push development --path .env.local`, confira primeiro que o arquivo contém exclusivamente as duas variáveis públicas, sem segredos e sem sobrescrever outro destino. Não inclua contas, senhas ou chaves administrativas. O modo remoto N06 exige infraestrutura adicional.
4. Verifique os perfis e o pacote antes do upload. Confira quota, assinatura e custos da conta. Não prossiga com cobranças não autorizadas.

```powershell
npx eas-cli@latest config -p android -e development
npx eas-cli@latest config -p android -e qa
npx eas-cli@latest build:inspect -p android -s archive -e qa -o "$env:TEMP/MeuBolso-inspecao-QA"
```

## Geração e instalação

```powershell
npx eas-cli@latest build --platform android --profile development
npx eas-cli@latest build --platform android --profile qa
```

Baixe o APK do perfil desejado na página da build concluída. Instale com o dispositivo correto selecionado. Não desinstale outra versão para contornar conflito de assinatura sem preservar os dados e obter autorização.

```powershell
$adb = "C:\Program Files\BlueStacks_nxt\HD-Adb.exe"
& $adb devices
& $adb -s emulator-5554 install -r "CAMINHO_DO_APK"
```

Para development, use `npx expo start --dev-client`. Para qa, abra o aplicativo instalado sem Metro. Para comparar no Expo Go, use `npx expo start --go`. Verifique P03 em cada instalação, capture versão/ID da build e repita N01–N05 com atenção à abertura pelo toque. Não altere android/ ou ios/ manualmente.

Referências do Expo para [development builds](https://docs.expo.dev/develop/development-builds/create-a-build/), [APKs](https://docs.expo.dev/build-reference/apk/) e [arquivos excluídos](https://docs.expo.dev/build-reference/easignore/).
