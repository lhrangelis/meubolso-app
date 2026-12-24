# MeuBolso · Segunda rodada de QA

**Decisão — reprovar a versão testada no BlueStacks.** O toque duplo em Confirmar importação abre o compartilhamento de um PDF sem solicitação. O aplicativo também falha ao criar o canal de notificações locais, mesmo com permissão concedida. Não houve envio a terceiros, duplicação de lançamentos, divergência financeira ou acesso indevido observado.

A correção de leitura de CSV e OFX funcionou. Os cinco PDFs chegaram ao Gerenciador de Mídia e abriram no PC com os totais esperados. O Android não tinha leitor. A decisão é específica à versão local e ao Expo Go testados. Não se demonstrou a mesma falha em uma build de produção.

| Escopo | PASS | FAIL | BLOCKED | PENDING | Total |
|---|---:|---:|---:|---:|---:|
| Comparáveis com a primeira rodada | 29 | 1 | 3 | 0 | 33 |
| Adicionais de acesso, fila, espaços e alertas | 10 | 4 | 5 | 1 | 20 |
| **Total** | **39** | **5** | **8** | **1** | **53** |

A rodada anterior registrou 28 PASS, 4 FAIL e 1 BLOCKED nos 33 comparáveis. P03 passou. O defeito original de R01 deixou de ocorrer, mas o novo caso de toque duplo falhou. R02–R04 avançaram até a leitura no PC e continuam sem a abertura no próprio Android. Cada código conta uma vez. Falha obrigatória tem precedência sobre cobertura parcial. MEL, plataformas e testes técnicos não entram na soma.

## Ambiente e método

- 23/12/2026, das 15h34 às 16h04 aproximadamente, America/Sao_Paulo, UTC−3. Registros do depurador no ZIP em UTC. Relógio preservado.
- `git status -sb` mostrou `## features...origin/features` e `git rev-parse --short HEAD` retornou `20202d7`. Árvore local com mudanças anteriores em app.json, pacotes, telas, domínio, estado, testes, migrações e arquivos novos, inclusive transfers.ts, reports.tsx e alerts.native.tsx. O hash sozinho não reproduz a árvore. Nenhuma mudança de código, checkout, commit ou implantação nesta rodada.
- MeuBolso 1.0.0, Expo 58.1.5, SDK 58, Expo Go 58.0.7, BlueStacks Pie64, SM-G998B emulado, Android 9, 1600 × 900 físico emulado, 900 × 1600 em retrato. HD-Adb em emulator-5554 e reconexão TCP local na porta 5555, mesma instância. Metro 8081 pela LAN. Prévia 3000 sem resposta no início, usada instância temporária em localhost:3001. Chrome 136.0.7103.49, Playwright, 390 × 844, contextos separados.
- Roteiro [PROMPT_QA.md](PROMPT_QA.md), checklist (local, `docs/checklist-android.md`), [respostas do desenvolvimento](DEV_FIX_REPORT.md), [QA anterior](QA_REPORT.md), regras de domínio e configuração de QA. As aprovações foram obtidas nesta execução.
- ADB para seletor, compartilhamento, toques consecutivos, Voltar, rolagem, teclado e capturas. Controle da janela do BlueStacks para o modo avião, que também interrompeu ADB e Metro. Sequências de toques previamente enviadas pelo ADB continuaram no Android. React Native DevTools para ler a árvore, acionar controles de formulário, navegar, inspecionar exceções e consultar arquivos e agenda. Sem injetar lançamentos ou alterar estado de negócio pelo depurador. Não se mediu a área de toque de cada botão.
- Modo avião e Wi-Fi desligado no Android não bastaram devido à Ethernet virtual. Uma tentativa com proxy local também não isolou a sessão. Configurações revertidas. Só contam como offline as tentativas com fila observada e conferência da Web. Nenhuma escrita por SQL ou API fora do aplicativo. Somente A e B de desenvolvimento.
- Não havia aparelho físico, iPhone, build própria com bundle embarcado, leitor PDF Android, aplicativo de e-mail ou provedor remoto de documentos disponível. Push remoto sem infraestrutura confirmada. Não foram concedidas permissões gerais de armazenamento.

## Defeitos e prioridades

### QA02-01 · Alto · R01 e MEL-06 · Compartilhamento involuntário

**Frequência 2/2**, uma vez no tema claro e outra no escuro. Base fictícia com 1.000, extrato vazio, duas linhas de CSV. Abrir Extrato → Importar ou exportar, escolher o CSV de Café e Bônus e tocar duas vezes seguidas no centro de Confirmar importação. Os dois comandos ADB foram executados consecutivamente em (430, 937), sem pausa programada.

**Esperado** — uma importação, retorno ao extrato e nenhuma outra operação. **Observado** — apenas duas linhas foram criadas, mas a interface exibiu “Gerando PDF…” e abriu o seletor de compartilhamento. Voltar cancelou a operação. Nenhum documento foi enviado. A seleção do destinatário era necessária. Houve preparação de dados financeiros sem solicitação e risco de compartilhamento acidental.

A prévia desaparece e Compartilhar PDF passa à região tocada. Esta é uma hipótese para o segundo acionamento. Investigar o intervalo entre o término da importação e a liberação dos controles que mudam de lugar. Retestar dois toques rápidos, nos dois temas, com lista curta e longa. Evidências em R01/R01prev.png, R01csv.png e R01repeat.png.

### QA02-02 · Alto · N01–N04 e MEL-01 · Alertas locais não podem ser ativados

**Frequência** — falhou nas três configurações isoladas, no conjunto e após reinício. Em sessão A, Início → Configurar alertas. Marcar apenas conta, apenas fechamento e vencimento, ou apenas resumo semanal. Salvar com permissão concedida. Repetir com uma pendência em 25/12 e duas compras para a mesma fatura de fevereiro.

**Esperado** — salvar as preferências e agendar os eventos locais aplicáveis. **Observado** — a interface pede conferir permissão e conexão e menciona EAS e servidor. O módulo informou permissão concedida e zero avisos do MeuBolso. O depurador capturou a rejeição mesmo após reiniciar.

```text
Error: Call to function 'ExpoNotificationChannelManager.setNotificationChannelAsync' has been rejected.
→ Caused by: java.lang.NullPointerException: Attempt to invoke virtual method 'java.lang.Class java.lang.Object.getClass()' on a null object reference
```

A falha ocorre ao configurar o canal, antes da etapa de agendamento. O aviso genérico do Expo Go sobre push remoto não explica por si só a falha local. Investigar o canal finance e a compatibilidade com a versão nativa instalada. Repetir em build própria e aparelho físico, incluindo recusa de permissão, agenda, entrega e toque. Evidências em N/N01.png, N/N04.txt, N/N04restart.txt e tecnico/monitoramento.txt.

### QA02-03 · Médio · MEL-02 · Prévia negativa e aviso desatualizado

**Frequência 2/2**, demonstração e A. Selecionar duas parcelas de 100, digitar desconto 201 e confirmar. Corrigir para 10 sem sair do formulário.

**Esperado** — impedir o desconto excessivo, evitar indicar um débito impossível e retirar o erro quando a entrada voltar ao intervalo válido. **Observado** — a prévia mostrou débito de −1,00 na entrada inválida. Com desconto 10, a prévia mudou para 190, mas o aviso de desconto acima de 200 continuou visível. A confirmação válida debitou 190 corretamente. Não houve impacto contábil na recusa. Retestar o recálculo antes de confirmar. Evidências em C/MEL02.png e C/telas.txt.

## Parecer sobre as correções e respostas

| Item | Parecer desta rodada |
|---|---|
| QA-01 | Leitura direta pelo seletor passou com Downloads. Não se repetiu a rejeição de FileSystemFile.text. A exportação produziu CSV UTF-8 com BOM, lido no PC. O retorno ao seletor foi testado com uma cópia textual dos dados exportados. A nova falha QA02-01 mantém R01 reprovado. |
| QA-02 | A cópia compartilhável resolveu a rejeição de ExpoSharing no ambiente observado. Cinco arquivos salvos por outro aplicativo e abertos no PC após o retorno. Abertura no Android bloqueada. Expiração real das cópias pendente a partir de 16h39, uma hora após as primeiras exportações. Não houve avanço de relógio nem limpeza forçada de cache. |
| Preparação P03 | PASS. O conector confirmou as sete versões registradas em docs/supabase-qa.md, 15 tabelas com RLS e chave primária e o aviso de proteção contra senhas vazadas desativada. A e B autenticaram pelo app e começaram com 1.000 e extratos vazios. A simultaneamente no Android e na Web. Não se repetiram testes diretos de privilégios de RPC ou exposição de esquema. |
| MEL-01 | Parcial. Vazio, formato, tamanho e referência tiveram mensagens em português. Offline indicou fila. A mensagem de canal local atribui a falha a causas não confirmadas. Não foi possível forçar indisponibilidade total de compartilhamento, ausência de leitura do provedor ou falha de geração nativa. |
| MEL-02 | Parcial. Máximos e recusas específicos corretos. Corrigir QA02-03. |
| MEL-03 | PASS. Mantida a regra de rejeitar compras no ciclo fechado. O produto ainda pode decidir sobre um eventual remanejamento explícito. Não houve remanejamento ou inclusão parcial. |
| MEL-04 | PASS. Consumo e ritmo independentes. A margem altera só o ritmo. O aviso de excesso substituiu o de consumo e não se repetiu o de ritmo após 100%. |
| MEL-05 | PASS. Saldo positivo, totalmente comprometido e déficit distintos. A baixa parcial não foi descontada duas vezes. |
| MEL-06 | FAIL. Seleção, confirmação, CSV e PDF receberam toques rápidos. Houve recuperação após cancelamento e erro e uma só inclusão financeira, mas o toque duplo também iniciou outra operação em R01. |

## Registro individual

Valores em reais. A coluna de evidência remete às pastas do ZIP local `docs/qa/evidencias/MeuBolso-QA-02.zip`. Para os aprovados, “regressão” indica repetir na próxima versão. Os bloqueios e pendências indicam o pré-requisito específico.

| Código | Estado | Passos, esperado e observado | Evidência e reteste |
|---|---|---|---|
| P01 | PASS | Abrir pela LAN e explorar demonstração. Apareceram a entrada e o indicador diário esperados. | P/P01.png · regressão |
| P02 | PASS | Fonte 130%, teclado numérico, digitação de 45. A rolagem dispensou o teclado e tornou Salvar acessível. | P/P02*.png · regressão |
| P03 | PASS | Conferir migrações e sessões. Sete versões, A e B com 1.000 e sem exemplos, A em dois clientes. | tecnico e A-E · regressão |
| R01 | FAIL | Cancelar seletor e prévias preservou o extrato. CSV +11,11 e OFX +3,33 resultaram em quatro linhas, receitas 31,34, despesas 16,90 e saldo 1.014,44. Duplo toque acionou PDF indevido. | R01 · QA02-01 |
| R02 | BLOCKED | Filtro Ação. PDF recebido com Bônus 23,45 e Café 12,34, sem Controle 5, resultado 11,11. Cancelamento e retorno funcionaram. PC confirmou acentos, categorias e valores. | R02-R05/R02.pdf e R02reader.png · falta leitor Android |
| R03 | BLOCKED | Conta pessoal. Dezembro +6,11, novembro zero sem lançamentos. Ano com 52 semanais desde 01/01, 55 linhas, 23,45 − 69,34 = −45,89. Quatro páginas com descrição longa sem cortes visíveis. | R02-R05/R03*.pdf · falta leitor Android |
| R04 | BLOCKED | Itaú 1.000 em 01/01/2025. Saídas 100 em 31/12 e 50 em 01/01/2026. Tela e PDF de 2025 mostraram 1.000 de janeiro a novembro, 900 em dezembro e só 100 de despesa. | R02-R05/R04.pdf · falta leitor Android |
| R05 | PASS | Conta pessoal selecionada. Consolidado parcial até 23/12/2026 reuniu Itaú 850 e Nubank 200, total 1.050. | R02-R05/telas.txt · regressão |
| D01 | PASS | Percorrer cinco abas e voltar do formulário vazio pelo Android. Saldo 1.000, extrato vazio. | D/D01.png · regressão |
| D02 | PASS | Ativar escuro, encerrar processo e reabrir. Tema persistiu. Gráficos, campos e avisos legíveis. Volta ao claro confirmada. | D/D02.png e R01 · regressão |
| D03 | PASS | Alimentação 45 deixou 955 no Início e em Contas, uma saída no Extrato e 45 no Dashboard. Editar para 50 deixou 950. | D · regressão |
| D04 | PASS | Transferir 100 para conta zerada deixou 850 + 100 e despesas 50. Excluir transferência e despesa restaurou 1.000. | D · regressão |
| D05 | PASS | Zero e 31/02 recusados. Origem indisponível como destino. Duplo toque em Salvar gerou uma saída de 10 e saldo 990. | D/D05.png · regressão |
| D06 | PASS | Olho em todas as abas ocultou quantias e gráficos e removeu exportação. Excesso também oculto no Início. Reexibição funcionou. | D e I · regressão |
| C01 | PASS | QA Visa com corte 25 e vencimento 5. Compra 300 gerou 100 em 05/01, 05/02 e 05/03/2027, caixa 1.000 e limite 700. | C · regressão |
| C02 | PASS | Fechar e reabrir janeiro sem mudança. Pagamento 40 em aberto deixou 60 devidos, 740 livres, caixa 960. | C · regressão |
| C03 | PASS | Fechar e pagar mais 20 deixou 40 devidos, 760 disponíveis e caixa 940. Sem reabertura após baixa. | C · regressão |
| C04 | PASS | Recusou pagamento e estorno de 41 contra máximo 40, também recusou zero. Estorno 10 deixou 30, 770, 940 e despesa 90 sem receita. | C · regressão |
| C05 | PASS | Quitar 30 zerou janeiro. Caixa 910 e limite 800. | C · regressão |
| C06 | PASS | Antecipar duas de 100 com desconto 10 debitou 190, caixa 720, limite 1.000, faturas zeradas, custo 280. Sem seleção ou com desconto 201 não gravou. | C · repetir UX QA02-03 |
| C07 | PASS | Recusou 23 e 25/12 com vencimento 05/01 e próxima data 26/12. Série desde novembro recusada inteira. Em 26/12 gerou 33,34 + 33,33 + 33,33 desde 05/02. Compra de 901 contra 900 recusada. | C · regressão |
| T01 | PASS | Orçamento 100 e compra de 60 com Viagem e Casa. Segunda Viagem recusada, duas tags. | T · regressão |
| T02 | PASS | Cada filtro retornou uma compra. Análises 60 por tag e Planejar apenas 60 de 100. | T · regressão |
| T03 | PASS | Receita de 20 com Viagem. Dois registros, gasto 60. Renomear para Passeio preservou ambos. | T · regressão |
| T04 | PASS | Excluir Casa preservou a despesa e uma tag. Remover Passeio da despesa deixou somente a receita de 20 no filtro. | T · regressão |
| T05 | PASS | Regra farmacia classificou Farmacia QA como Saúde. Lote de duas despesas consolidou 70 em Saúde e manteve caixa de 950. | T · regressão |
| I01 | PASS | 1.000 − 100 pendentes − 200 de cartão − 100 de meta = 600. Receita mensal em duas ocorrências desde 28/12. Cinco dias, 120 por dia. | I · regressão |
| I02 | PASS | Baixa 50 deixou caixa 950, dívida 150 e 120/dia. Mais 600 comprometeram todo o saldo. Editar para 700 mostrou déficit 100 e zero diário. | I/I02.png · regressão |
| I03 | PASS | Reinício sem recorrência. 1.000 ÷ 9 até 01/01/2027 resultou em 111,11. | I · regressão |
| I04 | PASS | Orçamento 100. Testados 80, 84, 90, 100 e 105. Em 84, margem 5 projetou dia 28 e margem 15 preservou só consumo. Em 105, excesso 5. | I · regressão |
| I05 | PASS | Simular 1.500 à vista destacou −605 de dezembro a maio. Voltar manteve caixa 895, limite 1.000 e despesa 105. | I/I05.png · regressão |
| I06 | PASS | Simular 300 em três vezes projetou 895, 795, 695 e 595 de dezembro a março. Uma conversão, três de 100, limite 700 e caixa 895. | I e C · regressão |
| I07 | PASS | Referência 01/01/2025. Internet QA 100 em setembro, outubro e novembro. Dezembro 110 alertou 10%, editar para 105 retirou o alerta. | I · regressão |
| A01 | PASS | A gravou 7 online, saiu e entrou com 993. Segunda sessão confirmou 993. B permaneceu em 1.000 sem o registro no Android e Web. | A-E · regressão |
| A02 | BLOCKED | Emulador sem biometria cadastrada compatível. Não foi possível cancelar, desbloquear com digital ou repetir a validação biométrica aos cinco minutos. | Repetir em dispositivo biométrico |
| A03 | PASS | Minimizar sem biometria e retornar levou ao acesso pessoal. Após saída explícita e reinício, dados ausentes antes da autenticação. | Leitura da tela pelo depurador · regressão |
| A04 | PASS | A repetiu C01–C06 com 1.000 iniciais. Web confirmou 720, limite 1.000 e histórico de baixas. T01–T04 a seguir deixaram 680 e só receita de 20 em Passeio nos dois clientes. | A-E, C e T · regressão |
| O01 | PASS | Sem conexão real, criar 45, editar para 50, criar 20 e excluir. Quatro lotes pendentes, só Offline A, 950 no Android e 1.000 no PC. | O/mb02del.png · regressão |
| O02 | BLOCKED | Sem build instalada com bundle embarcado e biometria. Não foi feito reinício offline com fila pendente. | Build própria e biometria |
| O03 | PASS | Reconectar sem toque e atualizar Web. Em menos de 60 s a fila sumiu e ambos mostraram 950, uma saída de 50 e nenhuma de 20. | O/O03final.png · regressão |
| O04 | PENDING | Corte de rede na tentativa de salvar 8. Um lote pendente, reenvio e uma única saída na Web, saldo 992. Não se comprovou corte com a requisição já em trânsito. | O/mb02o4.png · repetir com latência controlada e perda da resposta |
| O05 | PASS | Android offline editou 50 para 55, caixa 945. Web salvou 65, caixa 935. Conflito manteve um lote e os dois valores. Descartar a fila fictícia carregou 935. | O/O05.png e mb02oconf.png · regressão |
| E01 | BLOCKED | A criou QA02 e convidou B internamente. B viu o convite sem recursos. Android sem atividade mailto para conferir o destinatário. Nenhum e-mail enviado. | A-E · repetir com cliente de e-mail |
| E02 | PASS | Após aceite, A administrador e B membro sem controles de convite, remoção de membro ou exclusão. | A-E e observação Web · regressão |
| E03 | PASS | B viu apenas saldo 680, limite 1.000 e teto 100. Conta privada de 17 ausente, extrato próprio vazio e nenhum controle para editar recursos de A. | A-E e observação Web · regressão |
| E04 | PASS | B vinculou conta de 1.000. A viu e depois deixou de ver ao desvincular. B preservou o saldo. | A-E · regressão |
| E05 | PASS | Remoção eliminou acesso após atualizar. Segundo convite apareceu e sumiu após revogação. Espaço excluído. A conservou 697 incluindo conta privada, B 1.000. | A-E · regressão |
| N01 | FAIL | Android 9 não solicitou permissão em tempo de execução. Mesmo com permissão concedida, salvar alertas falhou. App continuou navegável. | N · QA02-02 e repetir negativa em Android que exiba o pedido |
| N02 | FAIL | Conta de 3 para 25/12. Falhou ao salvar o aviso para 24/12/2026 às 9h. Agenda vazia. Sem aviso para tocar. | N · QA02-02 |
| N03 | FAIL | Compras futuras de 4 e 5 em 26 e 27/12 na mesma fatura. Nenhum evento agendado para fechamento de 25/01 e vencimento de 05/02/2027 às 9h. | N · QA02-02 |
| N04 | FAIL | Resumo isolado não salvou. Segunda-feira 28/12/2026 às 9h sem evento. Toque e comparação semanal inviabilizados. | N · QA02-02 |
| N05 | BLOCKED | Sem aviso agendado para verificar primeiro plano, segundo plano, app fechado ou tela bloqueada. Desmarcar e salvar exibiu “Alertas desativados”. Agenda vazia não comprova cancelamento de aviso ativo. | N · corrigir canal e repetir com notificações reais |
| N06 | BLOCKED | Sem opção Remoto observada ou infraestrutura EAS/FCM e worker de teste confirmados. Não houve ativação ou envio remoto. | Repetir em homologação equipada |

## Conferências adicionais

**Arquivos.** Reimportação de CSV e OFX mostrou zero novos e duas duplicatas por arquivo. Misto com duas repetidas e uma inédita mostrou apenas uma nova, cancelada. Reimportação das quatro linhas exportadas mostrou quatro duplicatas. O CSV do cache foi lido no PC com Import-Csv e extraído em bytes com BOM EF BB BF. O compartilhamento CSV abriu Quick Share, cancelado sem transmissão. Não houve leitura por destinatário CSV Android. Arquivo vazio, cabeçalho isolado, 31/02, valor inválido, OFX incompleto, mais de 2 MB, 501 linhas e data anterior à referência não adicionaram registros. Prévia de CSV repetida em tema escuro. Fonte de 130% exercitada no formulário de valor, sem repetir todos os diálogos nesse tamanho.

**Web.** Login A/B, sincronização e espaços em sessões separadas. A expiração de sessão por inatividade exigiu novo login. Na demonstração Web, vazio e data inválida retornaram avisos em português. Cancelar prévia não gravou. CSV e OFX importaram quatro linhas. Download CSV lido e impressão solicitada com conteúdo conferido no iframe. Sem comprovação de impressão física ou arquivo PDF salvo pela Web.

**Verificações técnicas.** Node v24.13.1. Os comandos npx expo lint e npx tsc --noEmit retornaram 0. npm test passou 43/43 sem pulos, com aviso MODULE_TYPELESS_PACKAGE_JSON. npx expo-doctor passou 20/20. Sem encerramento fatal identificado nas amostras de logcat. O depurador ficou inacessível durante o corte real de rede. Na primeira tentativa de cancelar o seletor foram enviados dois Voltar consecutivos e apareceu a tela genérica do Expo Go. Não se repetiu com um Voltar após reabrir pela LAN. Não foi possível atribuir causa a essa ocorrência isolada.

## Evidências e encerramento

O arquivo local `docs/qa/evidencias/MeuBolso-QA-02.zip` contém 46 arquivos. P, D, C, T e I reúnem capturas ou textos renderizados. R01 contém as prévias, mensagens, duas reproduções e CSVs. R02-R05 reúne cinco PDFs recebidos, capturas do gerenciador e a montagem das oito páginas renderizadas. A-E contém recortes de interface Android. O registra a fila e o conflito. N contém o aviso visual e a exceção. tecnico traz resultados e monitoramento resumido. As verificações de sessões Web foram registradas nas observações deste relatório, sem capturas de login ou dos membros. Não foram incluídos credenciais, dumps ou logs brutos.

Rede, fonte, teclado e tema restaurados. Sessões de teste encerradas. Alertas desativados, sem evento futuro pendente de observação. Entradas de Downloads, cinco PDFs salvos no emulador, capturas temporárias e rotina de gestos removidos. Prévia temporária encerrada e servidores anteriores preservados. Os arquivos de cache ficam sob a política de expiração do aplicativo.

**Resíduo em A.** Removidos os lançamentos editáveis, tags, orçamento, conta privada e espaço. O cartão QA Visa e o histórico quitado permanecem. Saldo final confirmado no Android e na Web de 720, limite disponível de 1.000, sem dívida. B terminou com 1.000. Não reutilizar A como se ainda tivesse o estado inicial. Não houve limpeza de armazenamento, exclusão de usuário ou mudança de políticas.

**Próxima rodada.** Corrigir QA02-01 e QA02-02 antes do aceite. Revalidar QA02-03, a perda de resposta em O04, a expiração de arquivos e a abertura em leitores Android. Usar build própria com biometria, cliente de e-mail e infraestrutura de teste para cobrir os demais bloqueios.
