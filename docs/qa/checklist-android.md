# MeuBolso · Testes no Android físico

**Execução** ____/____/____ · **Modelo** __________ · **Android** ____ · **Build** __________ · **Branch** __________

Use este roteiro para regressão. Registre os testes de Google, Open Finance e push no [checklist atual](testes-pendentes.md).

Marque somente o que passou no aparelho. Registre falhas e bloqueios pelo código de cada teste. Use dados fictícios. Não inclua e-mails, tokens ou dados financeiros reais nas evidências.

## Preparação

- [ ] P01 · Abrir a versão local atualizada no Android. Confirmar que aparecem “Explorar demonstração” e, dentro dela, “Quanto posso gastar hoje?”. Se estiver usando o servidor Expo no PC, abrir o projeto pelo QR na mesma rede. O localhost do celular aponta para o próprio telefone.
- [ ] P02 · Anotar versão do app, modelo, versão do Android, tipo de instalação, fuso e horário. Testar com teclado numérico e fonte ampliada. Os botões precisam continuar acessíveis.
- [ ] P03 · Para os blocos pessoais, conferir o [ambiente de desenvolvimento preparado para QA](ambiente-supabase.md) com as [migrações do projeto](../../supabase/migrations/) aplicadas, dois usuários de teste com e-mail confirmado (A e B) e uma segunda sessão no PC. Se faltar ambiente, marcar esses blocos como bloqueados e seguir com a demonstração.

## 1 · Demonstração e navegação

Para começar cada bloco de 1 a 5 com saldo previsível, use **Início → Reiniciar demonstração → Começar só com R$ 1.000**. Não reinicie entre passos do mesmo cenário.

- [ ] D01 · Alternar entre Início, Extrato, Dashboard, Planejar e Contas. Abrir um formulário e usar Voltar do Android. O app deve retornar sem salvar um lançamento vazio.
- [ ] D02 · Alternar lua e sol. Fechar e reabrir o app. A preferência deve permanecer. Conferir contraste de gráficos, avisos, textos e campos nos dois temas.
- [ ] D03 · Registrar R$ 45 em Alimentação. Conferir R$ 955 no Início e em Contas, uma saída no Extrato e R$ 45 no Dashboard. Editar para R$ 50 e conferir R$ 950.
- [ ] D04 · Criar uma segunda conta com saldo zero e transferir R$ 100. Esperar R$ 850 e R$ 100 nas contas, R$ 950 no total e nenhuma nova despesa. Excluir transferência e despesa. O total volta a R$ 1.000.
- [ ] D05 · Tentar salvar zero, data 31/02 e transferência para a mesma conta. Nenhum caso deve alterar o saldo. Tocar duas vezes em salvar uma despesa válida e verificar que há apenas um registro.
- [ ] D06 · Ocultar valores pelo olho no Início. Conferir Extrato, Dashboard, Planejar e Contas. Nenhum valor deve ficar exposto por gráficos, alertas ou exportações. Reexibir para os demais testes.

## 2 · Cartão, baixa parcial, estorno e antecipação

Use um cartão de limite **R$ 1.000** vinculado à conta inicial. Identifique a fatura pela data exibida, que pode cair no mês seguinte.

- [ ] C01 · Lançar uma compra de R$ 300 em 3 parcelas de R$ 100. Conferir as três faturas, R$ 700 de limite disponível e R$ 1.000 em caixa.
- [ ] C02 · Em Contas, fechar a primeira fatura e reabri-la antes de pagar. Nenhum saldo deve mudar. Com a fatura aberta, pagar R$ 40. Conferir R$ 60 devidos nessa fatura, R$ 740 disponíveis e R$ 960 em caixa.
- [ ] C03 · Fechar a primeira fatura e pagar mais R$ 20. Esperar R$ 40 devidos, R$ 760 disponíveis e R$ 940 em caixa. Não permitir reabrir a fatura com baixa.
- [ ] C04 · Tentar pagar ou estornar R$ 41 nessa fatura. Recusar sem alterar os valores. Estornar R$ 10. Esperar R$ 30 devidos, R$ 770 disponíveis e caixa de R$ 940. A despesa do mês da compra cai para R$ 90 sem gerar receita.
- [ ] C05 · Quitar os R$ 30 restantes. A primeira fatura fica quitada, o caixa em R$ 910 e o limite disponível em R$ 800.
- [ ] C06 · Antecipar as duas parcelas futuras, com desconto total de R$ 10. Conferir débito de R$ 190, caixa de R$ 720, limite de R$ 1.000 e nenhuma cobrança futura em aberto. O gasto líquido da compra é R$ 280.
- [ ] C07 · Criar outra compra de R$ 100 em 3 vezes. As parcelas devem somar exatamente R$ 100. Tentar comprar acima do limite disponível e conferir que nenhuma parcela da tentativa foi criada.

## 3 · Tags, categorias e extrato

- [ ] T01 · Criar orçamento de R$ 100 para Alimentação. Em uma despesa de R$ 60, abrir Tags e centros de custo, criar Viagem e Casa e selecionar ambas. Tentar duplicar Viagem. A lista deve manter duas tags.
- [ ] T02 · Filtrar por cada tag no Extrato. A mesma compra aparece uma vez em cada filtro. Dashboard → Análises mostra R$ 60 por tag. Planejar soma somente R$ 60 no orçamento.
- [ ] T03 · Adicionar uma receita de R$ 20 com Viagem. O filtro mostra dois lançamentos e o gasto por tag permanece R$ 60. Renomear Viagem e conferir os dois vínculos.
- [ ] T04 · Excluir Casa e conferir que a despesa e a outra tag permanecem. Remover a tag restante da despesa. O filtro passa a mostrar apenas a receita.
- [ ] T05 · Cadastrar uma categoria com regra por descrição. Verificar a sugestão em um novo lançamento e reclassificar duas despesas em lote. Conferir que os totais por categoria mudam sem alterar o caixa.

## 4 · Gasto diário, ritmo, simulação e radar

- [ ] I01 · Partindo de R$ 1.000, lançar R$ 100 pendentes, uma compra de R$ 200 no cartão e reservar R$ 100 em meta vinculada. Programar uma receita mensal com duas ocorrências, começando daqui a 5 dias. Em Como calculamos, conferir R$ 600 livres e R$ 120 por dia.
- [ ] I02 · Pagar R$ 50 da fatura. O saldo cai R$ 50 e a dívida também. A disponibilidade diária continua em R$ 120. Acrescentar R$ 700 pendentes e conferir que o indicador para em zero.
- [ ] I03 · Reiniciar a demonstração com R$ 1.000. Sem receita recorrente, conferir a divisão pelos dias até o primeiro dia do mês seguinte, incluindo hoje e arredondando para baixo em centavos.
- [ ] I04 · Em Planejar, criar orçamento de R$ 100. Gastar o percentual de dias decorridos no mês mais 10 pontos, em reais. Exemplo no dia 10 de um mês de 30 dias, gastar R$ 43. Em Como calculamos, margem 5 deve alertar e margem 15 deve retirar o alerta de ritmo. Se o consumo ultrapassar 100%, conferir o aviso de limite atingido.
- [ ] I05 · Em E se eu comprar?, simular R$ 1.500 à vista. Conferir seis meses de comparação e saldo negativo destacado. Voltar sem converter. Extrato, caixa e limite devem permanecer iguais.
- [ ] I06 · Simular R$ 300 em 3 vezes no cartão com limite suficiente. Conferir impactos nos meses de vencimento. Converter em lançamento uma vez. Conferir três parcelas, R$ 300 a menos de limite e nenhuma saída imediata de caixa.
- [ ] I07 · Criar três despesas de R$ 100 com a mesma descrição “Internet QA”, uma em cada mês anterior. Registrar R$ 110 neste mês. Esperar alerta de 10% no Início. Editar para R$ 105 e verificar que o alerta desaparece. Usar conta com data de abertura anterior ao histórico.

## 5 · Arquivos e fechamento anual

- [ ] R01 · Com dados fictícios, importar CSV e OFX pelo seletor do Android. Conferir a prévia e cancelar sem alterar o extrato. Repetir, confirmar uma vez e comparar datas, centavos e quantidade de linhas. Exportar CSV e abrir o arquivo.
- [ ] R02 · Filtrar uma tag no Extrato, abrir Importar ou exportar e compartilhar o PDF. Abrir o arquivo no Android. Conferir somente as linhas filtradas, acentos, categorias, receitas, despesas e resultado. Cancelar o compartilhamento e voltar ao app.
- [ ] R03 · Em Dashboard → Análises, selecionar uma conta e um período. Conferir PDF e tela. Testar um período vazio e outro com várias páginas, sem cortes ou linhas sobrepostas.
- [ ] R04 · Usar uma conta com R$ 1.000 iniciais, instituição definida e referência anterior a dezembro de um ano encerrado. Lançar R$ 100 em 31/12 e R$ 50 em 01/01 seguinte. No relatório do ano encerrado, esperar R$ 900 para essa instituição e R$ 100 de despesa anual. Verificar os 12 meses de patrimônio e o PDF.
- [ ] R05 · Consultar o ano atual. O relatório deve indicar que é parcial. Selecionar apenas uma conta no Dashboard e conferir que o consolidado anual continua abrangendo todas as contas.

## 6 · Sessão pessoal e proteção

Usar exclusivamente usuários de homologação. Para testar reinício offline, usar uma build com o aplicativo empacotado no aparelho, sem depender do servidor de desenvolvimento.

- [ ] A01 · Entrar como A, confirmar ausência dos exemplos da demonstração e salvar um lançamento online. Sair, entrar novamente e confirmar persistência. Entrar como B e verificar que o lançamento de A não aparece.
- [ ] A02 · Com biometria cadastrada, entrar online, minimizar, voltar e cancelar o desbloqueio. Conferir que o saldo permanece protegido. Usar a digital correta para desbloquear. Repetir após 5 minutos de inatividade.
- [ ] A03 · Sem biometria compatível, verificar encerramento de sessão ao minimizar. Após Sair da conta, reiniciar o app e conferir que dados pessoais não aparecem sem autenticação.
- [ ] A04 · No modo pessoal, repetir C01 a C06 e T01 a T04 em conta de teste limpa. Atualizar a segunda sessão do mesmo titular e comparar valores, histórico de pagamentos, tags e limite após cada bloco.

## 7 · Offline, reconexão e conflitos

- [ ] O01 · Entrar online como A e anotar o saldo S. Ativar modo avião e desligar Wi-Fi. Criar a despesa “Offline A” de R$ 45, editar para R$ 50, criar “Offline B” de R$ 20 e excluí-la. O saldo local deve ser S menos R$ 50 e a fila deve aparecer.
- [ ] O02 · Ainda sem rede, fechar e reabrir a build instalada. Desbloquear com biometria. Conferir saldo, categorias, contas, “Offline A” de R$ 50 e fila preservada. “Offline B” deve continuar ausente.
- [ ] O03 · Restaurar a rede e manter o app aberto. Aguardar até 60 segundos. Conferir que a fila esvaziou automaticamente. Atualizar a sessão de A no PC. Deve haver uma única despesa de R$ 50 e nenhuma de R$ 20.
- [ ] O04 · Interromper e restaurar a rede durante o envio de uma nova despesa. Tocar em Sincronizar agora, se disponível. Conferir no PC que a despesa não foi duplicada.
- [ ] O05 · Com o Android offline, alterar um lançamento. No PC, como A, alterar o mesmo registro e salvar. Reconectar o telefone. Esperar aviso de conflito, fila preservada e valor do PC intacto. Registrar as duas versões antes de descartar somente os dados de teste e recarregar.

## 8 · Espaços e privacidade

- [ ] E01 · A cria um espaço em Contas e convida B pelo e-mail confirmado. Conferir o destinatário no aplicativo de e-mail e cancelar o envio. O convite deve aparecer para B ao consultar os espaços, sem acesso aos recursos antes de aceitar.
- [ ] E02 · B aceita. A aparece como administrador e B como membro. Verificar que B não pode convidar, remover membros ou excluir o espaço.
- [ ] E03 · A vincula uma conta, um cartão e um orçamento, deixando outra conta privada. B atualiza e vê somente saldo, limite disponível e teto dos itens vinculados. Não deve ver o extrato pessoal de A nem editar recursos de A.
- [ ] E04 · B vincula uma conta própria. A atualiza e confere o saldo. B desvincula e A atualiza novamente. A conta deve desaparecer do espaço e permanecer no patrimônio de B.
- [ ] E05 · A remove B. Após atualizar, B perde acesso. Repetir com convite revogado antes do aceite. Excluir o espaço de teste e conferir que os dados pessoais dos dois continuam intactos.

## 9 · Notificações no Android

Usar build nativa atualizada. Agendar antes das **9h locais** da data do aviso. Se o horário já passou, preparar outra data futura. Registrar hora prevista e recebida. Não alterar o relógio do sistema.

- [ ] N01 · Em Início → Sino → Preferências → Lembretes agendados → Configurar alertas, negar a permissão quando solicitada. O app deve continuar utilizável. Habilitar notificações nas configurações do Android e salvar as preferências novamente.
- [ ] N02 · Ativar aviso de conta. Criar uma despesa pendente com vencimento daqui a dois dias. Amanhã às 9h, verificar aviso sem valor visível. Tocar e conferir o lançamento correto após desbloquear.
- [ ] N03 · Ativar fechamento e vencimento. Fazer duas compras na mesma fatura com datas futuras. Conferir um aviso por evento do cartão, sem duplicação por compra. Ao tocar, Contas deve abrir.
- [ ] N04 · Ativar resumo semanal. Na próxima segunda-feira às 9h, tocar no aviso e conferir no Dashboard o gasto dos últimos sete dias contra o Extrato.
- [ ] N05 · Repetir os avisos com o app em primeiro plano, em segundo plano e fechado normalmente. Conferir bloqueio de acesso e ausência de valores na tela bloqueada. Desmarcar os alertas e salvar. Verificar que os próximos avisos foram cancelados.
- [ ] N06 · Somente com EAS, FCM e serviço de envio de homologação ativos, selecionar Remoto. Repetir N02 com internet. Conferir entrega única, destino do toque e cancelamento ao sair online. Sem essa infraestrutura, registrar como bloqueado.

## Registro e decisão

**Aprovados** ____ · **Falhas** ____ · **Bloqueados** ____ · **Pendentes** ____

| Código | Resultado | Passos e valor observado | Evidência sem dados pessoais | Reteste |
| --- | --- | --- | --- | --- |
| | | | | |
| | | | | |

Interrompa a aprovação da versão se houver divergência de saldo ou limite, perda ou duplicação de lançamentos, acesso indevido, falha de bloqueio ou travamento que impeça o uso. Um teste bloqueado continua sem validação. Ao terminar, remova apenas os dados fictícios criados para esta rodada e desligue os alertas de teste.
