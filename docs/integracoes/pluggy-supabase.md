# Open Finance no MeuBolso

[Configuração](../configuracao.md) · [Adicionar um banco](#adicionar-um-banco-pelo-meubolso) · [Checklist atual](../qa/testes-pendentes.md)

O painel de gestão aparece em **Contas** no modo de desenvolvimento. Para um vínculo novo, use **Vincular e sincronizar**. Para uma conta desvinculada com histórico, use **Reconectar e sincronizar**. Os passos abaixo registram a evolução da integração. As etapas manuais de revisão e ativação servem para tratar exceções ou retomar agendas pausadas.

## Fase 5.3 · Verificação pessoal no Supabase

O projeto de desenvolvimento `financas` contém contas de QA. Só use sua própria identidade. Os segredos são do projeto e ficam disponíveis para suas Edge Functions. Restrinja acesso administrativo e de implantação antes de armazená-los. A prova local e esta verificação são independentes.

1. Selecione seu projeto no [painel do Supabase](https://supabase.com/dashboard/projects). Em **Authentication → Users**, localize o e-mail usado no modo pessoal do MeuBolso e copie o **User UID**. Se não tiver conta pessoal, cadastre-a e confirme o e-mail primeiro.
2. Em **Edge Functions → Secrets**, use **Add new secrets**. Adicione uma linha por par de chave e valor com **Add another** e clique em **Save**. Use valores sem aspas. Não altere as chaves de sistema.

| Key | Value |
| --- | --- |
| `PLUGGY_OWNER_ID` | User UID do titular no Supabase Auth |
| `PLUGGY_CLIENT_ID` | Client ID do acesso pessoal do Passport |
| `PLUGGY_CLIENT_SECRET` | Client Secret do mesmo acesso |
| `PLUGGY_ITEM_ID` | Item ID do Mercado Pago conferido no Passport em Conexões na API |

3. Na [prévia local](http://localhost:3000), entre com o mesmo usuário. Abra **Contas**, exiba os valores pelo olho do Início se estiverem ocultos e toque em **Open Finance → Diagnóstico → Verificar conexão Pluggy**. Para reiniciar a prévia, execute `Previa.cmd` na raiz. A ação aparece apenas em desenvolvimento e no modo pessoal. Não use o APK antigo.
4. Espere **Conexão verificada**. Se o acesso for negado, confira o UID e a sessão. Em falha de autenticação do provedor, confira o par de credenciais. Confira o Item ID se o vínculo não for reconhecido. Aguarde um minuto entre tentativas. Informe apenas a mensagem do app.

A função `pluggy-check` valida a sessão e o UID no servidor. O conector 200 representa o acesso pessoal, por isso a seleção do banco depende do Item ID confirmado no Passport. A ação de diagnóstico não importa contas, saldos nem extratos. O esquema privado `pluggy` guarda o UID, horário da última tentativa, hash do Item ID e horário da última verificação bem-sucedida. A primeira verificação fixa o vínculo. Trocar o Item ID em Secrets não substitui um vínculo já registrado. Remover o segredo do titular desativa novas verificações após a atualização do ambiente, sem revogar o consentimento no banco.

Nunca coloque esses valores em arquivos do Expo, commits, capturas ou mensagens. Veja [segredos das Edge Functions](https://supabase.com/docs/guides/functions/secrets) e [autenticação](https://supabase.com/docs/guides/functions/auth-headers).

## Fase 5.4 · Contas e saldos

Com os mesmos segredos e a sessão do titular, abra **Contas → Open Finance → Consultar contas e saldos**. A verificação e a consulta compartilham o limite de uma chamada por minuto. A hora exibida indica quando o servidor consultou a Pluggy. A instituição pode ter atualizado os dados antes disso.

- Confira o saldo da conta em reais com o Mercado Pago. A referência curta é derivada do identificador, não é o final do número bancário. Na dúvida, saia sem confirmar.
- **Vincular a uma conta existente** preserva saldo inicial, nome, lançamentos e consolidado. A diferença é o saldo bancário menos o saldo calculado pelo aplicativo. A vinculação não corrige diferenças. Isso vale inclusive para uma conta manual zerada.
- **Criar conta e importar extrato** é a opção para um saldo que ainda não faz parte do consolidado. A primeira importação calcula o saldo inicial para evitar somar os mesmos movimentos duas vezes.
- **Voltar** cancela a escolha. **Vincular e sincronizar** inicia a importação e ativa a agenda. Para interromper o vínculo, abra **Gerenciar conexão → Desvincular**. Em caso de resposta perdida, atualize os dados e consulte de novo antes de repetir a ação.

A prévia não cria contas nem importa extratos. O servidor guarda a referência privada e uma prova do valor por conta. A confirmação expira em dez minutos, e os registros da prévia são substituídos na próxima consulta ou removidos após um vínculo. Se o extrato mudar enquanto a prévia estiver aberta, atualize e consulte novamente. Resolva pendências offline antes de continuar.

Para testar, confira que uma segunda consulta identifica a conta vinculada, não duplica o saldo e mostra a diferença. Verifique também se ocultar valores no Início esconde a prévia. Não envie credenciais, valores ou capturas com dados reais.

## Fase 5.5 · Primeira importação do extrato

Use o roteiro manual abaixo se o app pedir revisão. Se a carga automática foi concluída, confira diretamente o Extrato e o saldo em Contas.

1. Na prévia de desenvolvimento, entre no modo pessoal e abra **Contas → Open Finance → Gerenciar conexão**. Selecione **Revisar 90 dias** na conta desejada. Em caso de divergência, o atalho pode aparecer diretamente no painel. A conta precisa estar vinculada e ativa. Envie antes os lançamentos pendentes da fila offline.
2. Confira o período, o saldo bancário e os totais. A janela inclui hoje e os 89 dias anteriores em Brasília. A consulta usa a [paginação por cursor](https://docs.pluggy.ai/en/reference/transaction/transactions-list-by-cursor). O banco pode disponibilizar menos dias. Entram apenas movimentos efetivados com valor diferente de zero.
3. Para cada coincidência de data, direção e valor na conta, escolha **Já registrado** para manter o lançamento existente sem duplicá-lo ou **Importar** para uma operação distinta. Revise antes de confirmar. A opção de ignorar fica registrada nas próximas consultas. Transferências próprias não são pareadas automaticamente nesta fase.
4. Toque na categoria para alterar a sugestão. O aplicativo considera regras de descrição, categorias usadas anteriormente no mesmo título e tipo, e o grupo enviado pelo banco. Sem correspondência, usa Outros. Você também pode alterar categoria, descrição e tags depois pelo Extrato.
5. Toque em **Revisar totais**. A primeira carga recalcula a abertura para que o saldo final coincida com a última consulta bancária após somar as entradas e descontar as saídas, inclusive as manuais. Verifique o impacto no histórico e no Dashboard. Cargas seguintes preservam a abertura. Caso haja divergência inexplicada, cancele.
6. **Confirmar importação** grava o lote e a referência inicial no Supabase. Não há desfazer em lote nesta etapa. **Cancelar sem importar** descarta a prévia da tela. O servidor mantém apenas uma prova de integridade da prévia, que expira em dez minutos, além dos metadados de verificação. Alterações concorrentes exigem nova consulta.
7. Confira as linhas identificadas como **Open Finance** no Extrato e o saldo em Contas. Após um minuto, repita a consulta. Os movimentos anteriores devem aparecer como já tratados. Se houver falha de rede na confirmação, atualize o MeuBolso antes de tentar novamente.

## Fase 5.5.1 · Revisar categorias antes da importação

- Em **Ver categorias da Pluggy**, confira a contagem por categoria de origem e quantas ficaram em **Outros**. Quando a API fornece só o identificador, o servidor tenta resolver o nome pelo catálogo. O percentual usa apenas os movimentos novos que serão importados e muda conforme as escolhas.
- **Outros** filtra os casos sem correspondência ou classificados assim manualmente. **Pix e transferências** destaca operações classificadas apenas pela forma de movimentação e possíveis transferências próprias. Uma transferência entre contas próprias ainda pode inflar receitas e despesas. Confira os dois lados antes de prosseguir.
- A sugestão considera palavras-chave pessoais, histórico do mesmo título na conta, categoria do provedor, tipo de operação, estabelecimento e descrição. Os campos disponíveis variam. Um Pix sem finalidade identificada não comprova uma compra ou um salário.
- Toque em **Categoria** para corrigir. Se houver outros movimentos com a mesma descrição, direção, estabelecimento e grupo, você pode estender a escolha a eles. A opção padrão altera apenas a linha atual. As escolhas anteriores e as possíveis duplicidades ficam fora do lote.
- Confira as novas categorias listadas antes de confirmar. Apenas as usadas serão criadas no mesmo processo que grava os lançamentos. Cancelar não altera o catálogo. Para informar o resultado do teste, compartilhe apenas contagens e nomes de categorias, sem dados de transações.

## Fase 5.6 · Sincronização automática

### Retomar uma agenda pausada e verificar

1. No [MeuBolso local](http://localhost:3000), entre com a conta titular. Mostre os valores, finalize o envio de alterações offline e feche qualquer prévia. Em **Contas**, abra **Sincronização automática** no painel de Open Finance.
2. Selecione **Ativar para** com o nome da conta pausada e leia o aviso antes de **Confirmar ativação**. O vínculo precisa ter a primeira importação concluída. Desde a fase 5.11, cada conta pode ter sua própria agenda. Não use contas arquivadas nem compartilhadas.
3. A primeira consulta entra na fila para o próximo ciclo de um minuto. Ative somente quando estiver de acordo com gravações automáticas, inclusive com o app fechado. Para interromper, selecione **Pausar sincronização**. A pausa mantém os dados e o consentimento no Passport. Recarregue a prévia caso o botão não apareça.
4. Após o primeiro ciclo, abra o painel e selecione **Atualizar sincronização**. Confira o horário e o resultado. Sem mudanças, espere “Sem novos movimentos” e o mesmo saldo. Se houver lançamentos novos, confira a origem **Open Finance** no Extrato. Em caso de revisão, use **Revisar 90 dias**. Início e Contas consultam avisos a cada minuto com os valores visíveis e recarregam os dados após uma importação automática, quando não há alterações locais pendentes.

### Funcionamento

- Com a migração 20261227191232_pluggy_importacao_automatica.sql, o Supabase Cron verifica a fila a cada minuto e respeita o intervalo mínimo entre consultas do titular. Uma consulta normal agenda a próxima para seis horas depois. A API reflete a última coleta da Pluggy. A rotina não força atualização bancária nem movimenta dinheiro.
- Após a primeira importação, a rotina confere os últimos 90 dias de movimentos efetivados, considera apenas IDs novos e não recalcula a abertura. Divergência de saldo, movimento alterado ou ausente, possível duplicata manual ou fatura identificada deixam o lote inteiro para revisão. Movimentos de mesmo valor com IDs bancários distintos podem entrar juntos quando o saldo confere. Para transferências próprias, só a ponta efetivada é registrada. Use **Transferências próprias** para vincular as duas pontas quando ambas estiverem disponíveis. O servidor não exclui lançamentos por conta própria. Uma prévia recente, inclusive cancelada no aparelho, pode adiar a rotina por 15 minutos. Falhas de consulta têm nova tentativa em uma hora. Confira a conexão no Passport se o aviso for de consentimento.
- Os comandos do usuário usam a função autenticada `pluggy-check`. A função `pluggy-sync` precisa de `verify_jwt=false` no deploy e valida internamente uma assinatura de webhook ou uma autorização de uso único emitida pelo banco, válida por três minutos. O agendador não envia chaves administrativas para a fila HTTP.
- Mantenha os esquemas `net`, `pluggy` e `financas` fora da Data API. O administrador da plataforma mantém permissões públicas internas de SQL no esquema `net` mesmo após a remoção das permissões diretas. Não conceda acesso SQL a usuários do app nem passe segredos de longa duração na fila. Consulte o [guia de agendamento do Supabase](https://supabase.com/docs/guides/functions/schedule-functions).

### Webhook opcional

1. Entre no [Dashboard da Pluggy](https://dashboard.pluggy.ai/) como proprietário da aplicação associada ao mesmo acesso do Passport. Se **Webhooks** ou **Generate signing secret** não estiverem disponíveis, mantenha a rotina periódica. Não crie outra aplicação nem contrate um plano para o teste.
2. Em **Webhooks**, gere o segredo de assinatura se ainda não houver um. Não substitua um segredo usado por outras integrações. Salve o valor completo, com o prefixo `whsec_`, em **Edge Functions → Secrets** como `PLUGGY_WEBHOOK_SECRET`. Não envie o segredo no chat ou pela URL.
3. Substitua `<projeto>` pela referência do seu projeto e cadastre `https://<projeto>.supabase.co/functions/v1/pluggy-sync` para `item/updated` e `item/error`. Também são aceitos `item/deleted`, `transactions/created`, `transactions/updated` e `transactions/deleted`. Se o painel aceitar um evento por cadastro, use o mesmo endereço para cada evento.
4. Com a automação ativa, confira o último aviso no painel após uma atualização do item real. Uma mensagem de teste sem o Item ID configurado não aciona consultas. A presença do segredo sozinha não confirma a entrega. O servidor verifica a [assinatura da Pluggy](https://docs.pluggy.ai/en/docs/developer-tools/webhook-security), aceita apenas o item configurado, ignora eventos repetidos por sete dias e antecipa a consulta da API. O conteúdo do aviso não é usado como lançamento.

## Fase 5.7.1 · Painel de Open Finance

Em **Contas**, o cartão mostra o saldo do MeuBolso e a quantidade de lançamentos da conta com origem Open Finance. **Conta vinculada** indica que existe um vínculo salvo. Para comparar com a última coleta, toque em **Consultar contas e saldos**. Use **Fechar prévia** para voltar aos controles sem importar.

Abra **Sincronização automática** para ver a última tentativa, a próxima consulta e o último aviso real. Com esse painel aberto e a assinatura configurada, entre em **Diagnóstico → Testar webhook**. O teste interno verifica a aceitação da mensagem assinada e a rejeição da cópia alterada. Ele não registra um aviso real.

## Fases 5.7.2 a 5.7.4 · Gestão da conexão

Aplique a migração `20261225050147_pluggy_gestao.sql` antes de publicar as duas funções. Mantenha as opções de JWT da fase 5.6.

- Em **Sincronização automática → Histórico de sincronizações**, confira as últimas dez tentativas automáticas concluídas. A migração recupera apenas a última tentativa disponível. Atualizar o painel, consultar saldos e testar a assinatura não criam tentativas.
- Em **Gerenciar conexão → Verificar autorização**, confira a validade informada pelo Meu Pluggy. A verificação avisa quando restam até sete dias. A ausência de data não confirma a vigência do consentimento do banco. Consulte o [Passport](https://meu.pluggy.ai) e o [guia de renovação](https://docs.pluggy.ai/pt/docs/guides/meu-pluggy-personal-use). Se o identificador mudar, não substitua o segredo sem reconciliar a conexão anterior.
- **Desvincular** interrompe a rotina e invalida tarefas em andamento. Não revoga o consentimento externo e não remove as credenciais do servidor. Para testar sem alterações, abra as opções e use **Cancelar**.
- **Manter** conserva as importações protegidas e as referências de deduplicação. Use **Consultar contas e saldos → Reconectar e sincronizar** com a mesma conta para retomar a agenda e consultar os últimos 90 dias.
- **Apagar** exige digitar APAGAR e confirmar. Remove os lançamentos importados, suas edições, associações com tags e referências de deduplicação. O saldo inicial absorve o valor líquido removido. Relatórios anteriores mudam. Permanecem a conta, lançamentos manuais, categorias, tags e saldo atual. Uma nova importação poderá trazer os movimentos novamente. Teste a exclusão apenas em dados descartáveis.

## Fase 5.8 · Transferências próprias

Aplique `20261225051414_pluggy_transferencias.sql` e publique `pluggy-check` com JWT. Atualize o app em todos os dispositivos antes de usar a união. Versões antigas podem exibir as pontas separadas.

1. Em **Contas → Open Finance → Transferências próprias**, confira as sugestões. A saída e a entrada devem existir em contas diferentes, com valor e data iguais. Pelo menos uma precisa ser uma importação. A outra pode ser manual. Os dois registros precisam estar efetivados, sem parcelas, cartão ou série. Use contas pessoais ativas e sem compartilhamento.
2. Se apenas uma ponta chegou, aguarde a outra. Não crie uma transferência adicional para preencher a sugestão. Se já houver uma transferência manual completa, use **Já registrado** na revisão da importação correspondente.
3. Confira as contas e as descrições. Use **Unir lançamentos** para visualizar o efeito. **Cancelar** não grava nada. Em caso de coincidência ou dúvida, não confirme.
4. **Confirmar união** mostra uma transferência no extrato e retira os valores de receitas e despesas. Os saldos individuais não mudam. As duas linhas originais permanecem no banco para conciliação e deduplicação.
5. Para separar ou editar as pontas, use **Unidas → Desfazer união → Confirmar separação**. Excluir as importações ao desvincular uma conta também separa os pares afetados e preserva o lançamento da outra conta.

## Fase 5.9 · Regras pessoais

Aplique `20261225052223_pluggy_regras.sql` e publique a função autenticada `pluggy-check`. A sincronização usa a função SQL atualizada. A etapa não exige credenciais adicionais.

1. Em **Contas → Open Finance → Regras pessoais**, abra **Nova regra** para a conta vinculada. Selecione Receita ou Despesa e uma categoria ativa diferente de Outros. Use um termo específico, sem dados sensíveis. A contagem considera só as descrições atuais do extrato. Cancelar não altera os dados.
2. Para testar sem afetar compras reais, salve um termo fictício como “Loja Teste MeuBolso 590”, edite a categoria e exclua a regra. As alterações exigem conexão e dados sincronizados.
3. Em **Extrato**, abra um lançamento importado e escolha a categoria. **Usar esta categoria no futuro** permite revisar o termo antes de **Salvar e criar regra**. O lançamento selecionado e a regra são salvos juntos. As demais linhas não são reclassificadas.
4. Em **Revisar 90 dias**, ao selecionar manualmente uma categoria elegível, também é possível salvar uma regra. Ela só vale para as próximas consultas após a confirmação da importação. Um conflito de regras cancela toda a gravação. Ajuste a escolha antes de repetir.
5. Cada regra compara palavras inteiras na descrição ou no estabelecimento, ignorando caixa, acentos e pontuação. Vence o termo mais longo e, em empate, a ordem do termo no banco. A decisão manual precede a regra, que precede palavras-chave antigas, sugestões pelo histórico e classificação bancária. O histórico ainda pode sugerir categorias quando não houver regra. As verificações de saldo e duplicidade continuam ativas.
6. Arquivar a categoria desativa sua regra. Excluir a categoria ou apagar as importações ao desvincular remove as regras associadas. Manter as importações preserva as regras na conta para uma eventual reconexão.

## Fase 5.10 · Conciliação bancária

Aplique `20261225054345_pluggy_conciliacao.sql` e publique `pluggy-check` com JWT. Não há mudança de credenciais ou do webhook.

1. Entre em **Contas → Open Finance → Conciliação bancária**. A consulta usa a última coleta da Pluggy e compartilha o intervalo mínimo de um minuto com as consultas manuais. O horário exibido é o da comparação.
2. Confira os saldos e a diferença (Pluggy menos MeuBolso). O saldo considera todo o histórico da conta. A conferência individual compara identidade, data e valor dos movimentos efetivados nos 90 dias de Brasília. Descrições e categorias editáveis não são comparadas. O total conferido pode diminuir à medida que movimentos antigos saem da janela.
3. Itens ausentes ou com data ou valor alterado ficam para conferência no banco. A central preserva os lançamentos e não oferece importação desse lote. Se a diferença persistir em outra coleta, investigue antes de alterar o saldo inicial. Um possível estorno novo requer revisão separada.
4. Havendo novos movimentos sem divergências nos anteriores, **Revisar novos movimentos** reaproveita a prévia por dez minutos. A prévia pode adiar o processamento automático por 15 minutos. Verifique **Para conferir** e use **Já registrado** apenas para movimentos já contabilizados. **Cancelar sem importar** preserva o histórico. Sem novos movimentos, a comparação não cria uma prévia.
5. **Movimentos locais** ajuda a localizar pagamentos e registros manuais, sem classificá-los como erros. **Revisar transferências** mostra somente sugestões da conta e do período. Uma união altera a revisão e exige nova comparação.

## Fase 5.11 · Múltiplas instituições no Passport

Aplique `20261225063430_pluggy_instituicoes.sql` e publique as funções `pluggy-sync` e `pluggy-check` com as configurações de JWT já usadas. A migração preserva os vínculos atuais como Mercado Pago. A mesma aplicação pessoal e o mesmo titular atendem todas as conexões. O nome de cada banco adicional é definido por você. O conector MeuPluggy 200 identifica o Passport e não comprova o nome do banco.

### Adicionar um banco pelo MeuBolso

Com a migração `20261227202814_pluggy_passport.sql` e as funções `pluggy-check` e `pluggy-sync` atualizadas, abra **Contas → Open Finance → Adicionar instituição** na prévia de desenvolvimento. O QR Code contém apenas o endereço público do [Passport](https://passport.pluggy.ai/).

1. Autorize o banco na Carteira do Passport e inclua a conexão em **Acesso via API → Conexões na API**. Preserve as seleções anteriores.
2. Cole o Item ID no campo protegido do MeuBolso e toque em **Conferir conta**. Confirme o nome e o saldo. O conector 200 identifica o Passport, e o nome do banco vem do campo preenchido.
3. Escolha uma conta existente ou crie uma nova. **Vincular e sincronizar** inicia a primeira importação automática. O Item ID só é salvo no Vault na confirmação do vínculo. Se uma desvinculação preservar o mapeamento para evitar duplicação, o ID permanece disponível para reconexão. Ele é removido com o último mapeamento da conexão.

### Configuração alternativa por segredo do servidor

1. No [Meu Pluggy](https://meu.pluggy.ai), adicione o Nubank e autorize o compartilhamento no banco. Aguarde a primeira coleta e confira o saldo.
2. Em **Acesso à API**, mantenha o Mercado Pago selecionado e inclua o Nubank. Confira se a aplicação pessoal é a mesma. Copie o Item ID da nova conexão. Veja o [guia da Pluggy](https://docs.pluggy.ai/pt/docs/guides/meu-pluggy-personal-use).
3. No projeto Supabase, abra **Edge Functions → Secrets**. Crie o segredo **PLUGGY_EXTRA_ITEMS** com o JSON abaixo, substituindo apenas o texto de exemplo pelo Item ID do Nubank. Mantenha as aspas e as chaves do JSON. Salve. Preserve PLUGGY_ITEM_ID, as credenciais e o segredo do webhook. Não envie identificadores pelo chat nem os grave no aplicativo.

```json
{"Nubank":"ITEM_ID_DO_NUBANK"}
```

4. Em **Contas → Open Finance → Adicionar instituição**, toque em **Atualizar instituições**. Selecione **Nubank** e use **Consultar contas e saldos**. Compare antes de confirmar. A referência curta é interna. Se a conta já existe no MeuBolso, vincule-a em vez de criar outra.
5. Com a migração `20261227224026_pluggy_conectar_importar.sql` e a função `pluggy-check` atualizada, **Vincular e sincronizar** ativa a agenda e inicia a importação dos últimos 90 dias na própria confirmação. A prévia validada permite uma única execução imediata. Se ela for interrompida, a fila recupera a tarefa após a expiração da reserva de três minutos. Só uma conta criada nesse vínculo, sem lançamentos e com saldo inicial intacto, permite recalcular a abertura na primeira carga automática. Um extrato vazio com saldo conferido mantém a sincronização ativa.
6. A revisão manual fica em **Gerenciar conexão** e aparece diretamente em caso de divergência. Reconexões preservam o histórico e retomam a sincronização automática. Use **Transferências próprias** quando as duas pontas do Pix estiverem no extrato.

### Operação

- Para outro banco, acrescente uma propriedade ao mesmo JSON sem remover as demais. Não repita o Item ID principal. Um JSON inválido desabilita a leitura das conexões adicionais, preservando o acesso principal. Se um identificador mudar, confira a conexão antes de alterar vínculos. A referência anterior não será redirecionada automaticamente.
- Os vínculos, saldos, importações, regras, agendas, avisos e históricos ficam separados por conta. O histórico financeiro tem revisão única por titular. Conclua uma prévia de cada vez. A consulta à API mantém o intervalo compartilhado de um minuto.
- A fila inicia no máximo uma consulta automática por titular a cada ciclo de um minuto. Cada conta mantém seu horário e sua pausa. O webhook assinado antecipa as contas ativas apenas da conexão informada. A configuração existente precisa abranger os novos itens da mesma aplicação.

## Fase 5.12 — Avisos do Open Finance

Aplique `20261225102839_pluggy_avisos.sql` após a fase 5.11 e publique `pluggy-check` e `pluggy-sync` com os módulos compartilhados atualizados. O sino do Início reúne as notificações e permite filtrar os últimos 30 avisos bancários por titular. Uma importação manual confirmada com lançamentos gera aviso apenas na central. Sincronizações com importações, necessidade de revisão, falha ou problema de conexão também geram avisos. A validade próxima é verificada ao consultar a conexão nos últimos sete dias. Consultas sem novidades e adiamentos ficam silenciosos.

Para validar, abra **Início → Sino → Open Finance**. Após a próxima importação, confira a conta e a quantidade, marque o aviso como lido e volte a **Todos os avisos**. O contador deve diminuir sem mudar o saldo ou o extrato.

O envio remoto é opcional por dispositivo. No Android, use um APK com Firebase e FCM V1 no EAS. Em **Sino → Preferências → Lembretes agendados → Configurar alertas**, escolha **Remoto**, habilite **Avisos do Open Finance** e salve. Permita as notificações do Android. Use **Testar push após salvar**, volte à tela inicial do telefone e aguarde até dois minutos. O teste usa a fila real sem criar lançamentos.

A migração `20261228001255_push_android.sql` agenda o cron `meubolso-push` a cada minuto. A função de mesmo nome consome uma autorização de uso único antes de processar a fila. Cada ambiente define a URL do próprio projeto em `financas.push_target`, conforme o [guia de configuração](../configuracao.md#destino-do-push). Sem ela, nada é enviado. Não agende também o script Node. Se habilitar segurança adicional do Expo Push, configure EXPO_ACCESS_TOKEN nos segredos da função antes da ativação.

O aviso bancário remoto é genérico e segue a opção do dispositivo. Os filtros individuais da central controlam a exibição no app. A saída automática por inatividade preserva os envios. Desative e salve ou use **Sair** com internet para cancelar. A migração `20261228002532_push_recibos.sql` agenda a consulta dos recibos após 15 minutos e remove registros de diagnóstico após um dia. Um recibo positivo confirma a aceitação pelo provedor, sem garantir a exibição no aparelho.

## Fase 5.13 — Estabilidade e validação

Aplique `20261225103307_pluggy_revisao_avisos.sql` e publique as duas funções com o módulo compartilhado. A consulta automática adia a tentativa quando o item está em atualização. Se uma página falhar ou houver versões incompatíveis de um lançamento, o lote inteiro fica fora da importação. O servidor diferencia uma execução adiada de uma finalizada.

A central agrupa resultados consecutivos iguais de revisão, falha ou conexão por até 24 horas desde o aviso. Uma nova revisão pode aparecer antes disso após leitura e novo webhook ou após uma importação manual. A primeira revisão após a instalação gera aviso mesmo se o resultado anterior à instalação já era revisão.

Na próxima movimentação, confira se a Pluggy atualizou o extrato. Verifique o horário do último aviso real e o resultado da sincronização na conta com automação ativa. Confira a importação ou revise a pendência, valide o saldo e consulte novamente para verificar se o lançamento aparece uma única vez. Marque o aviso como lido e confira o contador no Início. Uma atualização manual na Pluggy permite verificar a entrega do evento, mas a atualização periódica da instituição precisa de observação independente.
