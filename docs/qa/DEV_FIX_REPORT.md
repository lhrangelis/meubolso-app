# MeuBolso · Correções pós-QA

> Atualização posterior em 23/12/2026 — configuração do Supabase e liberação de P03 no ambiente de desenvolvimento (local, `docs/supabase-qa.md`). As pendências abaixo refletem o diagnóstico anterior à configuração.

23/12/2026 · branch `features` · árvore local com alterações anteriores preservadas. Comparação com [QA original](QA_REPORT.md). Sem commit, push, alteração de banco ou envio de documentos a terceiros.

## 1. Resumo executivo

**QA-01 e QA-02 corrigidos e reproduzidos antes e depois no BlueStacks.** R01–R04 prontos para reteste independente. As seis melhorias foram implementadas. Nenhum dos dois defeitos continua bloqueado no ambiente original. A aprovação geral continua pendente de P03, de teste em aparelho físico e da confirmação em builds próprias. A cobertura iOS é parcial. Não repetimos todos os 33 cenários.

O CSV e o OFX somaram R$ 14,44 em quatro registros. O PDF entregue ao gerenciador de mídia contém essas mesmas linhas. Os relatórios por tag, por período e anual passaram na conferência de totais. Há evidências em **MeuBolso-DEV-QA.zip**, entregue separadamente, com seis PDFs, CSV e duas capturas Android de dados fictícios.

## 2. Causas e correções

### QA-01 · R01

**Antes.** Reproduzimos o erro de READ na tela do Extrato. Uma chamada instrumental ao mesmo seletor com cópia ligada mostrou `file:///data/user/0/host.exp.exponent/cache/DocumentPicker/…`. O cache permitido ao projeto era `…/cache/ExperienceData/<projeto>/`. O módulo Android cria a cópia via `context.cacheDir` em DocumentPickerModule.kt. A cópia estava fora do escopo de leitura de File.text no Expo Go. A concessão de permissões gerais do Android não muda a autorização do módulo para esse caminho.

**Experimento controlado.** Com o mesmo provedor Downloads e cópia desligada, recebemos `content://com.android.providers.downloads.documents/document/…`. A leitura direta funcionou no Android 9. A URI identifica um documento autorizado pelo seletor. Reconstruir um caminho local a partir dela perderia esse mecanismo de acesso.

**Mudança.** Em `src/files.tsx`, Android usa o documento original imediatamente, iOS continua solicitando a cópia e Web usa o File do navegador com liberação da URL temporária. Não excluímos o documento do provedor. Validamos tamanho declarado ou disponível, UTF-8, formato, referência e duplicatas. O domínio compara conta, dia, descrição normalizada, tipo e centavos dentro do arquivo e no extrato. A confirmação revalida contra o estado disponível. A exportação aguarda a escrita assíncrona antes de compartilhar e preserva o BOM. Nenhuma permissão adicionada.

**Depois.** Cancelar a seleção ou a prévia não gravou linhas. O teste de prévia cancelada usou a base inicial de 66 lançamentos. Na base zerada de lançamentos, dois acionamentos de confirmação do CSV resultaram em apenas duas linhas e saldo de R$ 1.011,11. O OFX levou o saldo a R$ 1.014,44. Repetir CSV mostrou zero novos e duas duplicatas. PowerShell Import-Csv abriu o arquivo exportado do cache Android e confirmou datas de 19 a 22/12/2026, Crédito +7,89, Pão −4,56, Café −12,34 e Bônus +23,45.

**Riscos.** Repetir com provedores em nuvem, tamanho desconhecido e arquivos grandes. O limite de 2 MB depende dos metadados disponíveis antes da leitura. Transações legítimas idênticas no mesmo dia continuam sujeitas ao critério de possível duplicata. A trava local não garante exclusão mútua entre dispositivos.

### QA-02 · R02, R03 e R04

**Antes.** A chamada instrumental ao fluxo original printToFileAsync → shareAsync retornou um PDF de uma página, base64 iniciado em `JVBERi`, no caminho `…/cache/Print/…`. O compartilhamento direto falhou com `Not allowed to read file under given URL`. No código Android instalado, FileUtils.kt usa o cache do contexto e SharingModule.kt exige file:// e consulta getPathPermissions antes de construir o Intent. O limite comum com QA-01 é a diferença entre o cache do host e o cache isolado. A geração funcionou. Não há evidência de que os avisos de AndroidX ou GL tenham causado a recusa.

**Mudança.** `src/reports.tsx` e `src/transfers.ts` pedem base64 no Android, validam páginas e assinatura, gravam os bytes em Paths.cache/meubolso-exports e conferem existência e tamanho antes do envio. No iOS a cópia usa a URI nativa. A Web conserva a impressão em iframe. `src/domain/ledger.ts` inclui categoria por linha, evita quebra interna de linhas, omite tabelas vazias e identifica períodos sem lançamentos.

**Ciclo de vida.** Originais de impressão no escopo do app são removidos após a preparação. O original de Print fora desse escopo continua sob gestão do host Expo Go. Falha de envio remove a cópia. Após retorno normal ou cancelamento, a cópia de PDF/CSV expira em uma hora para permitir leitura tardia. A próxima exportação também varre sobras vencidas no diretório próprio. O sistema pode suspender temporizadores ou limpar cache antes. O teste automatizado avançou o relógio, sem espera física de uma hora. Base64 consome memória adicional em relatórios grandes.

**Depois.** O Android abriu ChooserActivity. Voltar liberou a interface. Na repetição após os patches, “Salvar no gerenciador” entregou o PDF a outro aplicativo. ADB recuperou o arquivo salvo em DCIM e PyMuPDF o abriu no PC com receitas de R$ 31,34, despesas de R$ 16,90 e resultado de R$ 14,44. O BlueStacks informou ausência de leitor local. Os demais PDFs foram lidos diretamente das cópias de compartilhamento do app.

| Origem | Conferência de conteúdo |
|---|---|
| Extrato com #Ação | Café e Bônus, sem Controle de R$ 5. Resultado R$ 11,11 |
| Dashboard, dezembro | R$ 23,45 − R$ 17,34 = R$ 6,11 |
| Novembro vazio e repetição com Extrato vazio | Totais zero, indicação de período sem lançamentos. O ZIP contém a segunda amostra |
| Período personalizado 01/01–31/12/2026 | 55 linhas, incluindo 52 semanais. Resultado −R$ 45,89. Três páginas renderizadas e inspecionadas sem cortes ou sobreposição |
| Anual 2025 | Itaú R$ 900, despesas R$ 100, patrimônio R$ 1.000 de janeiro a novembro e R$ 900 em dezembro. Saída de R$ 50 em janeiro de 2026 excluída |

## 3. Respostas ao QA

### DÚVIDA-01 · Fechamento antecipado

A recusa é explícita no código. A intenção comercial ainda precisa de confirmação. Em `invoiceDate`, o mês avança quando o dia é maior que o corte e avança mais um mês quando o vencimento é anterior ou igual ao corte. `schedule` determina a fatura de cada ocorrência. Se há lançamento fechado do mesmo cartão e vencimento, a série inteira é bloqueada. A quitação por si só não é o teste desse bloqueio. Fechamento dia 25 e vencimento dia 5 associam 23/12 e 25/12 à fatura de 05/01. A partir de 26/12 a compra vai para 05/02, se livre.

**Decisão de produto pendente.** Recomendo manter a recusa explícita por padrão. Se a instituição aceitar compras no ciclo seguinte após fechamento antecipado, oferecer confirmação explícita com vencimentos previstos, conservar a data real e armazenar a competência escolhida. Remanejar automaticamente pode mudar projeções, agrupar parcelas no mesmo vencimento e dificultar estornos, conciliação e auditoria. Não reabrimos nem alteramos faturas. Para séries, a mensagem aponta o vencimento bloqueado sem prometer uma data válida para todas as parcelas.

### DÚVIDA-02 · Consumo e ritmo

Sim, são independentes. `threshold` seleciona o maior marco alcançado entre 80, 90 e 100%, fixos e sem configuração na interface. O consumo considera os lançamentos do mês. `pace` usa lançamentos até agora e compara o percentual gasto com dia do mês ÷ dias do mês × 100 mais a margem de 5, 10 ou 15 pontos. A margem é estado local da tela. Com 84% no dia 23/31, 15 pontos retiram o ritmo e mantêm consumo. Cinco pontos projetam o dia 28. O aviso de consumo agora informa o percentual real ou o excesso monetário. O ritmo tem texto e cor próprios e não repete o aviso quando o consumo realizado já atingiu 100%. Avisos ocultos com valores ocultos. Preferências de notificações permanecem intactas. Se houver push desses marcos no futuro, recomendo uma notificação por categoria, mês e marco, priorizando excesso.

### DÚVIDA-03 · Déficit

Em centavos, `livre = saldo consolidado − reservas vinculadas a contas em metas ativas − despesas pendentes sem cartão − saldos pendentes de cartão`. Entram todas as despesas pendentes. O horizonte é a próxima receita recorrente pendente futura que não seja parcelamento, ou o início do próximo mês. Dias = diferença entre datas locais à meia-noite dividida por 86.400.000, arredondada e limitada a pelo menos um. Diário = máximo entre zero e a parte inteira inferior de livre ÷ dias.

A projeção de caixa de seis meses acumula o caixa e aplica pendências no mês do vencimento, trazendo atrasadas para o mês atual. Um saldo negativo passa ao mês seguinte. O déficit diário não é lançado como nova dívida e as reservas de metas não são débitos automáticos nessa projeção. Na baixa parcial, `cashEntries` registra a saída e `outstanding` desconta o valor já aplicado e os créditos do saldo pendente. Não há dupla dedução nesse fluxo normal. Exemplo de R$ 50 pagos reduz simultaneamente caixa e dívida em R$ 50. A apresentação mudou sem alterar a fórmula.

### DÚVIDA-04 · SDK e ambientes

A integração pressupunha que todos os caches nativos eram legíveis no mesmo escopo. Essa suposição falhou no Expo Go 58.0.7 testado. Não demonstramos falha geral do SDK, de todo Android 9 ou do BlueStacks. Não foi preciso development build para resolver ou reproduzir no emulador. Em app próprio, o cache tende a pertencer ao aplicativo, mas a equivalência entre ambientes exige teste. Manter a correção e repetir em Android físico e iOS. Para teste próprio, configurar expo-dev-client e perfil development em ambiente autorizado, executar `npx eas-cli@latest build --profile development --platform android`, instalar a build e usar `npx expo start --dev-client`. Repetir para iOS. Não foi iniciada build em nuvem.

Referências oficiais do [SDK 58](https://docs.expo.dev/versions/v58.0.0/), [DocumentPicker](https://docs.expo.dev/versions/v58.0.0/sdk/document-picker/), [FileSystem](https://docs.expo.dev/versions/v58.0.0/sdk/filesystem/), [Print](https://docs.expo.dev/versions/v58.0.0/sdk/print/), [Sharing](https://docs.expo.dev/versions/v58.0.0/sdk/sharing/) e [development builds](https://docs.expo.dev/develop/development-builds/introduction/). A recomendação geral do seletor é copiar para leitura imediata. A escolha de URI direta é específica ao Android e foi verificada com Downloads. A comparação dos caminhos e a falha de isolamento são evidências locais.

### DÚVIDA-05 · P03 bloqueado

O projeto apontado pela configuração local tem **3 de 6 migrações registradas** no histórico remoto. Presentes financas_initial, categorias_pessoais e referencia_e_planejamento. Não constam 20261222042408_evolucao, 20261222175243_fluxo_local e 20261222180123_espacos_alertas. Histórico não exclui alterações manuais. Nenhuma branch remota listada nem segundo projeto identificável do MeuBolso no acesso disponível. Não foi possível classificar esse destino como homologação ou produção nem assegurar separação.

Consulta agregada encontrou só uma conta não excluída com e-mail confirmado. Não há duas confirmadas nem garantia de que a existente seja de teste. Android e navegador isolado podem funcionar como clientes distintos, com atualização manual. Não validamos duas sessões autenticadas ou política remota de sessão única. Faltam destino de homologação identificado, conferência e aplicação autorizada das migrações faltantes, duas contas A/B de teste confirmadas e sessões independentes. Verificar A em dois clientes para sincronização e A/B para isolamento, inclusive offline, conflito, retorno e logout. Não usar conta real. Nenhuma escrita remota.

## 4. Matriz de correções

Arquivos relativos a src. Cobertura automatizada em tests/ledger.test.mjs na raiz.

| ID | Descrição | Status | Arquivos alterados | Teste realizado | Pronto para QA |
|---|---|---|---|---|---|
| QA-01 | CSV/OFX | Corrigido no ambiente | files.tsx, domain/ledger.ts, transfers.ts | Android, Chrome e leitor CSV | Sim |
| QA-02 | PDF | Corrigido no ambiente | reports.tsx, transfers.ts, domain/ledger.ts | Android, entrega ao gerenciador e leitura no PC | Sim |
| MEL-01 | Erros em português | Implementada | domain/transfers.ts, files.tsx, reports.tsx | Falhas simuladas, vazio e inválido no Chrome | Sim |
| MEL-02 | Pagamento, estorno e desconto | Implementada | credit.tsx, domain/ledger.ts | R$ 41 contra R$ 40 no Android, limites em testes | Sim |
| MEL-03 | Fatura fechada | Implementada | app/despesa.tsx, domain/ledger.ts | Regra e mensagem automatizadas | Sim |
| MEL-04 | Alertas distintos | Implementada | app/index.tsx, scenarios.tsx, domain/ledger.ts | Android 84%, margens 5 e 15, excesso em teste | Sim |
| MEL-05 | Déficit | Implementada | scenarios.tsx, domain/ledger.ts | Android R$ 100 de déficit e zero diário, três estados em testes | Sim |
| MEL-06 | Progresso, trava e recuperação | Implementada | shared.tsx, files.tsx, reports.tsx, transfers.ts, domain/transfers.ts | Dupla confirmação, retorno e cancelamento, teste de exclusão mútua | Sim |

## 5. Verificações

- `npx expo lint` e `npx tsc --noEmit` passaram sem erros após corrigir a chamada de data no evento e um import ocioso.
- `npm test` passou em 43/43, anteriormente 37. Aviso do Node sobre inferência de módulos TypeScript. Os testes isolados simulam falhas e cancelamento. A integração nativa foi exercitada ao vivo, fora do npm test.
- `npx expo-doctor` passou em 20/20. Inicialmente 19/20. Conferimos `expo install --check`, o mapa bundledNativeModules e o [changelog de compartilhamento](https://github.com/expo/expo/pull/51646). A alteração do módulo é de recebimento. As correções funcionaram antes da atualização. Atualizamos package.json e package-lock.json via expo install apenas para patches compatíveis de expo 58.1.5, expo-linking 58.0.18, expo-router 58.1.2 e expo-sharing 58.0.25. npm informou sete alertas de dependências, cinco moderados e dois altos. Triagem separada recomendada, sem aplicar fix forçado.
- Android 9, BlueStacks Pie64, SM-G998B emulado, ADB emulator-5554, Expo Go 58.0.7 e Metro 8081. Usamos o protocolo do React Native DevTools para ler a árvore, acionar controles e preparar dados de demonstração, além de toques ADB, captura visual, Logcat e seletor real. Isso não mede todas as áreas de toque. Houve rejeição de segunda seleção concorrente em sondagem direta anterior à trava. Sem falha fatal observada nos fluxos finais. Após atualizar pacotes, repetimos seleção, cancelamento, importação dupla, CSV, PDF do extrato, destino externo e período vazio. R02–R04 detalhados foram conferidos antes dos patches. A demonstração foi reiniciada e encerrada, e entradas e cópia salva de teste removidas do emulador.
- Chrome em janela de 390 × 844 com Playwright local passou para vazio, inválido, CSV e OFX, download com cinco linhas incluindo cabeçalho e impressão com acento e resultado de R$ 14,44 no iframe. Não houve confirmação de impressão física. `npx expo export --platform ios` gerou bundle Hermes. Nenhuma execução em iPhone, aparelho Android físico ou build própria.

## 6. Roteiro de reteste independente

1. Iniciar Metro com `npx expo start`, abrir Expo Go 58 pela LAN, usar demonstração com R$ 1.000 e valores visíveis. Copiar os dois exemplos de [PROMPT_DEV_QA.md](PROMPT_DEV_QA.md) para Downloads em UTF-8. Usar dezembro de 2026 no Extrato. Repetir em tema escuro e fonte 130%.
2. R01. Voltar do seletor, cancelar prévia, abrir vazio, inválido e maior que 2 MB. Conferir recuperação dos botões. Confirmar CSV duas vezes rapidamente e importar OFX. Conferir quatro linhas, saldo e reimportação como descrito na seção 2. Exportar e abrir em leitor externo. Testar conta com referência posterior e provedor remoto sem conexão.
3. R02–R03. Reiniciar e usar apenas Café e Bônus com #Ação, mais Controle sem tag de R$ 5. Comparar filtro, mês e mês vazio. Adicionar despesa semanal de R$ 1 em 52 ocorrências desde 01/01/2026. Imprimir ano inteiro e comparar com a seção 2. Testar títulos longos e caracteres especiais. Cancelar, repetir envio, abrir em leitor Android, verificar retorno e limpeza após uma hora e nova exportação.
4. R04–R05. Reiniciar com Itaú de R$ 1.000 em 01/01/2025, gastar R$ 100 em 31/12/2025 e R$ 50 em 01/01/2026. Conferir 2025, depois consolidado parcial e múltiplas contas.
5. C01–C07. Cartão de R$ 1.000, corte 25 e vencimento 5. Repetir parcelas, fechamento, baixa parcial e estorno. Conferir máximo de R$ 40, tentativa de R$ 41, zero e desconto excessivo. Fechar e quitar, tentar compra em 23/12 e em 26/12. Conferir aviso, vencimentos, limite e histórico sem remanejamento.
6. I01–I04 e D06. Testar saldo livre positivo, zero e −R$ 100 após baixa parcial. Para reproduzir 74% usar dia 23 de mês com 31 dias. Gastar R$ 84 e depois R$ 105 no orçamento de R$ 100, alternar margens, ocultar valores e conferir alertas. Verificar filtros, categorias, tags e simulação na regressão geral.
7. Repetir em Android físico, build própria e iOS. Liberar P03 apenas com os pré-requisitos da seção 3. Registrar separadamente falha, sucesso e bloqueio.
