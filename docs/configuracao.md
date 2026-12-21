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

1. Crie um projeto Supabase de desenvolvimento. Para o projeto original, as duas migrações já foram aplicadas.
2. Em um banco vazio, execute uma vez a [migração inicial](../supabase/migrations/202612210001_financas.sql) e depois a [migração de categorias](../supabase/migrations/20261221165108_categorias_pessoais.sql) no SQL Editor. Ela depende de Supabase Auth. Mantenha o esquema `financas` fora dos esquemas expostos pela Data API.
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

## Android e iPhone pelo Windows

1. Conecte o computador e o aparelho a uma mesma rede Wi-Fi confiável. Execute `npm.cmd start` em outro terminal se a prévia web estiver aberta.
2. Use uma versão do Expo Go compatível com o SDK 58. No Android, use o leitor da aplicação. No iPhone, use a câmera e a mesma conta Expo no aparelho e na CLI. Para autenticar a CLI, execute `npx.cmd expo login` antes de iniciar o servidor.
3. Abra a demonstração antes de testar uma conta pessoal. Para Face ID, use uma build de desenvolvimento compatível. Veja os guias de [Expo Go](https://docs.expo.dev/tutorial/create-your-first-app/) e [biometria](https://docs.expo.dev/versions/latest/sdk/local-authentication/).

## Diagnóstico

| Sintoma | Verificação |
| --- | --- |
| Acesso pessoal indisponível | Verifique as variáveis em `.env.local` e reinicie o Expo. |
| E-mail não recebido | Confira spam, endereço, limites de envio e configuração de SMTP. |
| Link não abre no celular | Abra o e-mail pelo PC da prévia. No celular, localhost aponta para o próprio aparelho. |
| Dados divergentes entre aparelhos | Use **Atualizar dados** no fim do Início. Se houver conflito, recarregue e confira o extrato antes de repetir a alteração. |
| Erro ao carregar dados | Verifique conexão e migração. Evite desabilitar as políticas de segurança para corrigir um erro de acesso. |
