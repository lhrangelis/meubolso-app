# MeuBolso · Terceira rodada independente de QA

Execute os 53 cenários do checklist Android (local, `docs/checklist-android.md`) na árvore local atual da branch features. Leia AGENTS.md, [QA 02](QA_REPORT_02.md), [correções desta rodada](DEV_FIX_REPORT_02.md), acesso de teste (local, `docs/supabase-qa.md`) e perfis de build (local, `docs/build-qa-android.md`). Use [PROMPT_QA.md](PROMPT_QA.md) como referência para os arquivos de entrada, valores e regras da regressão. **Para esta rodada prevalecem os usuários, arquivos de entrega e critérios abaixo.** Não herde aprovações, não altere código e não faça commits, implantações ou escritas administrativas.

## Ambiente e dados

- Confirme **versionCode 2** no dispositivo antes de testar. A versão visível continua 1.0.0. Use o [APK qa da rodada 03](https://expo.dev/accounts/lhrangelis/projects/financas/builds/af45e705-8387-4a43-8341-0730df92b98a) para validar o uso sem Metro. Para inspecionar a agenda e realizar ensaios antecipados, use o [APK development](https://expo.dev/accounts/lhrangelis/projects/financas/builds/6852a85f-2c09-4aa4-b11c-e727f6301882). Registre os resultados de cada perfil separadamente. Ambos usam o mesmo pacote Android. Sincronize os dados antes de substituir um pelo outro.

- No checklist, **substitua o titular A por C em todos os passos**. Use C.xml no Android e na Web e B.xml em outro perfil. A original ficou com histórico quitado e saldo de R$ 720. Não a reinicialize. C e B começaram com R$ 1.000, sem lançamentos, cartões e espaços. Confirme o estado ao entrar, antes de gravar. Não imprima credenciais nem inclua dados de login nas evidências. Use apenas dados fictícios.
- Registre data, fuso, árvore, HEAD, versões, dispositivo, tipo de instalação e build. Confira ADB, Metro e DevTools. Use `npx expo start --go` para Expo Go e `npm run preview` em outro terminal para a Web. O APK qa deve iniciar sem Metro. Se faltar um ambiente, identifique o bloqueio e execute os cenários independentes. Não gere APK, aceite termos, configure uma conta pessoal de e-mail ou envie mensagens durante a rodada.
- Comece em P01–P03. Em seguida faça R01, C06, os alertas e O04. Preserve a ordem das dependências. Faça os testes que exigem base limpa antes de A04 e dos pagamentos irreversíveis. Repita D01–D06, C01–C07, T01–T05, I01–I07, R01–R05, A01–A04, O01–O05, E01–E05 e N01–N06. Registre um estado final por código.

## Prioridades de reteste

1. **QA02-01 / R01 / MEL-06.** Demonstração reiniciada com R$ 1.000. Importe o CSV Café e Bônus do roteiro anterior, também um CSV de 14 despesas distintas de R$ 1 em base reiniciada. Role até a confirmação. Nos dois temas, faça dois toques físicos ou ADB consecutivos no centro atual de Confirmar importação, sem pausa. Não repita cegamente coordenadas antigas. Registre tela antes/depois, geração de PDF, foco do Android, quantidade e saldo. Esperado em cada base, duas linhas e R$ 1.011,11 ou 14 linhas e R$ 986. Nenhum PDF, seletor de compartilhamento ou segunda operação. Depois teste PDF por ação explícita. Repita cancelamento, duplicatas, OFX, CSV inválido e exportação.
2. **QA02-02 / N01–N05 / MEL-01.** Compare Expo Go com build própria. Salve conta isolada, fechamento e vencimento isolados, resumo semanal e combinação. Use vencimento de conta daqui a dois dias e duas compras no mesmo ciclo futuro. Verifique permissão, agenda por tipo e horário, um fechamento e um vencimento por ciclo, renovação, persistência ao reabrir e remoção de avisos realmente agendados ao desativar. O canal padrão é esperado no Expo Go. Em Android 8+ com app próprio espere finance. Negue permissão em Android compatível e confira mensagem específica. Não atribua erros locais ao envio remoto.
3. **QA03-NATIVE / toque no aviso.** Após sincronizar e guardar evidências, confirme entrega às 9h locais e toque na notificação real em primeiro plano, segundo plano, após fechamento e com dispositivo bloqueado. Verifique privacidade, autenticação e destino correto (conta → lançamento, cartão → Contas, semanal → Dashboard). No Expo Go 58.0.7 houve encerramento fatal em LauncherActivity.onCreate ao tocar em uma cópia antecipada do alerta. Colete Logcat sanitizado e compare com APK próprio antes de atribuir a causa. Agenda criada não comprova entrega ou toque. Sem tempo para observar a entrega, marque pendência com horário. Não altere o relógio.
4. **QA02-03 / C06 / MEL-02.** Com duas parcelas futuras de R$ 100, tente desconto de R$ 201. A prévia deve mostrar travessão e a confirmação deve recusar sem débito. Corrija para R$ 10 no mesmo formulário. O erro deve desaparecer imediatamente e a prévia mostrar R$ 190. Altere a seleção e repita zero, desconto integral, campo vazio e inválido. Confirme uma única vez e confira caixa, limite e histórico nos dois clientes.
5. **O04.** Use apenas C. Anote saldo S e estado inicial. Introduza perda controlada da primeira resposta de financas_sync após a requisição chegar ao servidor, sem registrar corpo, cabeçalhos ou tokens. Uma despesa de R$ 8 deve aparecer na segunda sessão antes do reenvio enquanto o Android mantém um lote. Restaure o transporte e aguarde a fila ou toque em Sincronizar. Exija exatamente uma saída, saldo S − R$ 8 nos dois clientes e fila vazia. Diferencie simulação no transporte de interrupção física. Se não comprovar o momento da falha, mantenha pendente. Não altere o banco diretamente.
6. **Bloqueios anteriores.** Repita R02–R04 no MJ PDF instalado no BlueStacks e confira todos os documentos. Teste limpeza real após uma hora e nova exportação. E01 exige compositor com identidade de teste. O FairEmail reconhece mailto, mas pode exigir configuração. Se não mostrar o destinatário, registre o bloqueio. Não envie e-mail. A02 e O02 exigem biometria e O02 exige bundle embarcado. N06 depende de EAS, FCM e worker autorizado.

## Encerramento

Execute `npx expo lint`, `npx tsc --noEmit`, `npm test` e `npx expo-doctor`. Registre os resultados reais. A referência de desenvolvimento é 47 testes e 20 verificações do Doctor. Restaure rede, tema, fonte e configurações de teste. Cancele avisos, remova somente os registros temporários desta rodada quando permitido, registre saldos finais e resíduos, encerre sessões. Preserve filas não vinculadas ao teste.

Entregue **docs/qa/QA_REPORT_03.md** e **docs/qa/evidencias/MeuBolso-QA-03.zip**, sem sobrescrever relatórios anteriores. Compare com 39 PASS, 5 FAIL, 8 BLOCKED e 1 PENDING. Inclua tabela dos 53 códigos, status por plataforma e build, esperado, observado, frequência, evidências sanitizadas, prioridades, bloqueios e próximos passos. Falha obrigatória prevalece sobre cobertura parcial. Não aprove com travamento, exposição involuntária, inconsistência financeira, sincronização incorreta ou falha de bloqueio. Indique claramente o que foi demonstrado apenas em Expo Go.

## QA03-BG · Reteste obrigatório em A03 e N04–N05

A versão Android 1 apagava a agenda ao minimizar sem biometria. Na versão 2, o encerramento automático preserva os avisos locais e continua exigindo autenticação. Registre QA03-BG separadamente, sem alterar a contagem dos 53 cenários.

1. Em cada APK, confirme o código de versão, o perfil e o dispositivo. Entre com C, selecione apenas o resumo semanal local e salve. Aguarde a confirmação e conte 12 alarmes. Faça o teste antes de registrar lançamentos.
2. Pressione Home, aguarde pelo menos quatro segundos e conte novamente com o app em segundo plano. Espere 12. Volte ao app. Sem biometria, exija novo login e confira que nenhum dado pessoal está acessível. Entre com C e confirme a seleção semanal e 12 alarmes, sem duplicação. Repita o ciclo. Teste também cinco minutos sem interação.
3. Em development, agende uma cópia antecipada de um aviso semanal pelo DevTools, sem alterar o relógio. Minimize antes do disparo. Verifique a entrega sem valores, toque e autentique C. Espere o Dashboard dos últimos sete dias e 12 avisos regulares restantes. Mantenha a entrega real das 9h como verificação independente.
4. Minimize e entre com B em vez de C, com B sem alertas configurados. Os alarmes de C devem desaparecer. Nenhum aviso de C deve abrir os dados de B. Saia de B e retorne a C. Verifique a renovação da agenda conforme as preferências de C.
5. Desmarque todos os avisos e salve. Confira zero alarmes. Reative o semanal, confirme 12 e use **Sair da conta**. Espere zero. Reabra e autentique C para verificar que a agenda não reaparece. Deixe os alertas desativados e encerre a sessão.
6. Se disponível, repita em aparelho biométrico com bloqueio e desbloqueio. Documente horário, contagens e resultado por etapa sem incluir identificadores de usuários ou credenciais. Registre pendências de entrega, bloqueio ou infraestrutura separadamente.

No BlueStacks usado nesta rodada, execute a contagem em cada etapa. Se a saída do Android variar, confirme os agendamentos também pelo DevTools antes de concluir que estão ausentes.

```powershell
$adb = "C:\Program Files\BlueStacks_nxt\HD-Adb.exe"
& $adb -s emulator-5554 shell dumpsys package com.luisangelis.meubolso | Select-String 'versionCode'
(& $adb -s emulator-5554 shell dumpsys alarm | Select-String 'RTC_WAKEUP.*com.luisangelis.meubolso').Count
```

### Evidência prévia de desenvolvimento

Nos dois APKs de código 2, Home e nova autenticação preservaram 12 avisos, a troca para B removeu os avisos de C e a saída manual zerou a agenda. No qa, o bloqueio de cinco minutos também preservou os 12. A entrega antecipada e o toque foram testados apenas em development. Reproduza os cenários de forma independente e mantenha a entrega das 9h separada.
