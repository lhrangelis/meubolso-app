# MeuBolso · Supabase para QA

**P03 preparado em 23/12/2026 no projeto de desenvolvimento da configuração local.** O projeto já tinha uma conta. Não criamos uma instância separada nem identificamos outro ambiente de produção. Use exclusivamente identidades sintéticas de teste. Não publique este destino como produção.

## Quarta rodada · 24/12/2026

Use **D como titular principal e B como segundo titular**. A e C têm histórico de faturas quitadas e devem permanecer intactos. D foi criada no projeto de desenvolvimento com credenciais aleatórias protegidas por DPAPI. A autenticação nas duas contas e a leitura da conta pessoal de R$ 1.000 foram verificadas. Os testes de sincronização geram revisões e recibos técnicos mesmo quando o lançamento temporário é excluído. A revisão pode ser diferente de zero.

O [roteiro da quarta rodada](qa/old/PROMPT_QA_04.md) prevalece sobre as instruções das rodadas anteriores. O provisionamento de D não alterou permissões, tabelas, configuração de confirmação, chaves nem migrações.

## Histórico da terceira rodada

Em 23/12/2026, após QA 02, **C substitui A como titular principal**. Onde o checklist indicar A, use C no Android e na Web. Use B como segundo titular. C e B têm R$ 1.000 cada, zero lançamentos, zero cartões e nenhum espaço compartilhado na conferência final. O histórico de revisões e recibos técnicos não está zerado. A original tem R$ 720 e um cartão com três parcelas quitadas. Preserve-a e não a use como base limpa.

A credencial C está em `%LOCALAPPDATA%\MeuBolso\QA\C.xml` no mesmo formato local. O provisionamento foi feito por SQL para a identidade sintética de desenvolvimento, com senha aleatória, hash bcrypt e confirmação administrativa. Não envie e-mail aos endereços de teste. Siga o [roteiro da terceira rodada](qa/old/PROMPT_QA_03.md).

## Acesso no computador de desenvolvimento

1. Inicie o celular com `npm start` e a Web com `npm run preview` em outro terminal. Use a configuração existente de `.env.local` e a prévia em http://localhost:3000. Acesse o modo pessoal.
2. As credenciais originais foram salvas fora do repositório em `%LOCALAPPDATA%\MeuBolso\QA\A.xml` e `B.xml`. As senhas estão protegidas pelo Windows DPAPI. Os arquivos funcionam no mesmo computador e usuário Windows. Não anexe os arquivos, não registre senhas ou tokens em logs, capturas, relatórios ou chats e não coloque esses valores em EXPO_PUBLIC.
3. Em PowerShell local, carregue a identidade escolhida sem imprimir a senha. Troque D por B para a segunda conta. Use a propriedade UserName para o e-mail e GetNetworkCredential().Password somente no preenchimento do login.

```powershell
$conta = Import-Clixml -LiteralPath "$env:LOCALAPPDATA\MeuBolso\QA\D.xml"
```

4. Abra D no celular e D na Web para sincronização e conflitos. Abra B em outro perfil isolado ou janela privada para compartilhamento. Comece com Conta pessoal e R$ 1.000,00 em cada usuário, sem lançamentos, cartões, tags pessoais ou espaços. Use **Atualizar dados** após gravação externa. Os endereços sintéticos em example.com não recebem mensagens. Teste convites dentro do aplicativo sem enviar e-mails. Não use essas contas para validar entrega de e-mail ou recuperação. Encerre as sessões depois dos testes e retire apenas os dados criados na rodada.

## Registro da preparação

O histórico remoto e os nomes em [migrations](../supabase/migrations) coincidem. As três primeiras migrações já estavam presentes. As três seguintes foram ensaiadas com rollback e aplicadas pelo conector. A última trata os apontamentos do Supabase. Os prefixos locais foram alinhados às versões atribuídas pelo servidor. Em outros bancos que tenham os scripts antigos, não repita a execução.

| Migração | Versão remota | Prefixo local anterior |
|---|---|---|
| financas_initial | 20261221144210 | inalterado |
| categorias_pessoais | 20261221165404 | inalterado |
| referencia_e_planejamento | 20261221200814 | inalterado |
| evolucao | 20261223181656 | 20261222042408 |
| fluxo_local | 20261223181659 | 20261222175243 |
| espacos_alertas | 20261223181702 | 20261222180123 |
| indices_e_vinculos | 20261223181838 | 20261223181812 |

- As contagens originais das seis tabelas permaneceram iguais após as migrações funcionais. Todas as 15 tabelas de financas têm RLS e chave primária. A Data API recusou o esquema privado com PGRST106 inclusive autenticado. As RPCs públicas do app negam execução a anon. O despacho também nega execução ao usuário comum.
- Duas identidades sintéticas confirmadas foram provisionadas por SQL somente neste ambiente, em auth.users e auth.identities, com senhas aleatórias distintas e hashes bcrypt. Não há seed de autenticação nas migrações. A conta anterior não foi usada. Login por e-mail habilitado com confirmação obrigatória para cadastros comuns.
- Teste real com a chave publicável e três sessões simultâneas. Uma gravação em A apareceu na segunda sessão A, ficou invisível para B, e a repetição do lote preservou a revisão. Revisão desatualizada e tentativa com outro titular foram recusadas. O espaço ficou privado antes do aceite, B viu apenas o recurso vinculado após aceitar e perdeu acesso após remoção. A leitura mensal funcionou. Espaço e lançamento temporários removidos. Revisões e recibos técnicos permanecem. Sessões de teste encerradas.
- Advisors após a atualização identificaram índices ainda sem uso e proteção contra senhas vazadas desativada. Nenhum alerta de saúde. Revisar essa proteção no painel de Auth conforme o plano antes de produção.
- A validação acima cobre API e banco. Repetir o [checklist Android](checklist-android.md) na interface, incluindo reconexão, bloqueio local e conflitos. A fila de alertas está disponível no banco. Não houve disparos nessa rodada. Para validar o envio remoto com o [APK 1.0.0 (4)](build-qa-android.md), siga os [testes de entrega](qa/TESTES_PENDENTES.md).
