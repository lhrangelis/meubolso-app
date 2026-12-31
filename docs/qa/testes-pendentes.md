# MeuBolso · Testes pendentes

[Documentação](../README.md) · [Build Android](build-android.md) · [Open Finance](../integracoes/pluggy-supabase.md) · [Roteiro anterior](historico/fase-5.13-testes-pendentes.md)

**Referência em 27/12/2026** · Integração da `open-finance` na `main` · Android 1.0.0 (4), perfil `qa`. Ainda não há aceite físico desta versão. Consulte o [roteiro por ambiente e prioridade](roteiro.md).

Comece por **P01 a P04**. Para cada caixa, registre aparelho, versão, horário, resultado e divergência na tabela final. Marque a caixa apenas com o resultado esperado observado. Se faltar equipamento, autorização ou um evento real, registre a dependência e deixe a caixa aberta.

## O que já foi verificado

| Evidência disponível | Limite da evidência |
| --- | --- |
| 96 testes automatizados, TypeScript e lint passaram. | A suíte simula serviços e usa PostgreSQL em memória. |
| O login Google na web preservou os dados do cadastro anterior com o mesmo e-mail. | Falta validar a troca de titular e o retorno ao APK. |
| Na web, o sino respondeu às preferências e o filtro exibiu os avisos bancários. | O navegador não valida notificações com o Android fechado. |
| O Santander foi desvinculado mantendo o histórico e reconectado. Os mesmos oito registros permaneceram, sem duplicações. | A consulta não trouxe movimento novo. O ensaio de zero a oito e a repetição com oito usaram dados salvos em transação revertida. |
| Firebase, FCM V1, agendamento e função de envio configurados. O teste com fila vazia aceitou o primeiro uso da autorização e recusou a repetição. | O APK contém a configuração Android. Falta cadastrar o aparelho, enviar e observar a entrega. |

**Ambientes.** Use dados fictícios e contas descartáveis para testes de escrita. O painel de gestão da Pluggy em Contas exige desenvolvimento (`__DEV__`), sessão pessoal autorizada e valores visíveis. Use a prévia web ou a build de desenvolvimento para o painel e o APK de QA para notificações sem Metro. A demonstração não acessa bancos. Não faça transferências reais, não revogue consentimentos pessoais e não apague o histórico para produzir evidência.

## 1. Primeiro teste no Android

- [x] **P01 · Instalação.** Confira a fila local vazia antes de atualizar. Instale a [build QA 4](https://expo.dev/accounts/lhrangelis/projects/financas/builds/f5fc7ee3-7769-4139-8e94-9e03315492b2). Abra sem Metro, entre e confira versão, saldo e tema. Se foi instalação limpa, registre que não testou preservação de preferências.
- [x] **P02 · Cadastro.** Abra **Início → Sino → Preferências → Lembretes agendados → Configurar alertas**. Escolha **Remoto**, habilite **Avisos do Open Finance**, salve e permita notificações. Confira confirmação e preferências após reabrir. O operador deve confirmar o cadastro do dispositivo sem copiar o token.
- [x] **P03 · Entrega com o app fechado.** Toque uma vez em **Testar push após salvar**. Volte à tela inicial do Android, retire o app dos recentes e bloqueie a tela. Evite **Sair** e **Forçar parada**. Aguarde até dois minutos e anote o atraso. Espere um aviso de teste, sem valores, banco ou lançamento criado.
- [x] **P04 · Toque e privacidade.** Toque no aviso com o celular bloqueado. Cancele a autenticação, confirme que o conteúdo continua protegido e depois desbloqueie. Verifique o retorno ao Início uma única vez. Repita em primeiro plano e segundo plano.
- [ ] **P05 · Diagnóstico.** Confira fila, última execução de `meubolso-push`, retorno do Expo e, depois de 15 minutos, resultado em `financas.push_receipts`. Registre somente horário e status. Um recibo positivo não comprova exibição na tela. Em ambiente isolado, simule indisponibilidade, token inválido e lote com respostas mistas. Confira tentativas, descarte de dispositivos inválidos e ausência de reenvio aos destinatários aceitos.
- [ ] **P06 · Cancelamento.** Desative o envio bancário mantendo um lembrete remoto. Confira que o lembrete continua. Desative tudo, salve e verifique a fila. Depois reative e teste **Sair** online. Troque de usuário e confirme que o anterior não recebe novos avisos nesse aparelho. Repita com falha de rede ao sair e confira a orientação de recuperação.
- [ ] **P07 · Permissões.** No Android 13 ou superior, negue o primeiro pedido, conceda nas configurações e salve novamente. Teste bloqueio global, canal Finanças silenciado e economia de bateria. Registre fabricante e versão.
- [ ] **P08 · Inatividade.** Após minimizar e após cinco minutos sem interação, confira que o bloqueio protege a conta e preserva os avisos. Repita com e sem biometria. Se houver ADB, compare a contagem de alarmes antes e depois conforme [A03](historico/rodada-04-reteste-android.md).

## 2. Central, calendário e regras financeiras

- [ ] **N01 · Contador.** Gere avisos de tipos diferentes. Confira ordenação, data, conta, não lidos, leitura individual, leitura em lote, **Ver mais avisos** e persistência após reiniciar. Ocultar valores deve esconder os detalhes e o contador.
- [ ] **N02 · Preferências.** Desative e reative cada tipo. Confira o efeito no sino, a persistência por usuário e dispositivo e a separação entre demonstração e conta pessoal. O filtro de Open Finance deve marcar apenas avisos bancários quando ativo.
- [ ] **N03 · Pix e despesas.** Compare receita identificada como Pix, receita comum, despesa efetivada, cartão, despesa pendente e transferência própria já unida. Confira que itens futuros e a transferência unida não geram falsos avisos. Atualize duas vezes para verificar duplicação.
- [ ] **N04 · Orçamento.** Use teto fictício de R$ 100. Passe por R$ 79,99, R$ 80, R$ 99,99 e R$ 100. Espere um único marco vigente por categoria. Teste redução, estorno, troca de mês e cada opção desligada isoladamente.
- [ ] **N05 · Saldo baixo.** Defina R$ 100. Teste acima, igual e abaixo do limite consolidado, recuperação e nova queda. Confira zero, centavos, valor inválido e edição do limite.
- [ ] **N06 · Meta e assinatura.** Alcance uma meta, arquive-a e confira a central. Compare duas cobranças consecutivas da mesma assinatura, uma com aumento. Repita com preço igual, outra conta, outro cartão e compra parcelada. Confira que o aumento aparece só na série elegível.
- [ ] **N07 · Virada de mês.** Compare o resumo com receitas e despesas do mês anterior, incluindo cartão, pendências e transferências. Confira mês vazio, dezembro para janeiro e a data de uma compra registrada antes das 23h e consultada depois da meia-noite no Extrato, Dashboard e CSV.
- [ ] **N08 · Avisos locais.** Habilite os avisos financeiros do celular. Confirme que o histórico já carregado não dispara em massa. Gere um novo evento, atualize e reabra. Espere uma entrega sem dados financeiros. Esses eventos dependem da atualização do app.
- [ ] **N09 · Calendário.** Teste em dias reais, às 9h locais, nos modos Local e Remoto separadamente. Conta vence amanhã → edição da despesa. Fechamento e vencimento de fatura → Contas. Segunda-feira → Dashboard semanal. Confira uma entrega por ciclo, cancelamento após pagamento ou edição e renovação da agenda ao reabrir.

## 3. Open Finance

Registre cada instituição separadamente. Compare Mercado Pago, Nubank e Santander sem expor saldos. Para o primeiro vínculo use outra conta elegível e autorizada, sem registros prévios.

- [ ] **OF01 · Primeira importação real.** Autorize no Passport pelo link ou QR Code. Confira cancelamento, item inválido e banco já cadastrado. Em uma conta nova use **Vincular e sincronizar**. Compare os movimentos efetivados disponíveis nos últimos 90 dias, abertura, saldo final e agenda ativa. Não faça conciliação manual. Repita a consulta e confira os mesmos IDs.
- [ ] **OF02 · Casos iniciais.** Teste extrato vazio, conta local já preenchida, divergência de saldo e perda de rede durante a primeira carga. Verifique recuperação pela fila, ausência de escrita parcial e preservação da abertura de contas existentes.
- [ ] **OF03 · Coleta espontânea.** Aguarde uma movimentação natural sem forçar atualização. Registre separadamente efetivação, disponibilidade na Pluggy, webhook quando houver, execução, importação e aviso. Confira também o processamento periódico sem webhook. A verificação da fila a cada minuto não define a frequência de coleta do banco.
- [ ] **OF04 · Resultado por banco.** Confira uma única entrada ou saída, categoria e saldo após atualizar o app. Repita com dois movimentos de mesmo valor e IDs diferentes. Pause uma agenda e confira as outras. Reative e valide que consultas sem novidades não geram aviso.
- [ ] **OF05 · Push bancário.** Com o app fechado e uma importação automática nova, confira uma notificação genérica e o acesso à central filtrada após autenticação. Uma importação manual deve aparecer só na central. Verifique quantidade, horário, leitura e atualização de saldos.
- [ ] **OF06 · Revisão.** Simule registro manual semelhante, movimento alterado ou ausente, fatura, estorno e página incompleta. Confira revisão ou reagendamento sem gravação parcial. Cancele uma prévia, experimente outra expirada ou com revisão concorrente e só confirme uma prévia válida de QA.
- [ ] **OF07 · Transferências próprias.** Confira as duas pontas, cancele a sugestão e depois una o par correto em QA. Os saldos se mantêm e os totais de receitas e despesas deixam de incluir a transferência. Desfaça e confirme as duas linhas.
- [ ] **OF08 · Regras e proteção.** Crie, altere e exclua regra de categoria em uma conta. Confira prioridade, efeito na próxima ocorrência e isolamento das demais. Verifique que os campos bancários importados estão protegidos e que editar descrição, categoria ou tags não muda o saldo.
- [ ] **OF09 · Consentimento e falhas.** Em QA, confira vencimento em até sete dias, renovação, acesso expirado, falha de consulta, recuperação, agrupamento de avisos repetidos e substituição de revisão antiga por importação concluída.
- [ ] **OF10 · Reconexão com novidades.** Preserve o histórico e reconecte quando existir um novo movimento. Espere importar apenas o novo. Em conta descartável separada, valide a opção de apagar importações, as regras afetadas, a preservação da outra ponta de transferências e dos lançamentos manuais.

## 4. Acesso, dados e regressão

- [ ] **A01 · Login.** Confira a tela MeuBolso na abertura com e sem sessão, entrada por senha e Google, conta já cadastrada e escolha de outra conta. Teste cancelamento, pop-up bloqueado na web, retorno ao Android, interrupção e falha de rede. Espere dados do titular correto e saída do carregamento em caso de erro.
- [ ] **A02 · Recuperação.** Cadastre e confirme um e-mail de QA, recupere a senha pelo link na web e confirme rejeição da senha anterior, entrada com a nova e preservação dos dados.
- [ ] **A03 · Privacidade.** Troque de usuário e percorra abas, gráficos, formulários, central, fila e vínculos. Confira que a sessão anterior não deixa dados visíveis. Teste cancelamento da biometria, reinício e seletor de documentos com bloqueio ativo.
- [ ] **A04 · Uso offline.** Em conta de QA, crie uma despesa de R$ 45, altere para R$ 50 e crie e exclua outra de R$ 20 offline. Feche e reabra sem rede, confira a fila e reconecte. Deve restar uma única despesa de R$ 50. Interrompa também uma gravação em curso e confira o Extrato antes de repetir.
- [ ] **A05 · Concorrência.** Edite a mesma despesa em dois aparelhos, um offline e outro online. Reconecte, verifique conflito explícito e escolha a versão do servidor. Confira fila vazia e o mesmo registro nos dois.
- [ ] **R01 · Fluxo financeiro.** Em cenário fictício com R$ 1.000 e segunda conta zerada, gaste R$ 45 e transfira R$ 100. Espere R$ 855 e R$ 100, consolidado de R$ 955 e só R$ 45 de despesa. Confira filtros, tags, orçamento, simulação sem gravação e relatórios.
- [ ] **R02 · Cartões e arquivos.** Revise parcelas com arredondamento, fechamento, pagamento parcial, antecipação, estorno, recorrências e virada de mês. Importe CSV e OFX fictícios duas vezes, confira duplicatas, exporte CSV e PDF e cancele o compartilhamento sem perder o formulário.
- [ ] **R03 · Compartilhamento.** Use dois usuários de QA. Confira destinatário no compositor de e-mail sem enviar mensagem real, aceite do convite, visibilidade limitada aos recursos escolhidos, remoção de acesso e isolamento do extrato.
- [ ] **R04 · Interface.** Confira logos das 15 instituições e a opção Outra, troca de tema, fontes grandes, tela estreita, leitor de tela, rolagem, teclado, botão Voltar e áreas seguras. Repita no Android e na web. Na prévia web de 390 × 844, o último “o” de **Demonstração** ficou sozinho na segunda linha do Início. Confira também em 412 × 892.
- [ ] **R05 · iPhone físico.** Em build própria, repita acesso, Face ID, inatividade, fila offline, arquivos, compartilhamento e avisos locais com tela bloqueada. O push iOS depende de configuração APNs e validação separada.
- [ ] **R06 · Ambiente novo.** Em clone limpo, execute a demonstração sem credenciais. Em homologação isolada, confira migrações, URLs dos agendamentos, isolamento por usuário, publicação das funções, cópia de segurança e restauração. Não execute contra dados pessoais.

## 5. Adiados para a próxima build do Android

**Adiado em 29/12/2026 pelo titular, sem prazo.** O APK 4 não contém a correção de cadastro e recuperação de senha. As Redirect URLs do Supabase já foram ajustadas, segundo o titular.

**Ordem ao retomar** · O APK 5, gerado neste computador em 31/12/2026, já contém essa correção. P01 a P04 estão concluídos. Siga com os casos abaixo. Use uma conta de QA.

- [ ] **S01 · Cadastro pelo celular.** Crie uma conta e abra no mesmo aparelho o link de confirmação recebido por e-mail. Espere o retorno ao app, sem depender do PC, e a mensagem de e-mail confirmado.
- [ ] **S02 · Recuperação pelo celular.** Peça a recuperação e abra o link no mesmo aparelho, com o app fechado e depois, com um novo pedido, em segundo plano. Defina a nova senha. Espere a rejeição da anterior, a entrada com a nova e os dados preservados.
- [ ] **S03 · Link repetido ou expirado.** Abra de novo um link já usado e, em outro pedido, um link vencido. Espere um aviso claro, sem liberar a troca de senha, e a possibilidade de pedir outro link.
- [ ] **S04 · Login Google na nova build.** Entre com o Google, cancele uma tentativa e repita. Parte desse código mudou junto com a correção.
- [x] **S05 · Novo destino do push.** Somente depois de P01 a P04, aplique `20261229120000_push_destino.sql` e cadastre a URL em `financas.push_target` na mesma sessão, conforme o [guia](../configuracao.md). Sem a URL, os envios falham. Repita P03 em seguida. **Concluído em 31/12/2026.**

- [ ] **S06 · Exclusão de conta.** A migração `20261229150000_excluir_conta.sql` já está aplicada no Supabase. Use somente contas descartáveis, uma com senha e outra só com Google. Confira cancelamento, senha errada e escolha de outra conta Google. Repita o Google em aparelho sem biometria, porque o app não deve sair da conta ao abrir o navegador. Após excluir, espere a volta ao acesso, a recusa do login anterior e a ausência de avisos. Confirme que outra conta de QA continua intacta.

### Melhorias pedidas durante os testes

- [x] **Interruptores nos lembretes.** Em **Lembretes agendados → Configurar alertas**, trocar os símbolos ○ e ✓ por interruptores iguais aos do cartão **Finanças**, nos quatro lembretes e em **Avisos do Open Finance**. O arquivo é `src/features/notifications/alerts.native.tsx`. Pedido do titular em 31/12/2026. **Conferido no APK 5 em 31/12/2026, segundo o titular.**
- [x] **Ícone do aviso.** No Android, o ícone aparece como um círculo cinza porque o plugin `expo-notifications` está sem `icon` no `app.json`. Observado no P03 em 31/12/2026. **Corrigido** com `assets/brand-notification.png` e a cor da marca. Conferido no APK 5 em 31/12/2026, segundo o titular.
- [x] **Digital não aceita no Android 9 e 10.** No Moto G6 Plus, a digital desbloqueia o celular, mas o app se comporta como se não houvesse biometria. Ao minimizar, encerra a sessão com "O desbloqueio biométrico não está disponível neste aparelho". Ao reabrir, vai para o login sem pedir a digital. O aparelho informa leitor presente, uma digital cadastrada e permissão concedida. A causa está nas dependências do APK: `androidx.biometric` 1.2.0-alpha04 consulta `FingerprintManagerCompat`, que o `androidx.core` 1.18.0 passou a responder sempre como falso. As [notas do AndroidX](https://developer.android.com/jetpack/androidx/releases/core) descrevem a falha até o Android 10 e a correção a partir da 1.20.0-alpha01. O `react-native-reanimated` 4.8.1 pede a 1.18.0, então a próxima build repetiria o problema. Observado em 31/12/2026. **Corrigido** com `plugins/with-androidx-core.js`, que pede a 1.20.0. A digital funcionou no APK 5, no Android 9, segundo o titular. O P04 foi repetido e aprovado. O Android 10 não foi testado.

## Registro da execução

| Caso | Data e hora de Brasília | Versão e aparelho | Resultado | Observado e próxima ação |
| --- | --- | --- | --- | --- |
| P01 | 31/12/2026, horário não anotado | Android 1.0.0 (4), Moto G6 Plus, Android 9 | Aprovado | Instalação limpa. Entrada com e-mail e saldo correto, segundo o titular. A preservação de preferências não foi testada. Seguir para P02. |
| P02 | 31/12/2026, horário não anotado | Android 1.0.0 (4), Moto G6 Plus, Android 9 | Aprovado | Alertas configurados e preferências mantidas, segundo o titular. Supabase conferido às 6h51, só leitura: um dispositivo cadastrado, fila vazia e rotina `meubolso-push` ativa. Seguir para P03. |
| P03 | 31/12/2026, 6h59 a 7h00 | Android 1.0.0 (4), Moto G6 Plus, Android 9 | Aprovado | Aviso genérico recebido em cerca de um minuto, sem valores nem banco, segundo o titular e a captura enviada. Envio registrado no Supabase às 7h00, fila vazia e recibo `ok`, conferido depois. O ícone apareceu como um círculo cinza. Seguir para P04. |
| P04 | 31/12/2026, horário não anotado | Android 1.0.0 (4), Moto G6 Plus, Android 9 | Parcial | Com a tela bloqueada, tocar no aviso e desbloquear com o PIN abriu o app no login, segundo o titular. Com a digital do celular, o app não abriu; a causa não foi apurada. O desbloqueio biométrico do app não funcionou. Faltam primeiro plano, segundo plano e retorno único ao Início. |
| P04 | 31/12/2026, horário não anotado | Android 1.0.0 (5), Moto G6 Plus, Android 9 | Aprovado | A digital do app funcionou, os interruptores foram aprovados e **Avisos do Open Finance** continuou ligado, segundo o titular. O titular informou que o roteiro passou, com tela bloqueada, segundo plano e primeiro plano, sem detalhar cada rodada. Seguir para S05. |
| S05 | 31/12/2026, 11h02 a 15h55 | Supabase e Android 1.0.0 (5), Moto G6 Plus, Android 9 | Aprovado | Migração, URL e registro no histórico aplicados em uma única transação, com a fila vazia. A execução seguinte da rotina `meubolso-push` terminou sem erro, sem aviso a enviar. A tabela não é acessível pelo app. Depois disso, o Supabase registrou envios às 11h26, com recibo `ok`, e às 15h55, com recibo ainda pendente. O aviso chegou ao celular, segundo o titular, sem horário informado. Seguir para S01. |

Use **Aprovado**, **Falhou**, **Parcial** ou **Bloqueado**. Registre uma linha por aparelho e instituição. Não inclua tokens, e-mails, identificadores bancários, capturas pessoais ou credenciais no Git. Guarde evidências privadas em `docs/qa/evidencias/`, ignorada pelo repositório.
