# MeuBolso · QA 03 · Android

**Parecer — não liberar sem corrigir a data do lançamento e concluir a validação nativa de alertas.** A importação não disparou PDF em doze tentativas e a antecipação, a fila e a troca de titular passaram. Encontrei uma despesa fictícia indo para o dia seguinte às 23h50. O toque em notificações encerrou o Expo Go em três de três ensaios. A falha não apareceu no APK development.

| Rodada | Avaliados | Com veredito funcional | PASS | FAIL | BLOCKED | PENDING |
|---|---:|---:|---:|---:|---:|---:|
| 02 | 53 | 44 | 39 | 5 | 8 | 1 |
| 03 | 53 | 48 | 43 | 5 | 5 | 0 |
| Variação | 0 | +4 | +4 | 0 | −3 | −1 |

Cada código tem um único estado. Os 5 bloqueados incluem tentativas parciais. Em D03 a variante noturna do fluxo de despesa prevalece sobre o caso diurno aprovado. Em N02–N05 o encerramento do Expo Go prevalece sobre os êxitos parciais e as pendências das 9h. As cinco reprovações correspondem a dois problemas, não a cinco causas independentes. QA03-BG é um controle adicional fora da soma. Não há aprovação de entrega regular por inferência a partir da agenda.

## Ambiente e método

- 23 e 24/12/2026, São Paulo (UTC−3), branch `features`, HEAD `20202d7`, árvore com alterações locais anteriores. Os APKs identificam os artefatos do EAS. O bundle local foi exercitado em development e Expo Go. Não se presume equivalência integral do código embarcado com a árvore local.
- BlueStacks Pie64, SM-G998B, Android 9, ADB emulator-5554, 900 × 1600, leitor rotacionado em 1600 × 900. Pacote com.luisangelis.meubolso 1.0.0, versionCode 2 confirmado a cada instalação. QA af45e705-8387-4a43-8341-0730df92b98a embarcado sem Metro. Development 6852a85f-2c09-4aa4-b11c-e727f6301882 depurável, Metro 8082. Substituição por instalação sobre o pacote após sair, sem apagar dados. Expo Go 58.0.7 via Metro 8083. Web preview 3001, Chrome 136.0.7103.49, 390 × 844, perfis isolados.
- ADB para gestos físicos, foco, alarmes, imagens e Logcat. DevTools para acionar controles e ler a árvore de interface, agenda e transporte. Chrome automatizado para as segundas sessões. Os toques de precisão foram feitos por ADB. Sem alteração de relógio, fontes do aplicativo, commits ou escritas administrativas. C substituiu A. B foi o segundo usuário. As sete versões remotas foram conferidas pelo histórico de migrações em leitura e coincidem com o roteiro. Não consultei tabelas de usuários.
- Expo lint e tsc --noEmit concluídos com código 0. npm test 49/49 (referência 47), expo-doctor 20/20.

## QA03-01 • D03 • Alto

Em 23/12/2026 às 23h50 (UTC−3), abrir demonstração → Adicionar lançamento. Informar 10 e Fuso sem trocar a data. Esperado 23/12 e débito imediato. O formulário indicou 24/12 e a despesa ficou pendente. Caixa R$ 15.231,20, previsão R$ 15.221,20. Repetido em duas aberturas de formulário no qa, uma gravação. Ver Date.png e DateResult.png. No development, no mesmo instante lógico, Date.toString() indicou 23/12 23h50 GMT−0300 e toLocaleDateString pt-BR com dia, mês e ano retornou 24/12. Isso sugere diferença de fuso na formatação usada em dateText. Validar a data civil local perto da meia-noite e na virada de mês e ano, incluindo agenda e edição. A mesma expressão para 23/12 23h50 divergiu no Expo Go. No development, 31/12 22h30 retornou 31/12, mas 23h30 retornou 01/01/2027. Testes de formatação com instantes fixos, sem mudar o relógio. Após a meia-noite o próprio qa voltou a sugerir a data correta e debitou 45, editados para 50 (dateNow, qa45, qa50). Conferir src/app/despesa.tsx:70 e src/domain/ledger.ts:186 e 531. A combinação de hora local com formatação localizada explica a hipótese. A causa no sistema ou runtime ainda requer isolamento.

## Falhas e observações

### QA03-02 • N02 a N05 • Crítico no Expo Go

1. No Expo Go 58.0.7, entrar com C com uma conta pendente para 26/12 e duas compras no ciclo de 05/02. Salvar alertas locais e verificar os 15 itens.
2. Pelo DevTools, copiar um aviso existente preservando título, texto e dados de navegação no próprio aparelho. Alterar apenas o disparo para poucos segundos à frente, minimizar e tocar no aviso entregue.
3. Repetir para conta, semanal e fechamento. O esperado é autenticação seguida da tela de destino. O processo host.exp.exponent encerrou às 00h04min55s, 00h06min28s e 00h07min03s. O primeiro retorno exigiu interromper o processo travado e reabrir. Não houve perda da agenda regular.

Logcat em crash.txt contém `IllegalStateException: Cannot access database on the main thread` em `host.exp.exponent.LauncherActivity.onCreate`. A evidência aponta para o caminho de inicialização do Expo Go. Não permite atribuir o erro ao banco do MeuBolso nem concluir que o APK qa falha. Em development, os toques de conta, fechamento, vencimento e semanal abriram o destino correto. Repetir em aparelho Android atual e no APK de distribuição com disparos regulares.

### QA03-03 • Compartilhamento CSV • Baixo

Demonstração → Extrato → Importar ou exportar, com uma despesa. Tocar duas vezes em Exportar seleção em CSV nos centros observados (450,551) e (450,611). Esperava uma exportação e oportunidade de escolher o destino. Em 2/2 houve um único arquivo por ação, mas o seletor não permaneceu disponível. O Android registrou ChooserActivity às 00h29min06s e 00h29min37s. A tela voltou com a mensagem de compartilhamento encerrado. Um toque simples manteve o seletor aberto. Hipótese de segundo toque fora da área do seletor já aberto. Conferir doubleCSV.png e doublePDF.png. Nenhum destinatário recebeu dados. Avaliar se o produto deve manter o seletor nessa situação ou orientar a nova tentativa.

### QA03-04 • Web • Baixo

Na demonstração Web, abrir Contas → Nova conta, preencher nome e saldo e cancelar. Abrir novamente e salvar. O console deveria permanecer sem erros. Em 2/2 aberturas apareceu `Unexpected text node: . A text node cannot be a child of a <View>.` O preenchimento também reproduziu o erro. Ao salvar 200 a soma foi 1.200. A pilha em console.txt passa por Card (shared.tsx:167) e Accounts (contas.tsx:102). Inspecionar a expressão condicional da linha 150 com identificador vazio no cadastro. A persistência financeira não falhou nessa reprodução.

Metro também registrou falha de desserialização do cache com nova varredura bem-sucedida, avisos de cores no terminal, limitações do Expo Go e avisos de formato induzidos pelos testes negativos. Não identifiquei outra exceção fatal do app próprio nos registros examinados. A coleta foi por recortes do Logcat, console e leituras do DevTools, sem promessa de cobertura contínua durante a desconexão física.

## QA03-BG • A03 e N04–N05

**Passou nos dois APKs para os controles locais sem biometria.** As contagens vieram de RTC_WAKEUP do pacote próprio. O log bg.txt fornece os horários locais. Em schedule.txt, horários de coleta em UTC terminam em Z, datas dos disparos são locais e a lista é uma amostra dos próximos itens com total completo. A tabela separa a agenda regular das cópias antecipadas.

| Etapa | qa embarcado | development |
|---|---|---|
| C antes dos lançamentos | 23h42, 0 → 12 às 23h43 | 23h52, 12 semanais, finance |
| Home pelo menos 4 s, retorno e login 1 | 23h43, 12 → 12 → 12 | 23h53, 12 → 12 → 12 |
| Repetição 2 | 23h43, 12 → 12 → 12 | 23h53, 12 → 12 → 12 |
| Inatividade | 23h43min57s a 23h49min04s, acesso protegido e 12 | 23h53min31s a 23h58min37s, acesso protegido e 12 |
| Antecipação semanal | Sem depurador | 13 com cópia, Home, aviso genérico e login de C, Dashboard 7 dias com 0, voltaram 12. Novo controle com gastos às 00h19, 90 como no Extrato |
| Troca para B | B 0 e C 12 após inatividade e também após Home às 00h52–00h53 | Segunda cópia de C tocada após Home, B abriu seu Início com 0 alarmes, sem dados de C. C voltou com 12 |
| Desativar, reativar e sair | 0 → 12 → 0 às 23h49 | 0 → 12 → 0 às 00h00 |
| Reabrir e autenticar C | 0, sem acesso prévio aos dados | 0, sem acesso prévio aos dados |

**Registros de notificação.** Uma conta de 11 para 26/12 gerou um aviso para 25/12/2026. Compras de 12 e 13 em 26 e 27/12 geraram um fechamento em 25/01/2027 e um vencimento em 05/02/2027. O semanal começou em 28/12/2026. Todos às 9h. Em D e G, conta, fechamento, vencimento, semanal e combinação resultaram respectivamente em 1, 1, 1, 12 e 15. D usou finance. G deixou o canal sem identificador explícito, como esperado. A renovação após reabertura manteve 15 nos dois ambientes. Ao desativar todos, ambos mostraram 0.

- Em D, cópia de conta com o app em primeiro plano abriu a edição de AvisoQA após autenticação. Após Voltar, observei a tela de acesso e precisei entrar novamente. Revalidar a pilha de navegação com o menu de desenvolvimento ausente. O fechamento com Home e o vencimento com o app removido dos recentes e processo ausente abriram Contas. No painel do Android os textos eram genéricos e sem valores. A cópia semanal abriu o Dashboard e não expôs dados de C ao trocar para B.
- N01 teve negativa real nas configurações de D, com retorno denied e zero agendamentos. A mensagem orientou habilitar o app. Com permissão global concedida e só o canal Finanças desligado, a mensagem identificou o canal Android e houve 0 agendamentos. Restaurar cada configuração permitiu novamente 12. O pedido interativo de permissão de Android 13+ segue bloqueado neste aparelho.
- **Pendentes** estão a entrega real das 9h nas quatro datas, a tela efetivamente bloqueada, biometria e a matriz completa por tipo e estado de execução. A agenda foi cancelada ao final. Recriar os dados e programar de novo em aparelho compatível. O emulador informou secure=false. O teste remoto N06 exige infraestrutura de homologação e autorização de envio.

## Regressões, melhorias e limites

- **QA02-01 e MEL-06.** Bases novas de 1.000 por tentativa. ADB localizou Confirmar importação a cada prévia e tocou duas vezes sem pausa, centro (471,1007) no curto e (471,838) com rolagem no longo. Em Q, D e G, temas claro e escuro, CSV curto de duas linhas fechou em 1.011,11. O de 14 despesas distintas fechou em 986. Ver pares antes/depois, foco em native.txt e totais na trilha. Em D e G, o cache foi conferido antes do pedido explícito. Em Q, a verificação foi visual e por foco, sem acesso ao cache privado. Os três abriram o seletor por comando explícito. O seletor de importação abriu uma vez ao toque duplo e voltou sem gravar. O PDF explícito gerou uma cópia e manteve o seletor, inclusive por toque duplo em D. A ressalva da exportação CSV está em QA03-03.
- **R01 e MEL-01.** Prévia e cancelamento de CSV e OFX. Confirmar Café −12,34 e Bônus +23,45, depois Pão −4,56 e Crédito +7,89. Reimportações com 2 repetidas cada. Misto com 2 repetidas e 1 nova foi cancelado. O CSV de quatro linhas aberto com Import-Csv no PC, extraído do cache nativo, teve hash idêntico ao da Web e reimportação com quatro duplicatas. Não houve envio a terceiros. Arquivo vazio, só cabeçalho, data impossível, valor inválido, OFX incompleto, 501 linhas, acima de 2 MB e lançamento anterior à referência de 01/01/2025 deram mensagens em português sem gravação. Não forcei falhas internas do provedor, geração ou ausência de aplicativos para compartilhar.
- **PDFs.** Salvar no gerenciador, voltar ao app e abrir a cópia recebida no MJ PDF 3.2.3. As telas e o conteúdo dos cinco arquivos estão no pacote. O relatório longo tem 52 datas semanais distintas de 01/01 a 24/12 e três registros adicionais. Conferência visual de quebras e verificação complementar de caixas de texto em verif-pdf.txt.
- **QA02-03 e MEL-02.** Em demonstração Android, Web e C, 201 foi recusado com travessão e sem débito sobre 200 selecionados. Corrigir para 10 retirou o erro no mesmo formulário. Com uma parcela, prévia 90. Com duas, desconto zero, integral, vazio e inválido resultaram em 200, 0, 200 e travessão. Sem seleção houve recusa. Em C, os pagamentos foram 40 + 20 + 30 + 90 + 100, com estorno 10 e desconto 10. A Web confirmou caixa, limite e histórico.
- **MEL-03 a MEL-05.** Compras de 23 e 25/12 recusadas com vencimento de 05/01 e próxima data 26/12. Série cruzando ciclo fechado recusada inteira. Dia 26 entrou em 05/02. Com 24 de 31 dias, 87% e margem 5 previram atingir o limite no dia 28. Consumo em 80, 90 e 100%, excesso de 5 em 105, sem ritmo redundante em 100 ou 105. Na disponibilidade, pendência adicional de 600 comprometeu tudo e 700 mostrou déficit de 100, com piso diário zero nos dois.
- **O01, O03 e O05.** Modo avião do BlueStacks com Wi-Fi desligado, sem mudar a rede do PC. Na primeira tentativa só 45 sincronizou após reconexão. Removido o lançamento, repetido do zero com quatro operações ainda desconectado. Reconexão 00h12min41s, Web atualizada e fila vazia até 00h13min02s. Em O05, só foi considerado o ensaio com modo avião confirmado e lote local. Edições preparatórias online não contam como conflito. Após registrar as duas versões, a confirmação descartou exclusivamente esse lote.
- **O04.** S = 1.000, base sem lançamentos. Simulação temporária na camada de transporte do cliente D. Somente a primeira resposta bem-sucedida de financas_sync foi descartada após chegar do servidor. Antes da restauração, a Web C atualizada já mostrava QA08 e saldo 992, o Android 992 com um lote. Contadores HTTP 200 e 0 novas tentativas no intervalo. Restaurar transporte, Sincronizar agora e atualizar Web. Uma saída por cliente e fila vazia. Nenhum corpo, cabeçalho ou token coletado. Não se tratou de corte físico.
- **Registro E.** Espaço QA03 criado por C. FairEmail ActivityCompose exigiu identidade. Nenhuma conta de e-mail configurada ou mensagem enviada. B aceitou pelo app, sem funções administrativas. Os três resumos compartilhados foram visíveis, a conta PrivadaQA permaneceu privada. Só inspecionei o que a interface apresenta. Remoção de B e revogação de um segundo convite confirmadas após atualização, espaço excluído.

## Matriz de execução

Q = APK qa. D = APK development. G = Expo Go. W = Web. O resultado da linha vale para as plataformas listadas no escopo indicado. W em testes pessoais representa a segunda sessão de conferência. Plataformas omitidas não foram usadas para aprovar o código. A frequência é uma sequência completa por caso salvo as repetições indicadas nas seções específicas. Valores monetários em reais. As referências apontam para os arquivos do ZIP. “Trilha” corresponde aos recortes da interface em trilha-android.txt e trilha-web.txt. Campos digitados e identificadores foram omitidos.

| Código | Estado | Ambientes | Esperado | Observado | Evidência |
|---|---|---|---|---|---|
| P01 | [PASS] | Q D | Abrir demonstração | Explorar demonstração e indicador diário presentes | backD, trilha |
| P02 | [PASS] | Q | Fonte 130% e teclado | Valor digitado, botão alcançável com rolagem, fonte restaurada | P02, P02b |
| P03 | [PASS] | Q D G W | Sessões separadas e base vazia | B e C em R$ 1.000, sem exemplos, cartões ou espaços antes das escritas | weeklyB, bg |
| D01 | [PASS] | D | Cinco abas e Voltar | Sem lançamento vazio, R$ 1.000 | backD |
| D02 | [PASS] | D | Tema persistente e legível | Reinício manteve escuro, gráficos e formulários legíveis nos dois temas | darkChart, lightChart, R01 |
| D03 | [FAIL] | D G passam · Q falha às 23h | Gastar 45 e editar para 50 | 955 nas contas, despesa única e Dashboard 45, depois 950. Variante noturna no qa lançou 10 como pendente para amanhã | Date, DateResult, trilha |
| D04 | [PASS] | D · W parcial | Transferir 100 e desfazer | 850 + 100, despesa 50, exclusões restauraram 1.000 | trilha |
| D05 | [PASS] | D | Recusar zero, 31/02 e mesma conta, toque duplo | Validações e destino distinto obrigatório, dois toques ADB geraram só 10, saldo 990 | trilha |
| D06 | [PASS] | D | Olho deve proteger as cinco abas | Máscaras, estatísticas indisponíveis e exportação ausente | trilha |
| C01 | [PASS] | D W | Compra 300 em três | 3 × 100, limite 700, caixa 1.000 | trilha |
| C02 | [PASS] | D W | Fechar, reabrir, pagar 40 | Sem alteração no fechamento, dívida 60, limite 740, caixa 960 | trilha |
| C03 | [PASS] | D W | Fechar e pagar mais 20 | Dívida 40, limite 760, caixa 940, sem reabertura | trilha |
| C04 | [PASS] | D W | Bloquear 41 e estornar 10 | Ambos os excessos recusados, dívida 30, limite 770, caixa 940, gasto 90 e receita zero | trilha |
| C05 | [PASS] | D W | Quitar 30 | Quitada, caixa 910, limite 800 | trilha |
| C06 | [PASS] | D W | Recusar 201, corrigir 10 e antecipar uma vez | Prévia — → 190, caixa 720, limite 1.000, gasto 280, três quitadas | A04, trilha |
| C07 | [PASS] | D | Parcelar 100 e recusar 901 | 33,34 + 33,33 + 33,33, limite 900 antes e depois da recusa, ciclo fechado protegido | trilha |
| T01 | [PASS] | D W | Duas tags e orçamento 100 | Viagem e Casa, duplicata recusada com exigência de nome único | trilha |
| T02 | [PASS] | D W | Despesa 60 em cada filtro sem somar duas vezes | 60 por tag, 60 de 100 consumidos | trilha |
| T03 | [PASS] | D W | Receita 20 e renomeação | Gasto 60, Passeio manteve os dois vínculos | trilha |
| T04 | [PASS] | D W | Excluir Casa e tirar Passeio da despesa | Só receita 20 no filtro, despesa preservada fora dele | trilha |
| T05 | [PASS] | D | Regra farmacia e lote de duas despesas | Saúde sugerida, 70 transferidos para Compras em lote, saldo 950 | trilha |
| I01 | [PASS] | D | 1.000 − 100 − 200 − 100 | 600 livres ÷ 5 até 29/12, 120 por dia | trilha |
| I02 | [PASS] | D | Pagar 50 e acrescentar 700 pendentes | Caixa 950, dívida 150, manteve 120 e depois zero | trilha |
| I03 | [PASS] | D | Incluir dia 24 até a virada | 1.000 ÷ 8 = 125, também 913 ÷ 8 truncado para 114,12 | backD, trilha |
| I04 | [PASS] | D | 87% de gasto, 77% do mês | Margem 5 avisou, 15 retirou, 105 excedeu limite | trilha |
| I05 | [PASS] | D | Simular 1.500 sem converter | Seis meses negativos, Extrato vazio, caixa e limite 1.000 | negative, trilha |
| I06 | [PASS] | D | Converter 300 em três | Jan a mar projetados 900, 800, 700, três parcelas, limite 700 e caixa 1.000 | trilha |
| I07 | [PASS] | D | Internet QA sobre média 100 | 110 exibiu 10%, 105 retirou o alerta | trilha |
| R01 | [PASS] | Q D G W | Importar, cancelar, deduplicar e abrir CSV | 12 duplos sem PDF involuntário. CSV+OFX 4 registros, 31,34 − 16,90, saldo 1.014,44. Exportações idênticas | native, android03.csv, web.csv |
| R02 | [PASS] | D | PDF filtrado no leitor Android | MJ PDF abriu só Café e Bônus, Alimentação e Outros, resultado 11,11 | R02 e R02b |
| R03 | [PASS] | D | Dezembro, vazio e 55 linhas | 6,11, novembro zero sem lançamentos, 4 páginas com 23,45 − 69,34 = −45,89 | R03, R03v, R03m |
| R04 | [PASS] | D | Ano encerrado em 31/12/25 | Itaú 900, jan–nov 1.000, dez 900, despesa 100, sem os 50 de janeiro | R04, R04b, R04c |
| R05 | [PASS] | D | Ano em curso consolidado | Parcial até 24/12/26, selecionada Conta pessoal, Itaú 850 + Nubank 200 = 1.050 | trilha |
| A01 | [PASS] | D W | Persistência e isolamento | QA08 persistiu ao reentrar com C e ficou ausente em B | trilha |
| A02 | [BLOCKED] | Q D | Biometria, cancelar e desbloquear | Sem sensor e cadastro compatíveis | ambiente |
| A03 | [PASS] | Q D | Autenticar após minimizar e sair | 2 ciclos por APK e 5 minutos protegeram a sessão, reabertura manual exigiu login | bg |
| A04 | [PASS] | D W | Reconciliar tags e fatura em C | Tags testadas antes das baixas, valores e histórico coincidem após atualizar a Web | A04, trilha |
| O01 | [PASS] | D W | Criar 45, editar 50, criar e excluir 20 offline | 4 lotes, R$ 950 locais, Web 1.000 | off1–5 |
| O02 | [BLOCKED] | Q | Reabrir offline com biometria | Bundle presente, sem biometria para desbloquear | ambiente |
| O03 | [PASS] | D W | Envio automático em até 60 s | Até 21 s, fila vazia, uma saída 50, nenhuma 20 | sync, sync2 |
| O04 | [PASS] | D W | Perder primeira resposta e reenviar | HTTP 200 descartado, uma saída 8 antes e após reenvio, saldo 992, fila zerada | etapas, trilha |
| O05 | [PASS] | D W | Preservar versões em conflito | Android 60 com lote, Web 65 intactos, saldo 935 após descartar o lote de teste | conflict, restored |
| E01 | [BLOCKED] | D W | Convite e destinatário no compositor | B viu convite sem recursos, FairEmail exigiu identidade antes de mostrar destinatário | registro E |
| E02 | [PASS] | D W | Papéis de C e B | Administrador e membro, B sem convite, remoção ou exclusão | registro E |
| E03 | [PASS] | D W | Somente resumos vinculados | B viu 720, 1.000 e 100, sem PrivadaQA de 17, edição ou extrato de C | registro E |
| E04 | [PASS] | D W | B vincula e retira | Saldo 1.000 apareceu e sumiu para C, continuou em B | registro E |
| E05 | [PASS] | D W | Remover membro, revogar convite e excluir espaço | Acesso e convite desapareceram após atualizar, patrimônios preservados | registro E |
| N01 | [BLOCKED] | D parcial · G concedida | Negar e reabilitar permissão | Negação via configurações testada em D, sem diálogo do Android 13+ | nMessage, schedule |
| N02 | [FAIL] | D pendente · G falha | Conta, toque e autenticação | D abriu AvisoQA, G caiu, entrega regular 25/12 às 9h não observada | billResult, crash |
| N03 | [FAIL] | D pendente · G falha | Dois avisos no ciclo e destino Contas | Um por evento, D abriu Contas nos dois, G caiu ao tocar fechamento | cardResult, dueResult, crash |
| N04 | [FAIL] | Q agenda · D pendente · G falha | Resumo semanal e sete dias | D abriu Dashboard 0 e 90, G caiu, segunda 28/12 às 9h não observada | weekly1, weekly90, crash |
| N05 | [FAIL] | Q parcial · D parcial · G falha | Privacidade, retorno e cancelamento | D recebeu cópias em primeiro plano, segundo plano e fechado, G caiu, bloqueio seguro indisponível, agendas zeradas | bg, schedule, crash |
| N06 | [BLOCKED] | Q D | Entrega remota única e cancelamento | Sem FCM e worker de homologação autorizados para envio | ambiente |

## Retenção, encerramento e próximos passos

**Limpeza aprovada em development.** O PDF de controle extrato-1798080723900.pdf nasceu às 23h52min03s. A exportação das 00h51min13s o preservou. Às 00h52min07s ele ainda estava no cache. O novo CSV das 00h52min09s removeu exclusivamente o PDF vencido. O conjunto mudou de 12 para 12 arquivos, com uma remoção e uma inclusão. Ver retencao.txt. A varredura ocorreu na nova exportação. Não se apagou cache para obter esse resultado.

**Estado final às 00h56 de 24/12.** QA instalado e reaberto sem Metro na tela de acesso. B com 1.000 e sem lançamentos. C com 720, três faturas quitadas e QA Visa com 1.000 disponíveis. Mantidos o cartão e o histórico liquidado de C, sem tentativa de desfazer baixas. A não foi utilizada. Removidos os registros descartáveis, tags, limite do orçamento, espaço, convites e conta privada de teste. A demonstração é volátil. Nenhum lote pendente visível. Configuração global de notificações e canal habilitados como no início, preferências de alertas desativadas, zero alarmes próprios e agenda do MeuBolso zerada no Expo Go. Fonte 1,0, teclado restaurado, tema claro, modo avião desligado, sessões pessoais encerradas e servidores temporários fechados. Entradas e PDFs salvos pela rodada foram removidos da área compartilhada do emulador após coleta. Cópias recentes em cache privado ficam sob a política do app.

**Prioridades**

1. Corrigir a data civil usada na inclusão e validar entre 22h e 00h, nas viradas de mês e ano, no Android 9 e em Android recente. Confirmar que o dia escolhido, o estado e o caixa permanecem coerentes.
2. Repetir toques e entregas reais em aparelho seguro com Android 13+, APK próprio e biometria. Investigar o encerramento no Expo Go separadamente. Usar uma identidade de e-mail de homologação para concluir E01 e infraestrutura autorizada para N06.
3. Revisar a saída para a tela de acesso após Voltar no lançamento aberto pelo aviso e a expressão condicional da Web. Decidir se o compartilhamento deve permanecer aberto após o segundo toque. Manter testes automatizados de desconto inválido seguido de correção e de resposta perdida após gravação.

**Dúvidas de produto.** Após autenticar por um aviso de conta, Voltar deveria levar ao Início ou exigir novo acesso? O campo de desconto vazio equivale a zero na prévia. Convém tornar isso explícito na interface?
