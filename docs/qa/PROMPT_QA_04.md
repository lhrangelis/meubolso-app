# MeuBolso · Quarta rodada independente de QA

Execute os 53 cenários do checklist Android (local, `docs/checklist-android.md`) e os controles adicionais abaixo. Leia AGENTS.md, [QA 03](QA_REPORT_03.md), [relatório de desenvolvimento](DEV_FIX_REPORT_03.md), ambiente Supabase (local, `docs/supabase-qa.md`) e builds Android (local, `docs/build-qa-android.md`). O [primeiro roteiro](PROMPT_QA.md) serve de referência para entradas CSV e OFX. Para contas, builds, critérios e entregas, siga este documento.

## Preparação

Use os IDs finais **bc436a99** (qa) e **ec789565** (development). Há duas builds intermediárias com o mesmo código 3 que precedem a correção de uma disputa entre o toque e o bloqueio da sessão. Confira o ID pelo link do EAS ou compare o SHA-256 do arquivo com SHA256.txt no pacote de evidências de desenvolvimento.

1. Registre data e fuso, dispositivo, sistema, resolução, versão, perfil, branch, HEAD e alterações locais. Não modifique código, relógio do dispositivo, banco por via administrativa ou configurações de produção. Não gere novas builds, aceite termos ou envie mensagens. Não registre senhas, identificadores pessoais, tokens, cabeçalhos ou XML de credenciais.
2. Confirme pacote com.luisangelis.meubolso, versão 1.0.0 e **versionCode 3**. Use o [APK qa](https://expo.dev/accounts/lhrangelis/projects/financas/builds/bc436a99-b195-4285-9360-2bff06fc63ec) para testes sem Metro. Para depuração, use o [APK development](https://expo.dev/accounts/lhrangelis/projects/financas/builds/ec789565-3d7d-4c9b-b612-83efedcd8389) com Metro 8082. O segundo tem a marca DEBUGGABLE. Troque por instalação sobre o pacote somente com fila vazia e sessão encerrada. Não apague dados. Finalize com qa instalado.
3. Para comparar, use `npx expo start --go --port 8083` e a Web em outro terminal com `npm run preview`. Registre os ambientes separadamente. Uma prévia ou um teste de domínio não comprova o funcionamento do APK embarcado.
4. **Substitua A por D** em todo o checklist. Use D.xml no Android e na Web, e B.xml em outro perfil. As credenciais protegidas ficam em `%LOCALAPPDATA%\MeuBolso\QA` no computador autorizado. Não use A ou C. Confirme R$ 1.000 em cada conta, sem lançamentos, cartões ou espaços antes de gravar. Em caso de divergência, documente e prossiga com os casos independentes. Preserve históricos liquidados.
5. Comece por P01–P03, QA03-BG e cenários que exigem base limpa. Faça os testes reversíveis antes de pagar faturas. Registre um veredito por código em P01–P03, D01–D06, C01–C07, T01–T05, I01–I07, R01–R05, A01–A04, O01–O05, E01–E05 e N01–N06. Os controles adicionais não aumentam a contagem.

## Quatro investigações prioritárias

### QA03-01 · Data civil e saldo · D03

- Em São Paulo, reproduza 23/12/2026 às 23h50, 30/11 às 22h, 31/12 às 23h30, 01/01/2027 às 00h e 29/02/2028 às 23h59. Use instantes fixos isolados em testes ou DevTools, com restauração imediata. Identifique simulações. No APK qa faça também uma verificação real perto de 23h e após meia-noite quando possível. Repita em Android atual.
- Em demonstração reiniciada com R$ 1.000, registre despesa de R$ 10 sem alterar a data. Espere dia local, efetivada e R$ 990. Reabra, edite para R$ 15 e confira R$ 985, data preservada e linha única. Verifique mês, Extrato, Dashboard, CSV e PDF. Uma data de amanhã deve manter o caixa inalterado. Recuse 31/02 e 29/02 em ano não bissexto.
- Confira a virada de ano no alerta de véspera e 12 segundas futuras antes e depois das 9h de uma segunda-feira. Verifique horário civil local em vez de comparar apenas o texto UTC.

### QA03-02 · Toque em avisos · N01–N05

- Em Expo Go 58.0.7 no BlueStacks Android 9, abra Configurar alertas. Confira aviso de limitação, prévia semanal com 12 itens e ausência de agendamento nativo. Confira zero avisos próprios no módulo de notificações. Não force um disparo pelo host defeituoso. Registre a mitigação e o bloqueio nativo do Expo Go separadamente. Não aprove entregas pela prévia.
- Nos APKs, mantenha o canal finance. Teste conta pendente para daqui a dois dias e duas compras em um mesmo ciclo futuro. Espere 1 alerta de conta, 1 fechamento, 1 vencimento e 12 semanais. Confira a combinação com 15, sem duplicar ao reabrir. Negue e restaure permissão global e acesso ao canal separadamente. No Android 13+ inclua o diálogo inicial.
- Em development, copie um aviso por tipo para poucos segundos à frente, preservando dados e canal. Registre entrega em primeiro plano, após Home, após remoção dos recentes e sob bloqueio seguro. Diferencie remoção dos recentes de parada forçada. Ao tocar, confira privacidade, autenticação e destino. Conta abre o lançamento correto, cartão abre Contas e semanal abre Dashboard com sete dias. **Voltar** na edição de conta deve retornar ao Início se a sessão continuar autenticada. Repita com o botão físico e o da tela, sem menu do desenvolvedor aberto. Teste outra conta no login para impedir acesso cruzado.
- Repita pelo menos três vezes o toque na conta em primeiro plano. No Android 9, tocar no alerta pode disparar o bloqueio e a abertura quase simultaneamente. Se for solicitado login, o destino deve ser aberto uma única vez após a autenticação. Registre qualquer caso que pare no Início antes de abrir o lançamento ou volte para o acesso sem novo bloqueio.
- Valide disparos reais das 9h no APK qa, com aparelho seguro. Registre horário, fuso, estado, versão e Logcat sanitizado. Se não puder aguardar, indique PENDING e as datas previstas. Não confunda agenda criada com entrega.

### QA03-03 · Duplo toque no CSV · R01

Em demonstração com lançamentos, abra Extrato e Importar ou exportar. Capture os limites atuais de Exportar seleção em CSV. Repita três vezes dois toques imediatos no centro, também com o segundo toque 60 pixels abaixo como na rodada 03. Confira apenas um arquivo por ação quando o cache for acessível, seletor Android ainda em foco após três segundos e ausência de envio automático. Cancele, repita com toque único e valide o conteúdo. Teste PDF separadamente. Não selecione um destinatário real.

### QA03-04 · Nova conta Web

Abra Chrome em 390 × 844, capture erros do console e use a demonstração. Em Contas, abra Nova conta, preencha nome e saldo 200, cancele e repita. Confirme que cancelar mantém o saldo e salvar soma exatamente R$ 200. Repita edição e confira controles de arquivamento. Não deve aparecer Unexpected text node nem texto solto dentro de View.

## Regressões obrigatórias

- **QA03-BG**. Em cada APK, C da rodada anterior é substituído por D. Ative apenas o semanal. Conte 12 antes e após Home por quatro segundos, novo login e segundo ciclo. Repita cinco minutos inativo. Sem biometria, exija autenticação e saldo oculto. Ao entrar com B, espere zero. Voltar com D deve renovar 12. Desative, reative e saia manualmente, esperando 0 → 12 → 0. Confira zero após reinício. Em aparelho biométrico teste cancelar e desbloquear.
- **QA02-01**. Use bases reiniciadas separadas, CSV Café e Bônus com duas linhas e CSV de 14 despesas distintas de R$ 1. Faça toque duplo ao confirmar em ambos os temas. Saldos esperados de R$ 1.011,11 e R$ 986. Nenhum PDF involuntário. Repita cancelamento, OFX e duplicatas. Em R02–R05 confira PDFs no leitor e retenção com uma nova exportação após uma hora.
- **C06**. Para duas parcelas futuras de R$ 100, valide a orientação sobre desconto vazio e débito de R$ 200. Informe 201, confirme recusa e prévia com travessão. Corrija para 10, exija remoção imediata do erro e débito previsto de R$ 190. Teste zero, desconto integral e seleção diferente. Confira uma única baixa, saldo, limite e histórico nas duas sessões.
- **O04**. Com D, descarte a primeira resposta de financas_sync após HTTP 200 sem registrar seu conteúdo. Confirme na outra sessão uma saída de R$ 8 antes de reenviar. Restaure o transporte e sincronize. Espere um único débito, revisão sem duplicação e fila vazia. Registre se houve simulação de transporte. Remova a despesa de teste pelo aplicativo.
- **A02, O02, E01, N01 e N06**. Informe bloqueios individualmente. Use aparelho com biometria para A02 e O02 e APK embarcado para O02. E01 depende de identidade de e-mail de homologação. Não envie mensagem. N06 exige FCM, worker e autorização de envio. Não habilite esses serviços durante o teste.

## Conferência e entrega

```powershell
$adb = "C:\Program Files\BlueStacks_nxt\HD-Adb.exe"
& $adb devices
& $adb -s emulator-5554 shell dumpsys package com.luisangelis.meubolso | Select-String 'versionCode|DEBUGGABLE'
(& $adb -s emulator-5554 shell dumpsys alarm | Select-String 'RTC_WAKEUP.*com.luisangelis.meubolso').Count
npx expo lint
npx tsc --noEmit
npm test
npx expo-doctor
```

Confirme o serial antes dos comandos. A referência é de 56 testes e 20 verificações do Doctor. Restaure rede, fonte, tema, permissões e transporte. Remova somente os dados descartáveis desta execução, desligue alertas e encerre sessões. Documente saldos, filas, agendamentos e histórico que precisou permanecer.

Entregue **docs/qa/QA_REPORT_04.md** e **docs/qa/evidencias/MeuBolso-QA-04.zip** com matriz dos 53 casos, evidências sanitizadas e comparação com 43 PASS, 5 FAIL, 5 BLOCKED e 0 PENDING. Separe resultado por ambiente, frequência, esperado, observado, gravidade e passos de reprodução. Registre controles adicionais fora da soma. Não aprove com divergência financeira, duplicação, perda de dados, falha de autenticação ou crash impeditivo. Separe as limitações do host de desenvolvimento dos resultados do APK de distribuição.
