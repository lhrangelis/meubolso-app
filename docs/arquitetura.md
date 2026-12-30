# Arquitetura e regras financeiras

[Voltar ao README](../README.md)

## Como os dados percorrem o aplicativo

```mermaid
flowchart TD
  A[Acesso] --> B[Demonstração]
  A --> C[Supabase Auth]
  B --> D[Exemplos em memória]
  C --> E[Modo pessoal]
  D --> F[LedgerProvider]
  E --> F
  F <--> G[Telas e formulários]
  F --> H[Regras financeiras]
  F -->|Somente no modo pessoal| I[Adaptador de persistência]
  I --> J[Funções SQL]
  J --> K[PostgreSQL com RLS]
  L[Pluggy Passport] --> M[Funções de sincronização]
  N[Supabase Cron] --> M
  M --> J
  K --> O[Fila de avisos]
  N --> P[meubolso-push]
  O --> P
  P --> Q[Expo Push e FCM]
```

O componente de acesso seleciona o modo antes de montar a navegação. A troca de usuário recria o estado financeiro. O saldo, os totais e os gráficos são derivados dos lançamentos carregados.

| Código | Responsabilidade |
| --- | --- |
| [src/app](../src/app) | Rotas, navegação e formulários. A rota `despesa.tsx` atende aos três tipos de operação. |
| [src/features](../src/features) | Componentes e lógica agrupados por funcionalidade. |
| [ui.tsx](../src/components/ui.tsx) e [shared.tsx](../src/components/shared.tsx) | Paleta, ícones, componentes, filtros e listas reutilizáveis. |
| [domain/ledger.ts](../src/domain/ledger.ts) | Dinheiro, datas, saldos, agregações e amostra de seis meses. |
| [domain/calendar.ts](../src/domain/calendar.ts) | Eventos por dia e saldo diário realizado ou previsto. Faturas somam pelo vencimento e atrasos entram na previsão a partir de hoje. |
| [state/ledger.tsx](../src/state/ledger.tsx) | Estado compartilhado, carregamento, gravação e tratamento de conflitos. |
| [auth/access.tsx](../src/features/auth/access.tsx) e [client.ts](../src/backend/client.ts) | Cadastro, login, recuperação, bloqueio local e sessão. |
| [delete-account.tsx](../src/features/auth/delete-account.tsx) e [backend/account.ts](../src/backend/account.ts) | Confirmação de identidade, exclusão da conta e limpeza do aparelho. |
| [domain/legal.ts](../src/domain/legal.ts) e [legal.tsx](../src/features/legal/legal.tsx) | Textos da Política de Privacidade e dos Termos de Uso, exibidos em `/privacidade` e `/termos`, com ou sem login. |
| [backend/google.ts](../src/backend/google.ts) | Acesso com Google e retorno da autorização ao aplicativo. |
| [notification-center.tsx](../src/features/notifications/notification-center.tsx) e [notifications.ts](../src/domain/notifications.ts) | Eventos calculados no dispositivo, contador, filtros e preferências individuais. |
| [pluggy-alerts.tsx](../src/features/open-finance/pluggy-alerts.tsx) e [alerts.native.tsx](../src/features/notifications/alerts.native.tsx) | Leitura dos avisos bancários, agenda local, cadastro remoto e abertura após autenticação. |
| [Funções do servidor](../supabase/functions) | Validação do vínculo, consulta à Pluggy, processamento da agenda e envio pelo Expo. |
| [backend/storage.ts](../src/backend/storage.ts) | Conversão entre tipos do aplicativo e do banco e envio das alterações. |

## Modelo relacional

O identificador `owner` referencia o titular. O banco determina seu valor por meio de `auth.uid()`. Todas as tabelas do esquema `financas` possuem políticas por linha.

| Tabela | Chave | Conteúdo |
| --- | --- | --- |
| profiles | owner | Usuário do Supabase Auth e revisão atual. |
| categories | owner, name | Seis categorias iniciais e categorias pessoais por usuário. |
| accounts | owner, id | Nome único, saldo inicial com sinal e data de referência opcional para contas preexistentes. |
| entries | owner, id | Descrição, valor, tipo, categoria, conta de origem, destino e data financeira. |
| budgets | owner, month, category | Limite mensal por categoria. |
| goals | owner, id | Nome, alvo, progresso informado e estado de arquivamento. |

As referências de origem e destino usam a chave composta da conta. Uma transferência exige destino distinto e pertencente ao mesmo usuário. A [migração](../supabase/migrations/20261221144210_financas_initial.sql) define as restrições e os privilégios.

## Leitura e gravação

- `financas_snapshot()` inclui a lista de categorias pessoais e usa `financas_read()`, que reúne a revisão e os registros visíveis ao usuário autenticado. O primeiro acesso sem contas gera uma conta manual de saldo zero.
- `financas_category()` cria ou renomeia categorias pessoais. A atualização em cascata altera os lançamentos e orçamentos correspondentes na mesma transação. A função não permite renomear as seis categorias padrão.
- `financas_write(expected, resource, payload, removing)` grava uma alteração por chamada. O servidor incrementa a revisão na mesma transação. Se a gravação falhar, a revisão também é revertida.
- As funções usam `security invoker`. O papel anônimo não recebe permissão de execução.
- Se dois aparelhos carregarem a revisão 3 e o primeiro gravar a revisão 4, o segundo deve recarregar antes de salvar. O app não mescla alterações concorrentes. Se a rede cair durante uma gravação, confira o estado do servidor para evitar repetir uma operação já efetivada.
- O piloto busca o histórico completo. Paginação, agregações no servidor e atualização automática entre dispositivos ficam para uma evolução futura.

## Regras do domínio

| Situação | Comportamento |
| --- | --- |
| Valor monetário | Conversão para centavos inteiros. Aceita vírgula ou ponto decimal e valores brasileiros agrupados com vírgula decimal, como 1.234,56. |
| Saldo de uma conta | Saldo inicial mais receitas e transferências recebidas, menos despesas e transferências enviadas. |
| Resultado mensal | Receitas menos despesas do mês e das contas filtradas. O saldo inicial e as transferências ficam fora desse cálculo. |
| Média por despesa | Total gasto dividido pela quantidade de despesas. Sem despesas, o indicador fica sem valor. |
| Percentual poupado | Resultado dividido pela receita. Quando a receita é zero, o painel informa a ausência de receitas. |
| Data | O banco armazena uma data de calendário. O filtro mensal usa ano multiplicado por 12 mais o índice do mês, começando em zero. |
| Orçamento | Soma das despesas da categoria no mês, comparada ao teto definido. |
| Meta | Progresso manual. Atualizar uma meta mantém o saldo bancário inalterado. |

## Regras da Fase 4.1

- A referência é uma data civil no começo do dia. As operações do dia entram uma vez. O aplicativo e a função de gravação verificam as duas pontas de transferências. O saldo inicial entra no mês da referência. Contas sem data preservam o cálculo anterior. Uma base sem data e diferente de zero gera um aviso de estimativa.
- O percentual de uso do orçamento é truncado. Um excesso abaixo de 1 ponto percentual recebe a indicação de mais de 100%. Os estados de limite usam centavos. A tela mostra gastos descobertos mesmo sem limites e permite antecipar orçamentos em até 12 meses.
- Remover um orçamento mantém os lançamentos. Arquivar uma meta preserva o progresso. A exclusão de conta exige outra conta existente, saldo inicial zero e ausência de lançamentos vinculados.
- O gráfico mostra a projeção apenas no ponto atual. Com menos de três dias de despesas, indica a fragilidade da estimativa. Nenhuma despesa é descartada automaticamente.
- Durante o bloqueio local com biometria, o formulário permanece montado em memória e oculto. O encerramento de sessão ou do processo descarta rascunhos. Em conflito, o usuário pode conferir o formulário antes de recarregar. Não há mesclagem automática.

## Atualização das consultas

Tocar na aba ativa mantém a tela, os filtros e os campos em edição. Na conta pessoal, puxar uma consulta móvel para baixo chama a mesma rotina de **Atualizar dados** do Início. O indicador acompanha a consulta ao Supabase. Se a atualização falhar, a tela mantém os dados anteriores e mostra um aviso. Durante a edição, o gesto fica indisponível. A demonstração usa apenas os dados em memória.

## Sessões e limites

A web mantém a sessão em memória. Em dispositivos móveis com biometria cadastrada, o token de renovação fica no SecureStore. O aplicativo solicita autenticação local ao restaurar a sessão e ao bloquear. Após cinco minutos de inatividade ou entrada em segundo plano, encerra a sessão se o bloqueio local estiver indisponível.

O [temporizador de inatividade](../src/backend/inactivity.ts) existe apenas enquanto a conta pessoal está desbloqueada. Cada interação renova a contagem. Bloquear ou sair cancela a contagem e invalida os callbacks antigos, inclusive ao trocar para a demonstração.

O ícone de olho reduz a exposição de valores nas telas de consulta. Ele não substitui o bloqueio do dispositivo. O projeto está em validação pessoal, sem sincronização bancária ou armazenamento financeiro offline.

## Contratos dos recursos financeiros

A quarta migração estende a leitura e mantém as assinaturas anteriores. As funções usam os privilégios do usuário e o titular da sessão. A nova tabela cards adota RLS e chave composta por titular e id.

| Recurso | Contrato |
| --- | --- |
| accounts | institution, modality, icon, tint, archived, synced e history. Cada evento tem at em ISO e status. Origem e eventos são reservados à futura integração. A RPC do app não os altera. |
| categories | kind, parent, icon, tint, archived e keyword. Um nível de filhos. Nome único por titular e Outros como alternativa para dados antigos. O filtro do pai inclui filhos. Orçamentos medem a categoria exata. |
| entries | pending, series, part, card, bill, closed e paid. A compra afeta a despesa na data do lançamento. O caixa muda pelo pagamento. |
| cards | name, brand, account, ceiling em centavos, closing e due de 1 a 31. O cadastro guarda apenas dados de controle manual. |
| goals | account, deadline, outcome e history. Cada mudança de acumulado gera uma diferença assinada em centavos e uma data civil. A primeira mudança após a migração inicia o histórico. |

### Leitura e escrita

- `financas_snapshot()` acrescenta tags e cards. O cliente carrega o histórico completo.
- `financas_write(expected, resource, payload, removing)` aceita também tags, cards, invoice e batch. O recurso invoice recebe card, bill e action (close, open ou pay com date). A fatura agrupa compras do cartão com o mesmo vencimento. Um lote recebe uma lista de objetos com resource e row para entries ou budgets. Cada item avança a revisão e uma falha reverte todo o lote.
- `financas_months(start_day, end_day, source_id)` retorna revision e months com month, income e spent. A conta é opcional. Datas inclusivas. A consulta pode usar o índice de titular e data. O gráfico anual usa a mesma revisão ou calcula com os dados carregados. Os demais indicadores usam o histórico local.
- As regras de descrição, a geração de séries e o reconhecimento de duplicatas rodam no domínio antes do envio. A palavra-chave mais longa ganha, com normalização de caixa e acentos. A escolha manual prevalece.

### Convenções financeiras

- A referência vale no início do dia. O saldo inclui contas arquivadas. Pendências afetam o previsto. No Início e em Fluxo, despesas de cartão entram por compra e os demais movimentos entram quando efetivados. Extrato, orçamentos e Análises incluem previsões.
- O limite disponível desconta todas as compras de cartão em aberto. Compras no dia do fechamento entram nesse ciclo. Vencimentos iguais ou anteriores ao dia de fechamento passam ao mês seguinte. O pagamento integral altera a situação das compras e evita criar outra despesa.
- Recorrências semanais, mensais ou anuais e parcelas geram de 1 a 120 registros. Dia inexistente cai no último dia do mês, preservando a data base das próximas ocorrências. Parcelas distribuem o resto em centavos a partir da primeira. Edição e exclusão afetam uma ocorrência. Datas futuras iniciam pendentes e precisam de confirmação.
- O arquivo aceito é UTF-8 de até 2 MB e 500 registros. CSV usa data, descrição e valor assinado, com separador ponto e vírgula ou vírgula. OFX usa STMTTRN, DTPOSTED, TRNAMT e MEMO ou NAME. A chave de duplicidade combina conta, data, descrição normalizada, tipo e centavos. Compras idênticas podem exigir inclusão manual. O CSV exportado é um relatório dos filtros ativos. Transferências devem ser lançadas separadamente.
- Avisos internos indicam o patamar mais alto atingido entre 80%, 90% e 100%. A cópia preserva limites já definidos. O aporte sugerido arredonda para cima o valor restante dividido pelos meses inclusivos até o prazo, com mínimo de um mês. A vinculação é informativa.
- Em Análises, o intervalo controla o resumo e a data final do histórico patrimonial. A comparação de categorias e o ano usam o seletor mensal. A previsão começa hoje e cobre seis meses, com atrasos no mês atual. Ativos somam saldos positivos. Dívidas somam saldos negativos, faturas e parcelas em aberto, sem duplicar parcelas de cartão. O início de uma série parcelada é estimado pelo mês e número da parcela.
- Uma despesa recorrente tem série explícita ou descrição presente em pelo menos dois dos seis meses anteriores ao mês final. O comprometimento inclui séries, faturas e despesas repetidas com valores anteriores a até 10% do atual, uma vez por vencimento. Um gasto variável acima do triplo da mediana histórica é destacado a partir de três amostras. Indicadores são estimativas.

## Preferência visual

O ThemeProvider envolve o acesso e a navegação. A troca de tema preserva a sessão e os dados financeiros. As paletas ficam em src/domain/theme.ts. Os estilos são criados uma vez por tema. A preferência local usa a chave meubolso.theme no SecureStore em dispositivos móveis e no localStorage na web. A preferência é compartilhada entre acessos no mesmo cliente e independe do Supabase. O padrão é claro. Se a gravação local estiver indisponível, a troca continua válida na sessão atual. As cores escolhidas para contas e categorias são adaptadas apenas na exibição.
