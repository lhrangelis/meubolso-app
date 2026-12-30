# MeuBolso · Testes manuais pendentes após a fase 5.13

> Registro histórico. Para executar os testes na versão atual, use o [checklist consolidado](../testes-pendentes.md). Os passos de ativação, os menus e a frequência da fila mudaram.

Referência da análise em 25/12/2026 · branch `open-finance` · commit `1f8939b`. As caixas indicam cenários sem aceite humano registrado nesta versão. Alguns são retestes de fluxos alterados. Marque apenas após conferir o resultado. Se faltar um pré-requisito, registre **Bloqueado**.

**Por onde começar** — Faça OF01 e OF02 antes de qualquer importação. Se decidir incorporar o histórico do Nubank, avance para OF03 e OF04. Enquanto aguarda a próxima movimentação, faça G01 a G04 e OF05 a OF07. Para observar a automação, siga OF09 antes de abrir outra prévia.

**Já confirmado** — O [aceite Android da fase 5.1](../../../CHANGELOG.md#fase-51) encerrou a rodada anterior. O [QA 04](rodada-04-relatorio.md) já cobriu, entre outros, arquivos, cartões, compartilhamento e conflitos simulados. O titular validou o saldo e a primeira importação de movimentos do Mercado Pago, a melhoria das categorias, a repetição sem duplicatas e depois a importação manual do Pix. Também confirmou o ciclo sem novidades, o teste da assinatura, a gestão da conexão em geral, a tela sem sugestões e a central vazia. Os 91 testes automatizados passaram no commit de referência.

**Preparação** — Use a versão atualizada nos dois dispositivos. O APK antigo da fase 5.1 não cobre Open Finance. Para testes gerais, use demonstração ou usuário de QA com dados fictícios. Para os bancos pessoais, confira a fila vazia e registre os saldos privadamente. Não altere o saldo inicial para forçar uma comparação. Não faça outro Pix para testar.

## 1. App em geral

### Agora ou com a versão Android atualizada

- [ ] **G01 · Recuperar acesso na web.** Em uma conta de QA com e-mail acessível, use **Esqueci a senha**, abra o link no navegador do PC, escolha uma nova senha e entre novamente. A antiga deve falhar, a nova deve funcionar e os registros anteriores devem permanecer.
- [ ] **G02 · Um dia de uso na demonstração.** Comece com R$ 1.000, crie outra conta zerada, gaste R$ 45 e transfira R$ 100 para a segunda conta. Confira R$ 855 e R$ 100 em Contas, R$ 955 no Início e só R$ 45 de despesa no Dashboard. Filtre o Extrato e confira a categoria em Planejar com um limite de R$ 40. Espere excesso de R$ 5. Nenhum aviso pessoal deve aparecer na demonstração.
- [ ] **G03 · Atualizar o Android sem perder preferências.** Em aparelho de QA com fila vazia e build compatível para atualização, confira tema, conta e alerta local antes e depois. Abra Início e Contas com fonte ampliada. Confira rolagem, botões, teclado e retorno pelo Android. Um lembrete local deve continuar chegando uma única vez mesmo com envio remoto desligado. Se a instalação for limpa, registre a preservação das preferências como não verificada.
- [ ] **G04 · Privacidade e troca de sessão.** Oculte os valores, percorra as abas e volte do segundo plano. Cancele a biometria, desbloqueie e troque de usuário online. Nenhum dado do titular anterior deve aparecer em cartões, formulários, avisos ou gráficos. Repita com o app fechado e reaberto.

### Dependem de horário, aparelhos ou serviço

- [ ] **G05 · Dois aparelhos e internet instável.** Com o mesmo usuário de QA, abra uma despesa de R$ 45 nos dois aparelhos. Offline em A, altere para R$ 50. Online em B, altere para R$ 60. Reconecte A. Espere conflito explícito, sem substituição silenciosa. Escolha manter a versão do servidor e atualize ambos. Deve restar uma linha de R$ 60 e fila vazia. Em outro ensaio, interrompa a rede ao salvar uma nova despesa e confira a fila e o extrato antes de repetir. Ao reconectar deve existir uma única gravação.
- [ ] **G06 · Virada real do dia.** Antes da meia-noite, faça uma despesa fictícia. Depois, compare data no Extrato, Dashboard e CSV e abra novo lançamento. O anterior mantém o dia original e o formulário sugere o novo dia. Não altere o relógio do aparelho.
- [ ] **G07 · iPhone físico.** Em build com Face ID, repita G02 e G04. Teste áreas seguras, teclado, bloqueio por inatividade, reabertura offline com fila e reconexão. Abra um PDF de teste, cancele o compartilhamento e teste um lembrete local com o app fechado. Confira uma entrega e o destino após autenticação. Registre separadamente o resultado de cada etapa.
- [ ] **G08 · Push remoto geral, bloqueado por infraestrutura.** Em homologação autorizada com EAS, FCM ou APNs e serviço de envio ativo, siga [N06](rodada-04-reteste-android.md#n06--push-remoto--depende-de-homologação). Verifique entrega única, abertura após autenticação, cancelamento e saída da conta. O aceite anterior dos avisos locais não comprova envio remoto.

## 2. Ecossistema Open Finance

Consulta de leitura no início da rodada. Os números são referências históricas e podem mudar na próxima coleta.

| Instituição | Vínculo | Lançamentos importados | Automação | Evidência |
| --- | --- | ---: | --- | --- |
| Mercado Pago | Ativo | — | Ativa | Evento real recebido. Última execução pediu revisão. O Pix foi importado manualmente depois. |
| Nubank | Ativo | 0 | Sem agenda | Saldo vinculado. Falta validar o histórico e a automação. |

Ambas as centrais estavam sem avisos. Um evento gerado ao atualizar o painel manualmente comprova parte do fluxo. Ainda falta acompanhar uma coleta espontânea até o resultado no app.

### Primeiro, conferir o cenário atual

- [ ] **OF01 · Separação dos bancos.** Em **Contas → Open Finance**, alterne as instituições e confira nomes, saldos e vínculos com o Meu Pluggy. Aguarde pelo menos um minuto entre consultas manuais. Nenhuma conta adicional deve ser criada. Voltar ao Mercado Pago deve mostrar a agenda e o histórico dele.
- [ ] **OF02 · Conciliação do Mercado Pago.** Abra **Conciliação bancária**, confira a diferença e localize a saída do Pix no Extrato. Se as fontes estiverem atualizadas e não houver novidades, espere diferença zero e uma saída. Investigue qualquer divergência antes de importar. A janela móvel de 90 dias pode conter menos registros que o histórico completo.
- [ ] **OF03 · Primeira importação do Nubank, com gravação opcional.** Em **Revisar 90 dias · Nubank**, procure a entrada correspondente ao Pix, revise categorias, possíveis duplicatas e saldo projetado. Cancele primeiro e confira que nada mudou. O saldo de abertura já pode conter o Pix. Isso sozinho não justifica marcar **Já registrado**. Se quiser manter o histórico e a projeção bater, reabra e confirme. A abertura pode mudar e afetar relatórios anteriores. Confira saldo final, uma entrada, nova consulta sem duplicatas e aviso de importação manual. Se cancelar definitivamente, deixe a confirmação e os dependentes pendentes.
- [ ] **OF04 · Pix entre contas próprias.** Com as duas pontas efetivadas na mesma data e valor, abra **Transferências próprias**. Confira a sugestão e cancele a primeira prévia. Se for o par correto, confirme a união. Espere uma transferência no Extrato, sem alterar saldos, e redução do valor transferido em cada total de receitas e despesas do período. Desfaça, confira as duas linhas e reúna se desejar. Se faltar uma ponta, investigue data e origem sem criar lançamento manual.

### Agora, sem depender de uma nova compra

- [ ] **OF05 · Regras pessoais.** Crie uma regra com termo fictício exclusivo, confira a conta e a ausência de correspondências, altere a categoria e exclua. Confira que não afetou o outro banco nem reclassificou o histórico. Em dados de QA, edite uma importação, salve uma regra para o futuro e confira que apenas a linha escolhida mudou. Na próxima ocorrência, verifique a sugestão e a prioridade da escolha manual.
- [ ] **OF06 · Proteção das importações.** Abra um lançamento importado. Confira as opções de descrição, categoria e tags, a proteção dos dados bancários e o cancelamento sem mudança. Oculte valores e confirme que a prévia, o contador e a central saem da tela. Na demonstração e com outro titular não devem aparecer os vínculos ou avisos pessoais.
- [ ] **OF07 · Sem internet e prévia desatualizada.** Em QA, abra uma prévia e desconecte a rede. A falha deve ser clara. Recupere a conexão e confira o extrato antes de tentar novamente. Com fila offline pendente, resolva a fila antes de importar. Em outro ensaio, altere o histórico no segundo dispositivo durante a prévia ou aguarde mais de dez minutos. A confirmação desatualizada deve exigir nova revisão, sem gravação parcial.
- [ ] **OF08 · Agendas independentes.** Após OF03 e se desejar importação automática com o app fechado, ative a agenda do Nubank. Confira o primeiro ciclo em **Atualizar sincronização**. Pause apenas o Nubank e confira que a agenda do Mercado Pago permanece ativa. Reative de acordo com sua preferência. Confira históricos separados e ausência de novos lançamentos ou avisos em consulta sem novidades.

### Próxima movimentação natural

- [ ] **OF09 · Coleta, webhook e execução.** Escolha uma compra comum em conta com agenda ativa. Deixe o app fechado, sem forçar atualização no painel nem abrir prévia. Anote separadamente quando a compra foi efetivada, quando apareceu no Meu Pluggy, o evento e a resposta de entrega na Pluggy, o último aviso real e o histórico no MeuBolso. Confira qual banco recebeu o evento. Repita para o outro banco quando elegível.
- [ ] **OF10 · Resultado financeiro.** Após a execução, atualize os dados. Para compra elegível, espere importação automática única, saldo conciliado e categoria correta. Em outro caso, como possível duplicata ou transferência, espere revisão sem gravação parcial. Confira **Para conferir** antes de confirmar. Repita a consulta e confirme ausência de duplicatas. Registre cada caminho separadamente.
- [ ] **OF11 · Central com conteúdo.** Após OF03 ou OF10, confira o contador no Início, conta, horário, tipo e quantidade em **Contas → Avisos do Open Finance**. Marque um como lido, reabra e confirme persistência. Com vários, marque todos. O contador deve sumir e o saldo permanecer igual. Verifique que consultas sem novidades não geram aviso e que uma nova revisão legítima após leitura e novo evento pode voltar a avisar.

**Como localizar um atraso em OF09** — Se o Meu Pluggy ainda estiver desatualizado, registre a coleta como pendente. Se já atualizou, confira evento e entrega antes de investigar a agenda. Um processamento periódico pode ocorrer sem webhook. O servidor procura tarefas a cada cinco minutos, processa no máximo uma conta por titular por ciclo e normalmente reagenda para seis horas. Uma prévia recente ou atualização em andamento pode adiar a tentativa por 15 minutos. A tela aberta exige atualização dos dados. Consulte o [guia operacional](../../integracoes/pluggy-supabase.md).

### Ambiente isolado ou condição externa

- [ ] **OF12 · Divergência e recuperação.** Em ambiente com respostas simuladas, reproduza página incompleta, lançamento alterado ou ausente, possível estorno e item em atualização. Espere preservação do extrato, orientação de revisão ou tentativa adiada conforme o caso. Após normalizar, confira importação única. Não provoque essas condições alterando credenciais reais.
- [ ] **OF13 · Consentimento e desvinculação.** Em conexão descartável ou perto do vencimento real, confira o aviso de até sete dias e a orientação de renovação. Em QA, teste manter, reconectar e revisar sem duplicatas. Em outra conta descartável, teste apagar com transferências unidas e regras. Confira preservação da outra ponta, dos lançamentos manuais e do saldo atual, remoção das regras afetadas e impacto nos relatórios. Nunca apague o histórico pessoal para este teste.
- [ ] **OF14 · Push bancário, bloqueado até G08.** Habilite a opção bancária em um único aparelho de QA. Com o app fechado, valide uma entrega automática genérica, sem banco, valor ou descrição. Ao tocar, espere autenticação e abertura de Contas. A importação manual deve ficar só na central. Desative o envio bancário e confirme que os lembretes gerais continuam funcionando.

## Registro por execução

| Caso e plataforma | Data, versão e aparelho | Resultado | Esperado e observado | Próxima ação |
| --- | --- | --- | --- | --- |
| | | Aprovado / Falhou / Bloqueado / Parcial | | |

Registre cada banco separadamente. Em OF09, use horários de Brasília e indique se a coleta foi espontânea ou manual. Evite anexar extratos, dados de acesso, identificadores, payloads e capturas com valores reais. Consulte também os [testes anteriores](../testes-por-fase.md) e o [guia de QA Android](../checklist-android.md).
