# MeuBolso · Correções após a segunda rodada

23/12/2026 · branch features · SDK 58.1.5 · Expo Go 58.0.7 · Android 9, BlueStacks Pie64, 900 × 1600 · Metro 8081. Comparação com [QA 02](QA_REPORT_02.md). Sem commit, push, publicação ou mudança nas políticas do banco.

**Recomendação — iniciar o reteste funcional e manter o aceite pendente.** Dois defeitos ficaram resolvidos no ambiente de referência. O terceiro, falha ao salvar a agenda, foi corrigido nesse ambiente, mas há uma falha nativa adicional no toque. Não foi executada uma terceira rodada completa dos 53 cenários.

## QA02-01 · Acionamento involuntário do PDF

Antes, dois toques ADB consecutivos no centro de Confirmar importação (430, 937) gravaram duas linhas e abriram ChooserActivity sem solicitação. A trava assíncrona era liberada logo após salvar e o PDF passava a ocupar a região do botão removido.

Em src/app/extrato.tsx o PDF agora precede o cartão de importação. src/files.tsx e src/domain/transfers.ts mantêm a prévia estável e os controles de arquivos bloqueados por 550 ms após o sucesso. A falha de gravação libera a operação com aviso. Não houve mudança na deduplicação.

Reteste com comandos de toque consecutivos na posição real do botão, sem pausa programada, nos temas claro e escuro. O CSV de duas linhas (430, 1007) gerou exatamente duas e R$ 1.011,11. A prévia de 14 linhas após rolagem (430, 838) gerou 14 e R$ 986. Nos quatro casos permaneceu o MeuBolso, sem geração de PDF ou compartilhamento. Ao solicitar PDF explicitamente, o Gerenciador de Mídia salvou o arquivo e o MJ PDF abriu no Android, com resultado R$ 11,11. Repetir R02–R04 com os documentos completos.

## QA02-02 · Alertas locais

A API Android do Expo Go rejeitou setNotificationChannelAsync e a consulta de finance com NullPointerException. Variar descrição, visibilidade, som e vibração não resolveu. A origem interna exata do nulo não foi determinada. Permissão concedida. O agendamento sem channelId funcionou pelo canal padrão documentado do [Expo Notifications 58](https://docs.expo.dev/versions/v58.0.0/sdk/notifications/).

Em src/alerts.native.tsx e src/domain/notificationSetup.ts, Expo Go usa o canal padrão. Builds próprias Android 8+ continuam criando finance e verificando disponibilidade. Os erros distinguem permissão, canal, agenda, preferências e envio remoto. Não foram habilitados push ou permissões de armazenamento.

- C no app pessoal registrou 12 resumos semanais, 13 eventos ao incluir uma conta e um único evento com a conta isolada. Depois de reabrir e autenticar, a preferência foi recuperada. Desativar removeu o evento.
- Com o cartão existente de A, duas compras temporárias no mesmo ciclo geraram um fechamento em 25/01/2027 e um vencimento em 05/02/2027, ambos às 9h locais. Desativar zerou a agenda. As duas compras de teste foram removidas e as três quitadas preservadas.
- **Novo impedimento, QA03-NATIVE.** Foi agendada uma cópia do aviso de conta com o mesmo conteúdo e disparo em seis segundos para observar a entrega sem alterar o relógio. A bandeja exibiu “MeuBolso” e “Conta vence amanhã”, sem valores. Ao tocar, houve encerramento fatal de host.exp.exponent em LauncherActivity.onCreate. Logcat de 16h21min58s registrou IllegalStateException com “Cannot access database on the main thread”. Reabrimos o projeto e conferimos os dados. A falha ocorreu no processo nativo do Expo Go. O ensaio semanal no APK development não reproduziu o crash. O toque em um aviso de conta ainda precisa ser repetido. Não aprovar o toque, entrega no horário real ou estados de bloqueio com base nesse ensaio.

## QA02-03 · Antecipação

Antes, o formulário subtraía o desconto mesmo quando inválido e guardava o aviso anterior. Em src/credit.tsx e src/domain/ledger.ts, prévia e confirmação usam advancePreview. Desconto inválido ou nenhuma seleção exibe travessão. Editar campos ou seleção limpa o aviso. O ciclo de pagamentos permanece igual.

Na demonstração, usamos a árvore de controles do React Native DevTools com uma fatura quitada de R$ 100 e duas parcelas futuras de R$ 100. Antes, desconto de R$ 201 mostrou −R$ 1 e o erro persistiu ao corrigir. Depois, exibiu travessão e recusa. Alterar para R$ 10 exibiu R$ 190 sem erro antes da confirmação. Confirmar reduziu R$ 900 para R$ 710, sem pendências. A sequência completa do checklist usa estorno prévio de R$ 10 e, por isso, espera R$ 720.

## O04 · Resposta perdida

No cliente Android de C, instrumentamos temporariamente o transporte do Supabase via depurador. Após receber HTTP 200 da primeira financas_sync, consumimos a resposta e lançamos erro de rede antes de devolvê-la à fila. Uma leitura separada confirmou uma despesa de R$ 8 e revisão avançada uma vez. O Android manteve um lote e saldo R$ 992. Reenvio pelo retry com o mesmo token recebeu 200, zerou a fila e preservou uma linha e uma única revisão adicional em relação à inicial. O transporte original foi restaurado. O teste simula perda da resposta após commit, sem corte físico de conexão. Nenhuma falha foi introduzida no código distribuído.

A conta sintética C foi criada para substituir A no próximo QA. Testes por RPC com C, segunda sessão C e B confirmaram isolamento, conflito e compartilhamento. A preparação dos dados no Android utilizou o estado do app pelo depurador e a persistência normal. A e B não foram reinicializadas. Os lançamentos temporários foram removidos, as sessões encerradas e a agenda zerada. Ver dados de teste (local, `docs/supabase-qa.md`).

## Verificações e infraestrutura

- Lint e TypeScript passaram. npm test passou em 47/47 com quatro testes adicionais em tests/ledger.test.mjs. Expo Doctor passou em 20/20. A instalação do expo-dev-client via Expo registrou sete alertas npm, cinco moderados e dois altos. Nenhuma atualização forçada.
- Chrome validou arquivos vazio e inválido, CSV, OFX, download e conteúdo do iframe de impressão. Os bundles Android e iOS foram exportados. Sem instalação em aparelho físico ou iOS.
- BlueStacks recebeu MJ PDF, Thunderbird e FairEmail pelo F-Droid. O FairEmail resolveu o link mailto e solicitou uma identidade. Não configuramos conta pessoal, aceitamos contrato em nome do usuário nem enviamos mensagens. E01 ainda requer uma identidade de teste para conferir o destinatário no compositor.
- Configurados app.json, eas.json, .easignore, package.json e lock para APK de desenvolvimento e APK interno qa com bundle. O identificador Android escolhido foi com.luisangelis.meubolso. Os dois APKs 1.0.0 foram gerados pelo EAS em @lhrangelis/financas e instalados no BlueStacks Android 9 x86_64. Procedimento em build Android (local, `docs/build-qa-android.md`).

## Histórico dos APKs Android versionCode 1 em 23/12/2026

- **Development 290a64dc**. A conta C entrou no Supabase. O canal finance recebeu 12 agendamentos semanais. Uma cópia antecipada do aviso semanal apareceu na bandeja com o app em primeiro plano. O toque exigiu novo login e abriu o Dashboard dos últimos sete dias. Não houve falha fatal no processo do MeuBolso.
- **QA fcac57e8**. A instalação por cima de development preservou o pacote. O APK abriu sem Metro e autenticou C com saldo de R$ 1.000 e extrato vazio. A configuração semanal exibiu confirmação e o Android registrou 12 alarmes RTC_WAKEUP.
- **QA03-BG, reproduzido na versão anterior**. Pressionar Home sem biometria encerrou a sessão e removeu os 12 alarmes. Em src/backend/access.tsx, a proteção ao entrar em segundo plano chama exit quando o dispositivo não está protegido. A saída chama stopAlerts, que também remove as preferências. O retorno exigiu login. A entrega em segundo plano fica comprometida nesse cenário. A política de saída precisa ser considerada antes de alterar o cancelamento. Não se validaram entrega real às 9h, biometria, toque no perfil qa ou push remoto. O APK qa ficou instalado e desconectado.

## QA03-BG · Correção e reteste de 23/12/2026

Use os APKs de código 2 (local, `docs/build-qa-android.md`) para a rodada 03. O nome da versão permanece 1.0.0. O teste foi realizado no BlueStacks Android 9 x86_64 sem biometria, com as contas sintéticas C e B e o Supabase de desenvolvimento.

O temporizador de inatividade e o evento de segundo plano usavam a mesma saída da ação “Sair da conta”. Essa saída apagava tanto a sessão quanto as preferências e os agendamentos. A mudança distingue a causa da saída. Sem biometria, a sessão ainda é encerrada automaticamente, mas os avisos locais ficam agendados. O cancelamento remoto continua com a política anterior. Um novo titular remove da agenda e da bandeja os avisos financeiros de outros titulares. As preferências locais de C permitem renovar a agenda quando C volta a entrar.

| Verificação | Development 6852a85f | QA af45e705 |
| --- | --- | --- |
| Configurar semanal, Home, autenticar C | 12 → 12 → 12 | 12 → 12 → 12 |
| Segundo Home | 12 | 12 |
| Acesso ao voltar | Exigiu login | Exigiu login |
| Troca C → B → C | 12 → 0 → 12 | 12 → 0 → 12 |
| Toque em cópia antecipada em segundo plano | Entrega, login e Dashboard de sete dias | Pendente de entrega real |

No APK qa anterior a contagem caiu de 12 para zero quatro segundos após Home. Na nova build development, a cópia antecipada aumentou temporariamente a contagem para 13. Após a entrega restaram 12. Não houve encerramento fatal ao tocar. O teste não confirma o horário real das 9h, o toque nos avisos de conta e cartão, o aparelho bloqueado por biometria ou a entrega remota. Não altera o resultado histórico do Expo Go.

A verificação automatizada passou em 49 testes, lint, TypeScript e 20 verificações do Expo Doctor. A rodada independente de 53 cenários continua necessária.

Nos dois perfis, desativar os avisos ou sair manualmente zerou a agenda. No perfil qa sem Metro, após cinco minutos de inatividade a tela exigiu login, o saldo ficou oculto e os 12 alarmes permaneceram antes e depois da reautenticação. Após saída manual, reinício do processo e novo login, a contagem ficou em zero. O perfil qa permaneceu instalado com a sessão encerrada.
