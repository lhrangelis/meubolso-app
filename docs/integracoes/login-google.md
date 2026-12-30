# Login do MeuBolso com Google

1. No [Google Cloud](https://console.cloud.google.com/auth/clients), configure a tela de consentimento com os escopos básicos de identidade, e-mail e perfil. Se o projeto estiver em teste, inclua as contas de teste.
2. Crie um cliente OAuth do tipo Aplicativo da Web. Em URIs de redirecionamento autorizados, cole a URL de callback exibida em Authentication → Providers → Google no Supabase (`https://<projeto>.supabase.co/auth/v1/callback`).
3. Nesse painel do Supabase, ative Google, informe o Client ID e o Client Secret e salve. Mantenha o segredo apenas no painel, fora do app e das variáveis públicas.
4. Em Authentication → URL Configuration → Redirect URLs, adicione `financasdemo:///**` para o aplicativo e `http://localhost:3000/` para a prévia local. Para a web publicada, inclua também a origem HTTPS exata com barra final. Preserve os retornos de recuperação de senha existentes.
5. Na web, rode `npm run preview` e permita pop-ups. No celular, gere uma nova build de desenvolvimento com o módulo expo-web-browser e rode `npm run start:dev`. O Expo Go não registra o esquema próprio do MeuBolso.

Teste o cancelamento, o acesso com uma conta de teste, a saída e o retorno por biometria em aparelho compatível. Confira também o login por senha. O verificador PKCE fica em memória durante a autorização. Se o sistema encerrar o aplicativo, reinicie o login.

Consulte o [guia do Supabase para Google](https://supabase.com/docs/guides/auth/social-sign-in/auth-google) e a [referência do Expo WebBrowser](https://docs.expo.dev/versions/v58.0.0/sdk/webbrowser/).
