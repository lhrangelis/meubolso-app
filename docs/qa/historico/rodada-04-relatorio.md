# MeuBolso · QA 04 · Android

**Não liberar.** Na build development, uma sessão continuou exibindo o saldo após cinco minutos sem toque em uma de duas execuções. O APK qa bloqueou a sessão no ensaio correspondente. Não houve divergência financeira ou duplicação confirmada. Permanecem sem validação a entrega regular dos avisos e os controles de aparelho seguro.

| Rodada | PASS | FAIL | BLOCKED | PENDING | Total |
|---|---:|---:|---:|---:|---:|
| QA 03 | 43 | 5 | 5 | 0 | 53 |
| QA 04 | 43 | 1 | 5 | 4 | 53 |

D03 passou no escopo diurno e simulado. N02–N05 passaram de falha no host para pendência de entrega real. A03 passou de aprovado a falha pelo controle obrigatório de inatividade. Os cinco bloqueios permanecem. Os controles adicionais não entram na soma. Evidências sanitizadas em arquivo local fora do Git (`docs/qa/evidencias/MeuBolso-QA-04.zip`).

## Achado prioritário e reteste

**QA04-01 · A03 / QA03-BG · Alta · development, Android 9.** Após Home e nova autenticação, deixar D em primeiro plano, sem tocar na tela, por cinco minutos. Esperado acesso protegido, sem saldo, com nova autenticação obrigatória e 12 alarmes mantidos. Na primeira espera, a última leitura autenticada foi às 07h59, a contagem às 08h04min06s continuou em 12 e a tela ainda mostrava 992 às 08h04min35s. Home forçou o bloqueio. A despesa de 8 do ensaio O04 estava presente no login e foi excluída na Web durante a espera. Houve consulta de diagnóstico à agenda pelo DevTools, sem gesto de usuário. Evidências em devbg.log, bg.txt e dev8082.txt. Na segunda execução, das 08h30min38s às 08h35min48s, sem consultas do DevTools durante o intervalo e com a base estável, o app exibiu a tela de acesso sem saldo e manteve os 12. Frequência observada de falha em V de 1/2, em Q de 0/1. Ver repeticao.log. Não foi demonstrado acesso entre titulares.

A causa não foi isolada. Para reproduzir, registrar o instante do último toque efetivo e observar a tela após 300 e 330 segundos, repetindo com e sem depurador conectado e com os mesmos dados estáveis. Usar build final em aparelho recente. Um teste unitário aprovou o temporizador isolado. O comportamento observado no processo em execução prevalece para o veredito. Em Q a sessão já estava protegida após a espera de 305 segundos.

### Agenda e autenticação

- **QA03-BG**. Q e V com apenas semanal, 12 antes de Home, 12 após quatro segundos e 12 após login em cada um dos dois ciclos. Com B, zero. Com D de volta, 12. Desativar, reativar e sair manualmente produziu 0 → 12 → 0 nos dois APKs. Reinício após saída manteve zero. Ver bg.txt, off.log, devbg.log e cycle2.log. O saldo inicial de cada titular era 1.000. A troca de titular não compartilhou alertas.
- **QA03-02**. D com AvisoQA04 de 11 em 26/12 e duas compras de 12 e 13 em 26 e 27/12. As duas pertencem ao ciclo com fechamento em 25/01 e vencimento em 05/02. Em Q e V, habilitar conta, vencimento, fechamento e semanal isoladamente produziu 1, 1, 1 e 12. Juntos deram 15 em finance, mantidos após reabertura. As linhas de nseq.log mostram os horários locais, todos às 9h. A confirmação de 15 após autenticar exclui a cópia já entregue.
- **Permissões**. No Android 9, começar sem alertas ativos. Em Configurações, bloquear todas as notificações do app e tentar salvar o semanal. Depois liberar o app e bloquear apenas Finanças e repetir. Q e V explicaram separadamente a permissão global e o problema no canal. Zero nas duas negativas. Restaurar o canal trouxe a importância de volta a 2 e permitiu 12. Ver permissoes.txt, globaloff, canaloff e canalon.
- **Cópias antecipadas em V**. Preservei título, corpo, dados e canal do aviso original em memória, com novo identificador e horário poucos segundos à frente. Os textos observados no painel eram genéricos, sem valor. A abertura do painel pode causar bloqueio mesmo em primeiro plano. Em todas as células abaixo, após login com D, o destino foi o esperado. O botão do Android foi acionado por KEYCODE_BACK. Não houve menu de desenvolvimento aberto durante o retorno. Em teste separado, toque de conta de D seguido de login de B resultou em Início de B, sem lançamento e com zero alarmes.

| Aviso | Primeiro plano | Após Home | Remoção dos recentes |
|---|---|---|---|
| Conta | 3/3 edição certa, duas voltas pela tela e uma pelo Android | 1/1 edição | 1/1 edição |
| Fechamento | 1/1 Contas | 1/1 Contas | 1/1 Contas |
| Vencimento | 1/1 Contas | 1/1 Contas | 1/1 Contas |
| Semanal | 1/1 Dashboard | 1/1 Dashboard | 1/1 Dashboard |

No Expo Go 58.0.7, o app indicou a limitação do host e orientou usar o APK próprio. A seleção semanal exibiu “Prévia · 12 avisos · sem agendamento”. O módulo nativo retornou zero. Não forcei disparos em G. O crash da rodada 03 segue sem reteste nesse host. Ver go-previa e dev8083.txt.

O semanal exibiu zero nos sete dias até 24/12. As duas compras de 25 no total, visíveis no resumo mensal, têm data posterior. Para remoção, usei Descartar MeuBolso nos recentes, com processo ausente antes do toque. Não houve parada forçada nesses disparos. O retorno da edição levou ao Início sem segunda abertura observada. As leituras da interface não excluem transições muito breves entre telas. Arquivos aviso*, destino*, touches, tap2, tap3, tap5, recent e seriado. O buffer de crash foi consultado por recorte e não substitui o Logcat de uma entrega real.

## Separação por ambiente necessário

| Onde retestar | Códigos e passos restantes |
|---|---|
| **Telefone Android físico com biometria cadastrada** | A02 e parte biométrica de QA03-BG. Após Home e também após cinco minutos, cancelar e verificar saldo oculto. Desbloquear com a digital correta. O02 requer ainda o APK qa embarcado, fila criada offline e reabertura sem rede. Comparar categorias, saldo, lançamento de 50, ausência do de 20 e fila antes de reconectar. |
| **Telefone com bloqueio seguro para a validação final** | N02–N05. Recriar os avisos e verificar privacidade com tela bloqueada, autenticação, toque único, destino e execução em segundo plano nas condições reais do aparelho. Neste BlueStacks, secure=false. |
| **Android mais recente, inclusive emulador compatível** | N01 exige Android 13+ para o diálogo inicial. Repetir também D03 e toques em Android recente. Só havia Pie64 instalado. A versão do sistema, por si só, não exige hardware físico. |
| **Horário real** | D03 no qa perto das 23h e após meia-noite, também possível no BlueStacks. Para N02–N05, as datas na matriz são previsões da agenda criada. Todos os avisos foram cancelados ao encerrar. Reprogramar antes das 9h, registrar fuso, hora recebida, estado, versão e Logcat sanitizado. |
| **Dependências de homologação** | E01 requer identidade de e-mail e rascunhos. N06 requer FCM, worker e autorização explícita de envio. Um telefone sozinho não resolve esses bloqueios. |


## Escopo e rastreabilidade

Rodada independente em 24/12/2026 desde 07h44, São Paulo (UTC−3). Branch features, HEAD 4cb2c5e0a69fb975ab66047d59e8e46feaffcb3d, árvore limpa no início. BlueStacks SM-G998B simulado, Android 9, emulator-5554, 1600 × 900 em paisagem e 900 × 1600 em retrato. Nenhum telefone físico conectado. Pacote com.luisangelis.meubolso 1.0.0, versionCode 3. Trocas por instalação sobre o pacote, sem apagar dados.

| Ambiente | Identificação |
|---|---|
| Q | [qa bc436a99](https://expo.dev/accounts/lhrangelis/projects/financas/builds/bc436a99-b195-4285-9360-2bff06fc63ec), embarcado, SHA-256 C97C461F568285AD9A59BCF2726E6594068B53BD2272835F89273F7835FDA29B |
| V | [development ec789565](https://expo.dev/accounts/lhrangelis/projects/financas/builds/ec789565-3d7d-4c9b-b612-83efedcd8389), DEBUGGABLE, Metro 8082, SHA-256 B7C594DE8E16F1F2C99145F2F756945C809C3AAFDA2846D81F4E607340D21675 |
| G | Expo Go 58.0.7, Metro 8083 |
| W | Chrome 136.0.7103.49, 390 × 844, preview em 3001 porque a 3000 estava ocupada. Perfis isolados, X é a segunda sessão de D |
| U | Testes locais. Lint e TypeScript com saída 0, 56 testes passaram, Expo Doctor 20/20 |

Os dois hashes coincidiram com SHA256.txt do desenvolvimento. O ADB forneceu gestos, foco e contagens de RTC_WAKEUP. Nos clientes Metro também usei DevTools para acionar controles e ler o estado da interface. Os testes Web usam Chrome automatizado. Os horários ISO com Z nas trilhas estão em UTC. Os valores da matriz estão em reais. A frequência é uma sequência por cenário, salvo onde indicada. Cada linha vale somente para os ambientes e passos registrados. Ensaios Web e de domínio são complementares e não certificam o APK.

### Controles complementares fora da soma

- **QA03-01**. No Q, reiniciar com 1.000, incluir 10 sem mudar a data, abrir a linha e editar para 15. Dia 24/12, 990 → 985, uma linha em Alimentação no Extrato e 15 no Dashboard. W recusou 31/02/2026 e 29/02/2027. Uma despesa de amanhã de 8 deixou 1.000 em caixa e 992 previstos. Em U, executei também cópia temporária de qa04.test.mjs com 31/12 às 23h30 em vez de 23h59. Instantes simulados adicionais de 23/12 às 23h50, 30/11 às 22h, 01/01/2027 à meia-noite e 29/02/2028 às 23h59. O teste força divergência de Intl e verifica a data local. A véspera de 01/01 caiu em 31/12 às 9h e a agenda deu 12 segundas futuras distintas às 9h antes, no instante e depois das 9h de segunda. Relógio do Android intacto.
- **QA03-03**. Q, Extrato com uma saída → Importar ou exportar. Limites do texto [72,530]–[828,574]. Três pares em (450,551) e três com o segundo em (450,611). ChooserActivity em foco após 3,1 s em 6/6, também no toque simples e no PDF separado. Voltar para cancelar, sem escolher destinatário. O foco comprova a abertura do seletor. A contagem de arquivos no cache privado do Q ficou sem medição.
- **QA03-04**. W, Contas → Nova conta, digitar nome e 200 e cancelar. Saldo 15.231,20 preservado. Repetir e salvar → 15.431,20. Editar nome, salvar, reabrir e cancelar. Arquivar ao salvar apareceu na edição. Zero erros de console nesse fluxo. A ocorrência de rede de X foi induzida em O04.
- **O04**. Em X, interceptei somente a resposta de gravação de financas_sync após HTTP 200. Um lote pendente e 992. D atualizou antes da restauração e viu ReplayQA −8. Removi a interceptação, sincronizei e comparei os dois extratos. Uma linha em cada, sem fila visível. Excluí pelo app e confirmei 1.000. A simulação não leu o corpo da resposta.


- **O04 Android**. Em V, interceptei temporariamente o transporte no DevTools. ReplayNativo gerou HTTP 200 descartado, um lote e saldo de 992. D na Web confirmou a linha antes do reenvio. Restaurei a função original, toquei em Sincronizar agora e conferi a fila vazia e uma única saída. A exclusão pelo app trouxe 1.000. Não li a revisão diretamente no banco. A verificação de idempotência foi pelo saldo, quantidade, fila e gravação seguinte.
- **QA02-01**. Em Q e V, bases reiniciadas a cada ensaio. Toques imediatos no centro de Confirmar importação, em (450,1007) e (450,838) após rolagem. Nos dois temas, CSV curto em 1.011,11 e 14 saídas em 986, 8/8 ao todo. Nenhum PDF involuntário observado. Em V também houve cancelamento, confirmação e detecção de duplicatas para CSV e OFX. No acesso posterior ao cache preservado via V, havia sete CSVs e um PDF do ensaio de Q, coerentes com as oito ações explícitas. A coleta foi cumulativa. Os arquivos quinze.csv e quinze.pdf têm a saída de 15 em 24/12 efetivada. O arquivo mix.csv contém os quatro registros do seletor Android.
- **R02–R05 e retenção**. Cancelei o seletor, extraí as cópias do cache e abri os PDFs no MJ PDF. A conferência das caixas de texto encontrou zero sobreposições relevantes e zero caixas fora da página. No relatório longo, 65 linhas distintas adicionais e três registros de controle. Às 12h41, a pasta preservada ainda tinha 14 exportações das 07h48 às 08h13, todas com mais de uma hora. Uma nova exportação em V removeu as 14 e deixou só o CSV novo. Ver retencao.txt. O teste cobre limpeza tardia e não determina o segundo exato do vencimento.
- **C06 e A04**. V e W em demonstração, depois D em V com conferência W. Com duas parcelas de 100, a interface explicou o desconto vazio e mostrou 200. Informar 201 gerou recusa e travessão. A correção para 10 removeu o erro e mostrou 190. Descontos zero e integral mostraram 200 e zero. Uma parcela com desconto 10 mostrou 90. Depois da confirmação única, pagamentos de 40 + 20 + 30 + 90 + 100, crédito de estorno de 10 e desconto de 10. As duas sessões concordaram. A comparação pessoal das tags foi feita em dois perfis Web. A demonstração repetiu os fluxos no Android.
- **Ambiente**. Consulta de metadados do Supabase em leitura confirmou as sete versões do guia de QA. Sem escrita administrativa. A e C não foram usadas. O modo avião do BlueStacks interrompeu também o ADB. Os gestos offline foram feitos pela janela do emulador e o ADB foi reconectado. O relógio não foi alterado. AGENTS.md apareceu modificado externamente no decorrer da execução e foi preservado.

## Matriz dos 53 cenários

As referências abreviadas correspondem a nomes de arquivos ou prefixos no ZIP. PASS indica aprovação das verificações descritas, FAIL indica divergência, BLOCKED indica dependência ausente e PENDING indica observação ainda necessária.

|Código|Resultado|Ambiente|Procedimento e expectativa|Observado|Evidência|
|---|---|---|---|---|---|
|P01|PASS|Q|Abrir sem Metro e explorar|Acesso e indicador diário visíveis|acesso, mil|
|P02|PASS|Q|Aumentar fonte e digitar valor|Fonte 1,3, teclado numérico e Salvar acessível após rolagem|ampliada, fonte|
|P03|PASS|V W|Sete migrações e duas contas limpas|Versões coincidentes, D e B com 1.000, sem cartões, lançamentos ou espaços na inspeção inicial|webtrace, bg|
|D01|PASS|Q|Percorrer cinco abas e voltar do formulário|Retorno sem registro vazio, saldo de exemplo 15.231,20|voltar, grafico, planejar, contas|
|D02|PASS|Q V|Alternar tema, reabrir e conferir legibilidade|Escuro persistiu após reinício em Q. Gráficos, campos e prévias legíveis nos dois temas|escuro, grafico, dashboard, short-*|
|D03|PASS|Q V W U|Incluir 45 e corrigir para 50|V e W com 955, depois 950. Q com 10 → 15, dia e exportações corretos. Falta janela real noturna|duplo45, dev8082, quinze, civil|
|D04|PASS|V W|Transferir 100 entre duas contas e excluir operações|850 + 100 = 950, despesa 50, retorno a 1.000|demoD4, webtrace|
|D05|PASS|V W|Zero, data impossível, mesma origem e duplo toque|Recusas sem débito e destino igual indisponível. Dois toques em V geraram só QA45|dev8082, duplo45, webtrace|
|D06|PASS|V|Ocultar saldo e percorrer abas|Máscaras no Extrato e Contas, sem exportação, gráficos nem edição de planejamento|dev8082|
|C01|PASS|V W|Comprar 300 em três parcelas|100 em 05/01, 05/02 e 05/03 de 2027, caixa 1.000 e limite 700|demoC|
|C02|PASS|V W|Fechar, reabrir, pagar 40|Sem mudança até pagar. Dívida 60, limite 740, caixa 960|demoC|
|C03|PASS|V W|Fechar e pagar mais 20|Dívida 40, limite 760, caixa 940 e sem reabertura|demoC|
|C04|PASS|V W|Tentar pagar e estornar 41, estornar 10|Ambos recusados, depois dívida 30, disponível 770, caixa 940, despesa 90 sem receita|demoC|
|C05|PASS|V W|Quitar 30|Primeira quitada, 910 em caixa, 800 disponíveis|demoC|
|C06|PASS|V W|Antecipar duas de 100 com desconto 10|Débito 190, saldo 720, limite 1.000, três quitadas, líquido 280|demoC|
|C07|PASS|V W|Parcelar 100 e exceder 900 disponíveis|33,34 + 33,33 + 33,33. Compra de 901 recusada por limite. Limite seguiu 900|demo7, webtrace|
|T01|PASS|V W|Orçar 100 e usar duas tags em despesa de 60|Viagem e Casa únicas. Nome repetido recusado|demoT, webtrace|
|T02|PASS|V W|Filtrar cada tag e conferir orçamento|Uma despesa em cada filtro, 60 por tag e 60 de 100 no orçamento|demoT, webtrace|
|T03|PASS|V W|Receber 20 e renomear Viagem|Passeio manteve as duas linhas, gasto 60|demoT, webtrace|
|T04|PASS|V W|Excluir Casa e desvincular Passeio da despesa|Filtro final com apenas EntradaQA de 20, inclusive em X|demoT, webtrace|
|T05|PASS|V W|Criar Saúde com regra farmacia e reclassificar duas despesas|Sugestão em 3, lote de 7 e 60, três despesas de Saúde somando 70 e caixa 950|dev8082, webtrace|
|I01|PASS|V W|Reservar 100, comprometer 100 + 200 e programar receita em cinco dias|600 livres até 29/12, 120 por dia|demoI|
|I02|PASS|V W|Pagar 50 e acrescentar 700 pendentes|Caixa 950 e dívida 150 preservaram 120 por dia, depois piso zero|demoI|
|I03|PASS|Q V W|Dividir caixa pelos oito dias restantes|1.000 ÷ 8 = 125 e 985 ÷ 8 truncados em 123,12|mil, quinze|
|I04|PASS|V W|Consumir 87 em 100 no dia 24 e alternar 5 e 15|Previsão para dia 28 só com 5. Aos 101, excesso de 1|ritmo|
|I05|PASS|V W|Simular 1.500 e voltar|Seis meses negativos em 500. Extrato vazio e caixa 1.000|demoI|
|I06|PASS|V W|Converter 300 em três vezes|Impactos mensais, três parcelas de 100, disponível 700, caixa 1.000|demoI|
|I07|PASS|V W|Internet QA em setembro, outubro e novembro por 100, dezembro 110 e 105|Alerta de 10% só em 110. Referência em 01/01/2025|ritmo, dev8082|
|R01|PASS|V Q|Importar, cancelar, confirmar e repetir CSV e OFX|V rejeitou duas duplicatas de cada e exportou quatro linhas corretas. Q com importação CSV e exportação|imp, dark, mix, csv, cache|
|R02|PASS|V W|Filtrar Ação e abrir PDF|Café −12,34 e Bônus +23,45, resultado 11,11 sem Controle|tag.pdf, leitor-tag|
|R03|PASS|V W|Comparar conta e períodos no Dashboard|Dezembro 6,11, janeiro vazio, ano com 68 linhas e −58,89. Três páginas sem sobreposição detectada|dez, vazio, extenso, pdf|
|R04|PASS|V W|Comparar 31/12/2025 e 01/01/2026|Itaú em 900 em dezembro e despesa anual 100. PDF com 12 meses|ano, more|
|R05|PASS|W|Selecionar Conta pessoal e consultar ano corrente|Parcial até 24/12, Itaú 850 e outra conta 200 apesar do filtro|webtrace|
|A01|PASS|V W|Salvar, sair, testar B e voltar a D|PersistQA de 9 só em D. B sem exemplos e com 1.000|a01, dev8082|
|A02|BLOCKED|Q V|Cancelar e liberar com biometria|Sem sensor cadastrado e sem bloqueio seguro. Fluxo de senha testado à parte|bg|
|A03|FAIL|Q V|Sem biometria, exigir login após Home, inatividade e saída|Home e saída funcionaram. Saldo permaneceu visível em V após cinco minutos em uma execução|bg, devbg|
|A04|PASS|V W|Conferir C01–C06 e T01–T04 em duas sessões|Histórico e 720 em D, limite 1.000. Tags e orçamento iguais nos dois perfis Web|pessoal, webtrace|
|O01|PASS|V|Em modo avião 45 → 50, criar e excluir 20|Saldo 950 e quatro lotes. Só Offline A de 50 permaneceu|fila.jpg|
|O02|BLOCKED|Q|Reabrir offline e desbloquear por biometria|Sem biometria. Não arrisquei a fila em uma reabertura sem desbloqueio compatível|bg|
|O03|PASS|V W|Reconectar por até 60 s sem sincronizar manualmente|08h17min40 → 08h18min01, fila vazia e somente 50 nos dois clientes|online.jpg, webtrace|
|O04|PASS|V W|Descartar resposta bem-sucedida e reenviar|Dois ensaios, V→W e W→W, 992 e uma saída de 8 por cliente. Limpeza para 1.000|loss, webtrace|
|O05|PASS|V W|Editar o mesmo item offline e online|55 local, 60 no PC. Um lote em conflito mantido até confirmação, recarga em 940|local55, conflito, servidor|
|E01|BLOCKED|V W|Conferir destinatário no compositor|Convite interno disponível. FairEmail exigiu identidade e pasta de rascunhos|email, webtrace|
|E02|PASS|W|Aceitar como B e conferir privilégios|D administrador, B membro sem convite, remoção de terceiros ou exclusão|webtrace|
|E03|PASS|W|Vincular saldo, cartão e orçamento|B viu 1.000, 1.000 e 100. PrivadaQA de 30 e extrato de D ausentes, sem edição dos vínculos de D|webtrace|
|E04|PASS|W|B vincula e desvincula sua conta|D viu o resumo aparecer e desaparecer. Patrimônio de B preservado|webtrace|
|E05|PASS|W|Remover B, revogar novo convite e excluir espaço|B perdeu acesso e depois o convite. Espaço removido, dados pessoais preservados|webtrace|
|N01|BLOCKED|Q V|Negar e restaurar acesso global, canal e diálogo inicial|Diálogo de Android 13+ indisponível no Android 9|permissoes|
|N02|PENDING|V Q|Conta, véspera às 9h, login e edição|1 aviso em 25/12/2026. Cópias abriram AvisoQA04. Falta horário regular|nseq, aviso1–3|
|N03|PENDING|V Q|Duas compras no mesmo ciclo, um aviso por evento|1 fechamento em 25/01 e 1 vencimento em 05/02/2027. Cópias abriram Contas|nseq, destino4, destino6|
|N04|PENDING|V Q|Segunda às 9h, sete dias contra Extrato|12 segundas desde 28/12. Cópia abriu sete dias em zero, despesas futuras fora do intervalo|nseq, destino5|
|N05|PENDING|V Q|Estados do app, tela segura e cancelamento|Agenda conjunta de 15. Faltam tela segura e entregas regulares|nseq, toques, recent|
|N06|BLOCKED|—|Entrega remota e cancelamento|Sem FCM, worker e autorização de envio confirmados. Nenhum serviço ativado|escopo|

## Encerramento

24/12/2026 às 12h42, Q reinstalado com o mesmo SHA-256 e aberto na tela de acesso. Zero alarmes próprios, sem fila pendente observada. D permaneceu com 720, cartão QA04 com limite disponível de 1.000 e três faturas quitadas. **Preservar esse histórico e usar outro titular limpo na próxima rodada.** B permaneceu com 1.000. Removidos lançamentos descartáveis, espaço e convites, conta privada, limite de orçamento, tags e arquivos desta rodada em Downloads. O CSV novo em cache ficou sujeito à política de retenção. Sessões encerradas, servidores de teste fechados, rede restaurada, modo avião desligado, tema claro, fonte 1,0, teclado e canal restaurados. Não houve envio de mensagem, criação de build ou alteração no código do app.

