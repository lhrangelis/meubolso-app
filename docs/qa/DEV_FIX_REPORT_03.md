# MeuBolso · Desenvolvimento após QA 03

Em 24/12/2026, a referência de QA era 43 PASS, 5 FAIL e 5 BLOCKED em 53 cenários. Os ensaios deste documento são direcionados e não substituem a [quarta rodada independente](PROMPT_QA_04.md).

## Data civil · QA03-01

O Hermes do BlueStacks Android 9 divergiu entre os componentes locais de Date e toLocaleDateString com opções de dia, mês e ano. Para 23/12/2026 às 23h50 em São Paulo, o segundo caminho produziu 24/12. Para 31/12 às 23h30, produziu 01/01/2027. A origem interna da divergência entre runtime e sistema permanece indeterminada.

O formatador dateText agora deriva dia, mês e ano de calendarDay, usado na persistência. A apresentação do mês usa o meio do mês como referência. O cálculo semanal também foi corrigido para produzir 12 segundas futuras após as 9h de uma segunda-feira. Não houve correção retroativa de lançamentos já gravados.

No Hermes, com instantes fixos e sem alterar o relógio do aparelho, os dias 23/12, 31/12, 01/01, 29/02 de 2028 e 30/11 permaneceram corretos ao formatar, interpretar e agendar a despesa. R$ 1.000 passaram a R$ 990 nos cinco casos. Na demonstração do Expo Go, a inclusão às 23h50 de 23/12 foi efetivada no dia 23. No Chrome com fuso de São Paulo, o teste de 31/12 às 23h30 registrou R$ 10 e preservou a data ao reabrir a edição.

## Alertas · QA03-02

Os três registros do relatório apontam para host.exp.exponent.LauncherActivity.onCreate e acesso ao banco na thread principal. Essa atividade pertence ao Expo Go. A versão oficial oferecida para o SDK 58 durante o teste era 58.0.7. O projeto não modifica o binário do Expo Go. No Android com esse host, ou no Android 9 quando o Expo Go não informa a versão, o app mostra uma prévia local e orienta usar um APK próprio. Remove agendamentos anteriores daquele titular ao abrir a sessão. No BlueStacks a versão retornou null, a prévia mostrou 12 avisos e o módulo nativo manteve zero. Isso é uma mitigação, sem comprovação de toque nativo no Expo Go.

Em development, ao tocar uma cópia antecipada em primeiro plano, o evento background chegou um milissegundo antes do toque. Em parte dos ensaios a sessão anterior consumiu a resposta. A versão final aguarda 350 ms de atividade estável, cancela a leitura se a tela desmontar e confere a identidade da resposta e do titular. Antes da edição, a navegação volta ao Início para preservar o destino de Voltar. A autenticação permanece obrigatória quando o bloqueio é acionado.

## Arquivos e contas · QA03-03 e QA03-04

O bloqueio de exportação já impedia a duplicação de arquivo. No Android, o CSV gerado rapidamente podia abrir o seletor a tempo de receber o segundo toque. O app mantém o bloqueio até completar 550 ms e só abre o seletor se ainda estiver ativo. No BlueStacks o seletor permaneceu em foco após três segundos em 2/2 ensaios no Expo Go e 4/4 no cliente de desenvolvimento. Depois da primeira limpeza de cache, as três repetições seguintes aumentaram a contagem de CSV em um arquivo por operação. Não houve envio.

Na Web, a condição de arquivamento passava uma string vazia ao componente View. A condição agora é booleana. No Chrome em 390 × 844, abrir, preencher, cancelar, abrir novamente e salvar uma conta de R$ 200 levou o saldo de R$ 15.231,20 a R$ 15.431,20 sem erros de console.

## Regressões e Supabase

- C06 em demonstração com duas parcelas futuras de R$ 100. A interface explica o desconto vazio. Exibiu débito de R$ 200, recusou 201 sem débito, retirou a mensagem ao corrigir para 10 e exibiu R$ 190. Após confirmar, o caixa ficou em R$ 810 com um pagamento por parcela.
- O04 em dois contextos isolados do Chrome, conta D. O transporte descartou a primeira resposta HTTP 200 de financas_sync após gravação. Na primeira sessão havia um lote e R$ 992. A segunda já via a despesa de R$ 8. A segunda chamada zerou a fila sem duplicar a despesa. A exclusão pelo app restaurou R$ 1.000 nas duas sessões. O erro de rede observado nesse teste foi induzido.
- D foi provisionada no Supabase de desenvolvimento. A e C permanecem com histórico. B é a segunda conta. Credenciais protegidas fora do projeto. Sem alteração de esquema ou de políticas de acesso.
- Lint e TypeScript concluídos sem erros, 56 testes aprovados e 20 verificações do Expo Doctor aprovadas. Os testes de regressão incluem virada de ano, ano bissexto, segunda-feira, seleção do host, interrupção de sessão, toque duplo, desconto e perda de resposta.

## APKs finais e limites da validação

As duas builds finais têm versionCode 3 e versão 1.0.0. Use os IDs finais no EAS (local, `docs/build-qa-android.md`) e confira SHA256.txt. As builds preparatórias com o mesmo código foram substituídas após a reprodução do toque simultâneo ao bloqueio.

- **Development ec789565**. Instalação confirmada no Android 9. Três cópias antecipadas de conta em primeiro plano e uma após Home exigiram login, abriram Aviso QA04 e voltaram ao Início, duas pelo botão da tela e duas pelo botão do Android. O disparo regular para 25/12 às 9h permaneceu agendado durante esses testes. O lançamento temporário foi excluído depois pelo APK qa. Os ensaios de C06 e CSV no cliente de desenvolvimento usaram o bundle local atualizado antes da reinstalação final.
- **QA bc436a99**. Inicialização sem Metro, login de D, exclusão pelo Extrato e sincronização. Agenda semanal com 12 antes de Home, 12 após Home e 12 após nova autenticação. Zero após saída manual. O seletor ficou aberto em 3/3 toques duplos de CSV. Na demonstração reiniciada com R$ 1.000, a data real foi 24/12/2026, a inclusão de R$ 10 resultou em R$ 990 e a edição para R$ 15 em R$ 985 com uma linha no dia 24.
- **Estado final**. APK qa na tela de acesso e zero alarmes do pacote. Uma nova leitura autenticada confirmou uma conta de R$ 1.000, zero lançamentos e zero cartões tanto em D quanto em B. Nenhuma alteração de dados reais ou envio de mensagem.
- **Pendências**. O APK qa não foi observado às 23h nem durante disparo real das 9h. Os horários simulados foram isolados no Hermes e na Web. A validação em Android recente, a biometria e tela segura, o diálogo Android 13+, o compositor com identidade e o push remoto dependem de ambientes adicionais. O host Expo Go mantém a limitação documentada. O teste direcionado não libera produção.
