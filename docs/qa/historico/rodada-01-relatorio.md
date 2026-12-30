# MeuBolso · QA funcional e exploratório no Android

**23/12/2026 · 14h17–14h30 · America/Sao_Paulo (UTC−3)**

**Recomendação — manter a aprovação em aberto.** A importação e o compartilhamento de PDF falharam no ambiente testado. Não houve divergência de saldo ou limite, duplicação, perda de lançamento ou travamento nos fluxos concluídos. O acesso pessoal e o comportamento em aparelho físico continuam sem validação.

## Resumo dos testes

Roteiro “Testes Android.md” percorrido até R05. Dos 33 cenários avaliados, 32 tiveram execução funcional e um ficou bloqueado na preparação. Uma falha em etapa obrigatória reprova o código inteiro, mesmo quando os valores em tela conferem.

| Bloco | Total | [PASS] | [FAIL] | [BLOCKED] |
|---|---:|---:|---:|---:|
| Preparação | 3 | 2 | 0 | 1 |
| Demonstração | 6 | 6 | 0 | 0 |
| Cartão | 7 | 7 | 0 | 0 |
| Tags e categorias | 5 | 5 | 0 | 0 |
| Indicadores e simulação | 7 | 7 | 0 | 0 |
| Arquivos e fechamento | 5 | 1 | 4 | 0 |
| **Total** | **33** | **28** | **4** | **1** |

**Pendentes de execução inicial — 0.** Há dois defeitos reproduzidos em quatro cenários. Priorizar o reteste de R01–R04 em build de desenvolvimento e aparelho físico, depois repetir P03 com homologação confirmada.

## Ambiente, método e evidências

- Branch `features` verificada no início e no fim, HEAD `20202d7`. A árvore local já tinha alterações e arquivos sem rastreamento. O resultado vale para esse estado local.
- MeuBolso 1.0.0, SDK 58, Expo Go 58.0.7, Metro local na porta 8081. BlueStacks Pie64, Android 9, modelo emulado SM-G998B, retrato 900 × 1600. Projeto já aberto, reaberto pelo endereço LAN do Metro. A tentativa com localhost sem redirecionamento falhou no Expo Go e foi recuperada pelo endereço do PC.
- HD-Adb, dispositivo `emulator-5554`, capturas, toques, teclado, Voltar, UI Automator e logcat. Pelo depurador do Metro, leitura da árvore renderizada e acionamento de controles via onPress e onChangeText. Esse método valida o fluxo e os resultados em tela, mas não cobre a área de toque de cada controle. Seletor de arquivos, gesto de rolagem, teclado e toque duplo foram exercitados pelo Android.
- Evidências locais em **MeuBolso-QA.zip**, entregue junto ao relatório. Inclui capturas PNG, textos de telas e ações em `telas.txt` com horários UTC, recorte de logcat e saída dos testes. As exceções capturadas pelo depurador estão transcritas abaixo. Os valores são fictícios e estão em reais.
- Reinício com 1.000 no início de cada bloco. Ao final, demonstração reiniciada e encerrada, arquivos de entrada e capturas temporárias removidos do Android, tema claro, fonte 1,0 e preferência do teclado restaurados. Nenhum alerta do sistema foi programado pela rodada. Nenhum arquivo foi enviado a terceiros.
- Verificações complementares concluídas com sucesso — `npx expo lint`, `npx tsc --noEmit` e `npm test` (37/37). O teste automatizado do parser CSV/OFX passou. A falha móvel ocorre antes do processamento das linhas.

## Registro por cenário

| Código | Resultado | Passos e evidência observada |
|---|---|---|
| P01 | [PASS] | “Explorar demonstração” abriu a base fictícia com “Quanto posso gastar hoje?”. P01.png. |
| P02 | [PASS] | Fonte 130%, teclado numérico visível na repetição. Digitação de 45 e rolagem dispensaram o teclado e deixaram Salvar acessível. P02kb.png e P02rolagem.png. |
| P03 | [BLOCKED] | Seis migrações locais. Sem confirmação de aplicação em homologação, usuários A/B confirmados ou segunda sessão autenticada no PC. Nenhuma operação pessoal ou remota realizada. |
| D01 | [PASS] | Cinco abas acessadas. Voltar do Android no formulário vazio retornou a 1.000 sem registro. D01.png. |
| D02 | [PASS] | Escuro persistiu após encerrar e reabrir o Expo Go. Retorno ao claro, campos e gráficos legíveis. Contraste dos avisos também coberto pelos testes de tema. grafico.png e graficoClaro.png. |
| D03 | [PASS] | Alimentação 45 gerou uma saída, Início e Contas 955, Dashboard 45. Edição para 50 deixou 950. extrato.png. |
| D04 | [PASS] | Conta QA abriu zerada. Transferência de 100 deixou 850 + 100, consolidado 950 e despesas 50. Excluir ambas as operações restaurou 1.000. |
| D05 | [PASS] | Zero e 31/02/2026 recusados, destino excluiu a origem. Dois comandos de toque consecutivos em Salvar geraram uma despesa de 10 e saldo 990. D05.png. |
| D06 | [PASS] | Olho ocultou quantias, gráficos, ações de exportação e avisos nas abas. Repetido com orçamento ultrapassado. Valores reexibidos. |
| C01 | [PASS] | QA Visa, limite 1.000, fecha dia 25 e vence dia 5. Compra 300 em 3 × 100 com vencimentos 05/01, 05/02 e 05/03/2027. Disponível 700, caixa 1.000. |
| C02 | [PASS] | Fechar e reabrir preservou caixa e limite. Baixa de 40 na aberta deixou dívida 60, disponível 740 e caixa 960. |
| C03 | [PASS] | Fechada após baixa, sem ação de reabertura. Pagamento adicional de 20 deixou 40, 760 e 940, respectivamente. |
| C04 | [PASS] | Pagamento e estorno de 41 recusados sem mudança. Estorno de 10 deixou dívida 30, limite 770 e caixa 940. Dashboard de dezembro com despesa 90 e receita zero. |
| C05 | [PASS] | Pagamento final de 30 quitou janeiro, caixa 910 e limite 800. |
| C06 | [PASS] | Duas parcelas antecipadas com desconto 10. Débito previsto e realizado de 190, caixa 720, limite 1.000, três faturas quitadas. Custo líquido 280. |
| C07 | [PASS] | Usado 26/12 após recusa da fatura fechada de 23/12. Parcelas 33,34 + 33,33 + 33,33. Tentativa de 901 com 900 livres recusada, sem novas parcelas. |
| T01 | [PASS] | Orçamento 100, despesa 60, Viagem e Casa selecionadas. Repetir Viagem exibiu exigência de nome único e manteve duas tags. |
| T02 | [PASS] | Uma compra por filtro, Análises mostrou 60 por tag e Planejar contabilizou 60 de 100. |
| T03 | [PASS] | Receita 20 com Viagem. Filtro com dois registros, gasto 60. Renomear para Passeio preservou os dois vínculos. |
| T04 | [PASS] | Excluir Casa preservou a despesa com uma tag. Remover Passeio da despesa deixou apenas a receita de 20 no filtro. |
| T05 | [PASS] | Palavra “farmacia” selecionou Saúde para “Farmacia QA”. Duas despesas de 10 e 60 reclassificadas juntas para Saúde, total 70, caixa 950. T05.png. |
| I01 | [PASS] | Pendência 100, cartão 200, meta vinculada com 100 e receita mensal de 500 em duas ocorrências desde 28/12. Livres 600 ÷ 5 = 120. |
| I02 | [PASS] | Pagamento de 50 deixou caixa 950, fatura 150, indicador 120. Mais 700 pendentes deixaram −100 livres e indicador zero. |
| I03 | [PASS] | Reinício sem recorrência, 1.000 ÷ 9 dias até 01/01/2027 = 111,11 por dia. |
| I04 | [PASS] | Dia 23 de 31, consumo 84 de 100. Margem 5 alertou para esgotamento no dia 28. Margem 15 retirou o aviso de ritmo. Em repetição com 105, apareceu “Limite atingido”. |
| I05 | [PASS] | Simulação de 1.500 destacou −584 de dezembro a maio. Voltar manteve despesa 84, caixa 916 e limite 1.000. I05.png. |
| I06 | [PASS] | Simulação 3 × 100 projetou 916 em dezembro, 816 em janeiro, 716 em fevereiro e 616 em março. Uma conversão gerou três parcelas, caixa 916 e limite 700. |
| I07 | [PASS] | Referência 01/01/2025. Internet QA de 100 em setembro, outubro e novembro de 2026. Dezembro 110 acionou alta de 10%. Editar para 105 retirou o aviso. |
| R01 | [FAIL] | CSV e OFX recusados antes da prévia. Extrato vazio. Exportação de duas linhas manuais abriu Quick Share, cancelado sem envio. Conteúdo do CSV exportado não verificado. QA-01. |
| R02 | [FAIL] | Filtro Ação incluiu Café 12,34 e Bônus 23,45 e excluiu Controle 5. Resultado esperado 11,11. Compartilhamento falhou antes de abrir o PDF. QA-02. |
| R03 | [FAIL] | Conta pessoal em dezembro com resultado 6,11 e novembro vazio com zero. Período anual com 55 linhas, incluindo série semanal de 52, resultou em −45,89. PDF falhou nos três casos, impedindo avaliar paginação e cortes. QA-02. |
| R04 | [FAIL] | Itaú com 1.000 em 01/01/2025, saídas 100 em 31/12 e 50 em 01/01/2026. Em 2025, patrimônio 1.000 de janeiro a novembro, 900 em dezembro e despesa anual 100. PDF falhou. QA-02. |
| R05 | [PASS] | “Parcial até 23/12/2026” com Conta pessoal selecionada. Consolidado incluiu Itaú 805,11 e Nubank 200, total 1.005,11. R05.png. |

## Bugs e erros encontrados

### QA-01 · Alto · R01 · Falha de leitura de CSV e OFX

1. Em Extrato, abrir Importar ou exportar e selecionar Conta pessoal.
2. Tocar em Escolher CSV ou OFX e selecionar em Downloads um CSV UTF-8 com cabeçalho Data;Descrição;Valor e duas linhas de −12,34 e +23,45.
3. Repetir com OFX contendo duas transações de −4,56 e +7,89. Repetir a seleção do CSV por toque direto.

**Esperado.** Exibir duas linhas por arquivo, permitir cancelar sem gravar e importar uma vez após confirmação. A soma das quatro linhas seria +14,44.

**Obtido.** Os dois formatos falharam antes da prévia. A mensagem técnica em inglês ficou na tela. Não foi possível cancelar a prévia, confirmar ou comparar datas e centavos importados. O Android indicava permissões READ_EXTERNAL_STORAGE e WRITE_EXTERNAL_STORAGE concedidas ao Expo Go. Isso não comprova acesso ao arquivo específico.

```text
Call to function 'FileSystemFile.text' has been rejected.
→ Caused by: Missing 'READ' permission for accessing the file.
```

Evidências em R01csv.png, R01ofx.png e R01repeat.png. Investigar a leitura após o seletor em `src/files.tsx`, inclusive a URI da cópia em cache. Repetir com os dois formatos e verificar também a exportação com leitor local de CSV.

### QA-02 · Alto · R02, R03 e R04 · PDF não chega ao compartilhamento

1. Criar uma receita e uma despesa com a mesma tag e outra despesa sem ela.
2. Filtrar a tag no Extrato, abrir Importar ou exportar e tocar em Compartilhar PDF.
3. Repetir no Dashboard em Análises com uma conta selecionada, período vazio, período com 55 linhas e relatório anual de 2025.

**Esperado.** Abrir o compartilhamento, permitir visualizar as linhas, acentos, totais e paginação do PDF, cancelar e voltar ao app.

**Obtido.** A tela informou “Não foi possível compartilhar o PDF.” A rejeição ocorreu em shareAsync. Nenhuma dessas tentativas permitiu abrir ou conferir o arquivo. A navegação continuou disponível.

```text
Error: Call to function 'ExpoSharing.shareAsync' has been rejected.
→ Caused by: Not allowed to read file under given URL.
```

Evidências em R02.png e R02b.png. Exceção capturada no depurador do Metro no Extrato, no período vazio e no relatório anual. Verificar em `src/reports.tsx` a leitura da URI entregue por printToFileAsync ao compartilhamento. Comparar Expo Go e build própria antes de atribuir a origem ao aplicativo ou ao ambiente.

### Monitoramento complementar

O logcat registrou avisos de expo-notifications sobre limitações de push remoto no Expo Go. Durante a primeira geração de PDF, às 14h27min28s, também apareceram NoClassDefFoundError para androidx.window.extensions.core.util.function.Consumer na pilha de PrintPDFRenderTask e GL error 0x500 do emulador. Não foi comprovada relação causal com a rejeição de leitura. Não houve encerramento fatal observado. A demonstração não valida integração remota, autenticação ou isolamento entre usuários.

## Dúvidas de regra de negócio e UX

- Após quitação antecipada e fechamento manual, compras feitas antes do dia de corte devem ser recusadas ou encaminhadas à próxima fatura? Em 23/12 o app recusou a compra e aceitou 26/12.
- O alerta fixo de consumo de 80% deve permanecer quando a margem de 15 pontos elimina o aviso de ritmo? Os dois avisos se comportaram de modo independente.
- Quando o valor livre é negativo, o detalhamento deve mostrar o déficit explicitamente? A tela mostra −100 livres e zero por dia.

## Sugestões de melhoria

1. Separar mensagens de erro de leitura, geração e compartilhamento. Mostrar orientação em português e manter detalhes técnicos apenas no diagnóstico.
2. Criar um teste de integração Android do seletor até a prévia e outro da geração até a abertura do PDF. Incluir arquivo vazio, acentos e várias páginas.
3. Informar o máximo permitido ao recusar pagamento ou estorno. O aviso atual pede conferir valor, parcelas e desconto mesmo quando só há um campo.
4. Explicar a próxima data aceita após fechamento manual e distinguir o alerta de consumo do alerta de ritmo.
