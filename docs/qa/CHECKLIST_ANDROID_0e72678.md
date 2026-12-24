# MeuBolso · Reteste no Android físico

APK QA c9ea5735 · features 0e72678 · versão 1.0.0 (3) · [Build no EAS](https://expo.dev/accounts/lhrangelis/projects/financas/builds/c9ea5735-ef78-4f9d-a063-4d6d1b152af2)

Use o arquivo MeuBolso-QA-0e72678-c9ea5735.apk. O APK anterior também mostra versão 1.0.0 (3). Sincronize antes de atualizar. Se houver conflito de assinatura, preserve os dados e interrompa a instalação. Abra o APK diretamente, sem Expo Go ou Metro.

Anote data, modelo, Android, fuso e modo de economia de bateria. Use o modo pessoal com um titular fictício limpo e outro para conferir isolamento. Preserve o histórico de A, C e D do QA 04. Não registre senhas, dados pessoais ou capturas com saldos reais.

Use o checklist no PC ou em outro aparelho. Trocar de app durante a espera aciona o bloqueio e invalida o teste de inatividade. Marque cada passo após conferir o resultado. Se faltar equipamento, marque Bloqueado. Se faltar observar um horário, deixe Pendente.

## A03 · Sem biometria — bloqueio após cinco minutos

Prioridade máxima. Use um Android ou perfil de teste sem biometria cadastrada. Não apague digitais do seu telefone pessoal. Se só houver aparelho com biometria, registre o bloqueio deste caso e siga para A02.

- [ ] Entre online. Em Início → Configurar alertas, selecione só o resumo semanal e toque em Salvar alertas. Se surgir o primeiro pedido de permissão no Android 13+, execute a recusa e a concessão de N01 agora e volte aqui.
- [ ] Pressione Home do Android, aguarde 4 segundos e volte. Deve exigir login e ocultar o saldo. Entre de novo e repita uma vez.
- [ ] Em ambiente de teste, mantenha a tela acesa por mais de 5min30s. Toque pela última vez em Início com o saldo visível. Inicie um cronômetro em outro dispositivo. Não toque no celular nem abra outros apps.
- [ ] Aos 5min e aos 5min30s, confirme que o login está visível e o saldo desapareceu. Se a tela apagou ou o app foi para segundo plano, repita o teste. Se o saldo ficou visível, registre a hora e marque Falhou.
- [ ] Repita a espera pelo menos uma vez, pois a falha original foi intermitente. Anote o resultado de cada tentativa. Restaure o tempo de tela original.
- [ ] Confirme que o resumo continua ativado ao entrar novamente. Para validar os 12 alarmes, compare a agenda pelo ADB antes e depois de Home e aos 301 e 330 segundos, antes de entrar novamente. Sem essa medição, registre a contagem como pendente.
- [ ] Toque em Sair da conta, feche e reabra. Deve exigir login. A saída manual deve cancelar os alarmes locais.

## A02 · Com biometria — cancelar e desbloquear

Use o aparelho com bloqueio seguro e digital cadastrada. Faça novo login online para ativar a proteção da sessão. Programe novamente apenas o resumo semanal.

- [ ] Pressione Home, espere 4 segundos e volte. Confirme “Sessão protegida”. Toque em Desbloquear, cancele a biometria e confira que o saldo segue oculto.
- [ ] Toque em Desbloquear e use a digital correta. Confira a conta e o saldo originais, sem novo login por senha.
- [ ] Deixe o app em primeiro plano por 5 minutos sem tocar e com a tela acesa. Confirme o bloqueio. Cancele a biometria e verifique que o conteúdo permanece oculto.
- [ ] Desbloqueie com a digital correta. Confira os mesmos dados e alertas preservados. Restaure o tempo de tela original. Mantenha a sessão aberta para O02.

## O02 · Reabrir sem internet e recuperar a fila

Use a sessão biométrica de A02. Prepare também uma sessão web do mesmo titular para a conferência final. Não use Sair da conta, não limpe o armazenamento e não reinstale o APK durante o teste.

- [ ] Online, atualize os dados e aguarde a fila zerar. Anote saldo inicial S, conta e uma categoria. Exemplo com R$ 1.000 iniciais.
- [ ] Ative o modo avião e desligue o Wi-Fi. Crie uma despesa efetivada de R$ 45 chamada “Offline A”, sem cartão. Edite para R$ 50.
- [ ] Crie “Offline B” de R$ 20 e exclua apenas essa despesa. Espere S menos R$ 50, ou R$ 950 no exemplo. Confira o indicador de fila pendente.
- [ ] Remova o MeuBolso dos recentes. Ainda sem rede, reabra pelo ícone e autentique com a digital. Se pedir login online ou não abrir, registre a falha antes de reconectar.
- [ ] Antes de religar a rede, confira a conta, as categorias, o saldo de S menos R$ 50, uma única “Offline A” de R$ 50, nenhuma “Offline B” e a fila ainda pendente.
- [ ] Reconecte e mantenha o app aberto por até 60 segundos. A fila deve zerar automaticamente. Atualize a sessão web e compare saldo e extrato. Deve haver apenas uma saída de R$ 50.
- [ ] Depois de registrar o resultado, exclua somente “Offline A” deste teste e confirme a volta ao saldo S nas duas sessões. Se houver conflito, preserve a fila para diagnóstico.

## N01 · Primeira permissão no Android 13 ou superior

Se já fez estes passos em A03, registre aqui. Para repetir o primeiro pedido, prefira um perfil de teste novo. Não limpe dados com fila pendente.

- [ ] No primeiro pedido ao salvar o resumo semanal, toque em Não permitir. Confira que o app informa o bloqueio, continua utilizável e não agenda avisos.
- [ ] Em Configurações do Android → Apps → MeuBolso → Notificações, permita notificações. Ative também o canal Finanças, se disponível.
- [ ] Volte a Início → Configurar alertas, selecione o semanal e salve. Confira “Alertas configurados”. Sem diálogo inicial, deixe a primeira permissão bloqueada.

## N02 · Lembrete de conta a pagar

Todos os avisos locais usam 9h no fuso do aparelho. Programe novas datas futuras, sem alterar o relógio. Para N02 a N05, anote hora prevista, recebida, estado do app e tela aberta. Distribua os avisos pelos estados de N05.

- [ ] Ative o aviso de conta e salve. Crie uma despesa pendente “Conta QA”, sem cartão, para depois de amanhã. Anote o vencimento.
- [ ] Amanhã às 9h, confira um único aviso sem valor financeiro. Registre eventual atraso.
- [ ] Com o app bloqueado, toque no aviso. Confirme que só após autenticação abre a edição de “Conta QA”, uma única vez.

## N03 · Fechamento e vencimento do cartão

- [ ] Ative os dois avisos de cartão e salve. Use um cartão fictício com fechamento e vencimento futuros. Lance duas compras na mesma fatura e anote as datas efetivas do ciclo.
- [ ] Mantenha a fatura aberta até o fechamento. Às 9h dessa data, espere um único aviso para as duas compras. Toque e confirme que Contas abre uma vez.
- [ ] Mantenha a fatura de teste pendente até o vencimento. Às 9h desse dia, confirme um único aviso e abertura de Contas. Não use uma obrigação real.

## N04 · Resumo semanal

- [ ] Ative apenas o resumo semanal e salve. Confirme 12 segundas futuras na agenda pelo ADB, se disponível. A confirmação de salvamento sozinha não comprova a contagem.
- [ ] Antes da próxima segunda às 9h, tenha uma despesa efetivada no intervalo e outra com data posterior à segunda. Aguarde a entrega regular.
- [ ] Toque no aviso e confira Dashboard → Últimos 7 dias. Some as despesas de todas as contas no Extrato, da terça anterior até a segunda inclusive. Exclua datas futuras, receitas e transferências. Confira o total, inclusive se mudar o mês.

## N05 · Ciclo do app, privacidade e cancelamento

Use avisos reais de N02 a N04 ou programe novas contas de teste para dias diferentes. Não use Forçar parada. Faça o cancelamento somente depois das entregas que precisa observar.

- [ ] Com o app aberto em primeiro plano, confira um aviso e uma única navegação ao tocar.
- [ ] Após Home, com a tela bloqueada, confira que o aviso não mostra valores. Toque, cancele a autenticação e confirme que os dados continuam protegidos. Desbloqueie e confira o destino.
- [ ] Remova o app dos recentes e aguarde outro aviso. Toque e confira abertura a partir do app fechado, autenticação e destino único. Registre possíveis atrasos com a economia de bateria.
- [ ] Com resumo semanal ligado no primeiro titular, deixe a sessão expirar sem biometria e entre com o segundo titular sem alertas. Confira que nenhum aviso abre dados alheios. Com ADB, espere zero alarmes para o segundo titular e 12 ao voltar ao primeiro.
- [ ] Desmarque todos os avisos e salve. Reative apenas o semanal. Saia manualmente online e reinicie o app. A sequência esperada na agenda é 0 → 12 → 0 e permanece zero após reabrir. Sem acesso à agenda, registre o que conseguiu observar.

## E01 · Conferir destinatário do convite

- [ ] Configure um cliente de e-mail de teste com pasta de rascunhos. Em Contas → Espaços compartilhados, consulte os espaços e crie um espaço de teste sem vínculos.
- [ ] Informe o e-mail confirmado do segundo titular fictício e toque em Criar convite por 7 dias. Confira na segunda sessão que o convite interno apareceu.
- [ ] Toque em Abrir convite no e-mail. Confira destinatário, assunto e espaço. Cancele sem enviar e descarte o rascunho.
- [ ] Revogue o convite e remova apenas o espaço criado neste teste. Se o compositor não abrir por falta de conta configurada, marque Bloqueado.

## N06 · Push remoto — depende de homologação

Este APK foi gerado com as duas variáveis públicas do Supabase. A opção Remoto depende também de EXPO_PUBLIC_EAS_PROJECT_ID. Se ela não aparecer, registre Bloqueado nesta build. Não habilite serviços nem faça envios sem autorização.

- [ ] Confirme a opção Remoto, FCM, serviço de envio ativo em homologação e autorização de envio ao dispositivo de teste. Se faltar qualquer requisito, pare este caso.
- [ ] Somente no ambiente autorizado, selecione Remoto, salve e repita N02 com internet. Confirme uma única entrega e o destino correto após autenticação.
- [ ] Desative o alerta remoto online antes de outra ocorrência e confirme o cancelamento. Registre separadamente o resultado remoto.

## Complemento D03 · Virada do dia

Fora dos dez casos. Não altere a hora do aparelho.

- [ ] Perto das 23h, registre uma despesa fictícia e anote a data. Após meia-noite, confira a data original no Extrato, no Dashboard e na exportação.
- [ ] Abra um novo lançamento e confirme que a data sugerida já corresponde ao novo dia.

## Registro da rodada

Anote por código o resultado (Aprovado, Falhou, Bloqueado ou Pendente), o horário, o esperado e o observado. Use evidências sem dados pessoais. Uma configuração ativa não comprova entrega. Uma contagem não medida fica pendente.

Suspenda o aceite se aparecer saldo sem autenticação, houver perda ou duplicação de registros ou divergência de caixa. Preserve as evidências e a fila. Ao terminar, restaure as configurações temporárias, remova apenas os lançamentos fictícios desta rodada e saia da conta.
