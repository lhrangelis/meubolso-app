# Histórico de versões do MeuBolso

[Voltar ao README](README.md)

[Demonstração pública e calendário](#demonstração-pública-e-calendário) · [Open Finance e notificações](#open-finance-e-notificações) · [Fases 5.2 a 5.13](#fases-52-a-513) · [Fase 5.1](#fase-51) · [Evolução das telas](#evolução-das-telas) · [Linha do tempo](#linha-do-tempo) · [Próximos marcos](#próximos-marcos-planejados)

## Evolução das telas

Como mudou o registro de um almoço de **R$ 45,00**? Nas duas primeiras versões, o mesmo exemplo mostra o que mudou no formulário e no saldo. Na Fase 4.1, a demonstração já permite acompanhar o impacto dos gastos no orçamento e na projeção do mês.

*Capturas da versão web em formato de celular (390 × 844 até a Fase 5.1 e 412 × 892 na etapa seguinte), com dados fictícios. As telas de cada etapa foram capturadas na versão correspondente.*

### [Primeira demonstração](https://github.com/lhrangelis/meubolso-app/tree/primeira-demo) · Valor e descrição

Bastava informar o valor e, se quisesse, dar um nome à despesa. Ao salvar, o saldo mudava na tela inicial. Os lançamentos duravam apenas enquanto a demonstração estava aberta.

<p align="center">
  <img src="docs/historico/demo-despesa.png" width="38%" alt="Primeiro formulário com o valor de R$ 45,00 e a descrição Almoço" />
  <img src="docs/historico/demo-inicio.png" width="38%" alt="Primeiro painel com o saldo após registrar o almoço" />
</p>

### [Finanças](https://github.com/lhrangelis/meubolso-app/tree/identidade-visual) · Despesas por categoria

O formulário ganhou categorias. Ao escolher **Alimentação**, o usuário passou a ver também o tipo de gasto no painel.

<p align="center">
  <img src="docs/historico/financas-despesa.png" width="38%" alt="Formulário de Finanças com a categoria Alimentação selecionada" />
  <img src="docs/historico/financas-inicio.png" width="38%" alt="Painel de Finanças com o almoço classificado como Alimentação" />
</p>

### [MeuBolso · Fase 4.1](https://github.com/lhrangelis/meubolso-app/tree/fase-4.1) · Do saldo ao planejamento

O Início reúne as contas e destaca quanto do limite de Alimentação já foi usado. Em **Saldos**, o gráfico mostra seis meses e a estimativa de fechamento. Em **Planejar**, é possível acompanhar os limites por categoria.

<p align="center">
  <img src="docs/historico/atual.png" width="31%" alt="Início do MeuBolso com saldo consolidado e 68% do limite de Alimentação utilizado" />
  <img src="docs/historico/saldos.png" width="31%" alt="Evolução do saldo em seis meses e projeção para o fim de dezembro" />
  <img src="docs/historico/planejar.png" width="31%" alt="Planejamento com limites e gastos por categoria" />
</p>

### Fase 5

[Cartões, análises e modo escuro](https://github.com/lhrangelis/meubolso-app/tree/20202d70e642fd088b7c09d5ef0379d8493d828f) · 22 de dezembro de 2026 · `fase-5`

O painel passou a lembrar a preferência de tema. Em **Contas**, o usuário ganhou um formulário para cadastrar limite, fechamento e vencimento do cartão. Em **Dashboard → Análises**, passou a escolher as datas do período e consultar a renda comprometida.

<p align="center">
  <img src="docs/historico/fase-5/inicio.png" width="31%" alt="Início da Fase 5 com o tema escuro e lançamentos recentes" />
  <img src="docs/historico/fase-5/cartao.png" width="31%" alt="Cadastro de cartão com limite, fechamento e vencimento" />
  <img src="docs/historico/fase-5/analises.png" width="31%" alt="Dashboard com datas personalizadas e renda comprometida" />
</p>

### Fase 5.1

[Simulação de compras e relatórios](https://github.com/lhrangelis/meubolso-app/tree/0e7267859ea5dfa27d138e541327b1f6a9eb7733) · 24 de dezembro de 2026 · `fase-5.1`

**Uma compra de R$ 450 cabe no orçamento?** No Início, o usuário pode conferir o cálculo do valor disponível por dia. A simulação mostra quanto sobraria ao dividir a compra em três parcelas de R$ 150. Neste exemplo, o saldo previsto cai de R$ 15.231,20 para R$ 14.781,20 ao final da terceira parcela. A simulação só vira lançamento após confirmação.

<p align="center">
  <img src="docs/telas/fase-5.1/Calculo.png" width="31%" alt="Cálculo do valor diário com saldo livre, dias restantes e margem de gastos" />
  <img src="docs/telas/fase-5.1/Simulacao.png" width="31%" alt="Comparação de saldos antes e depois de três parcelas de R$ 150" />
  <img src="docs/telas/fase-5.1/Relatorios.png" width="31%" alt="Relatório anual e análise de um período personalizado no tema escuro" />
</p>

A aba **Análises** também ganhou um relatório anual e a opção de salvar o período em PDF. Veja no [README](README.md#funcionalidades) como importar movimentações e consultar os resultados.

[Comparar a primeira demonstração com a Fase 5.1](https://github.com/lhrangelis/meubolso-app/compare/564256f57524f5cc3263142912f310041e2f72bf...0e7267859ea5dfa27d138e541327b1f6a9eb7733)

[Galeria completa da Fase 5.1](docs/telas/fase-5.1/)

### Acesso e notificações

<p align="center">
  <img src="docs/telas/open-finance/Acesso.png" width="31%" alt="Entrada por e-mail ou Google e acesso à demonstração" />
  <img src="docs/telas/open-finance/Avisos.png" width="31%" alt="Central de notificações com filtro de Open Finance" />
  <img src="docs/telas/open-finance/Preferencias.png" width="31%" alt="Preferências de avisos e limite de saldo baixo" />
</p>

O sino do Início reúne os avisos financeiros e bancários. Em **Preferências**, o usuário escolhe quais alertas receber e define o limite de saldo baixo. Veja também o [seletor de bancos](docs/guia-de-uso.md#conta-pessoal-e-sincronização).

## Linha do tempo

Entre 21 e 27 de dezembro de 2026, o MeuBolso passou do registro de despesas em memória à simulação de compras, com contas pessoais, sincronização bancária e notificações.

O número de versão em `app.json` e `package.json` permaneceu em `1.0.0` durante essas etapas. As [tags do GitHub](https://github.com/lhrangelis/meubolso-app/tags) identificam retrospectivamente os marcos de desenvolvimento. Cada etapa com link abre o código daquele momento. A última coluna mostra as mudanças de cada commit.

| Etapa | O que mudou | Commit |
| --- | --- | --- |
| [Projeto inicial](https://github.com/lhrangelis/meubolso-app/tree/base) | Estrutura inicial com Expo e TypeScript. | [`761ce86`](https://github.com/lhrangelis/meubolso-app/commit/761ce86fd27160b7da4315190ed223b893804662) |
| [Primeira demonstração](https://github.com/lhrangelis/meubolso-app/tree/primeira-demo) | O usuário já podia registrar uma despesa e ver o saldo mudar. | [`564256f`](https://github.com/lhrangelis/meubolso-app/commit/564256f57524f5cc3263142912f310041e2f72bf) |
| [Identidade visual](https://github.com/lhrangelis/meubolso-app/tree/identidade-visual) | A demonstração ganhou a marca Finanças e categorias de despesas. | [`f0dd661`](https://github.com/lhrangelis/meubolso-app/commit/f0dd661496b31df25fb51662ed09319086056280) |
| [Fase 1](https://github.com/lhrangelis/meubolso-app/tree/fase-1) | Contas, extrato, planejamento e gráficos passaram a usar os mesmos lançamentos fictícios. | [`9fa9e28`](https://github.com/lhrangelis/meubolso-app/commit/9fa9e28fd168298540dfb35f3d667905a1e4077b) |
| [Fase 2](https://github.com/lhrangelis/meubolso-app/tree/fase-2) | Com uma conta pessoal, o usuário passou a recuperar os dados em novas sessões. A demonstração continuou independente. | [`279e116`](https://github.com/lhrangelis/meubolso-app/commit/279e11618e2730eb8694133e5647b8caf1b0c39f) |
| Documentação | O projeto ganhou um guia de instalação, capturas de tela e registros de arquitetura e testes. | [`52b895d`](https://github.com/lhrangelis/meubolso-app/commit/52b895dfc4abdfd92404798ae5276fd794cf61b4) |
| [Fase 3](https://github.com/lhrangelis/meubolso-app/tree/fase-3) | O usuário passou a criar categorias próprias. O formulário passou a aguardar a confirmação da gravação. | [`cdae075`](https://github.com/lhrangelis/meubolso-app/commit/cdae0751e3064bd65a11407877b463f90e3965aa) |
| [Fase 4](https://github.com/lhrangelis/meubolso-app/tree/fase-4) | O Dashboard passou a comparar meses e estimar o saldo no fechamento. | [`a497704`](https://github.com/lhrangelis/meubolso-app/commit/a49770473b7c72a40dbcb415d59b094fc3fe01e0) |
| [Fase 4.1 inicial](https://github.com/lhrangelis/meubolso-app/tree/fase-4.1-inicial) | O app adotou o nome MeuBolso e passou a calcular o histórico a partir da data de referência de cada conta. | [`536ab58`](https://github.com/lhrangelis/meubolso-app/commit/536ab5845128ce9379794156f07ac3ecafdd0109) |
| [Fase 4.1 revisada](https://github.com/lhrangelis/meubolso-app/tree/fase-4.1) | O usuário passou a atualizar os dados sem sair da tela. A revisão também corrigiu o controle de inatividade e a validação de metas. | [`5890d39`](https://github.com/lhrangelis/meubolso-app/commit/5890d3909627fec24e51797efcb17aeb8515d297) |
| [Fase 5](https://github.com/lhrangelis/meubolso-app/tree/20202d70e642fd088b7c09d5ef0379d8493d828f) | A primeira etapa trouxe cartões, faturas, séries de lançamentos e análises. O modo escuro completou o marco. | [`727b457`](https://github.com/lhrangelis/meubolso-app/commit/727b4570eed25782300b469c5b2e5035591d9590) · [`20202d7`](https://github.com/lhrangelis/meubolso-app/commit/20202d70e642fd088b7c09d5ef0379d8493d828f) |
| Organização do QA | Roteiros, evidências locais e relatórios passaram a ter pastas próprias. | [`78c0161`](https://github.com/lhrangelis/meubolso-app/commit/78c0161761a17ce2a7a293512cb640b24574c39b) |
| [Fase 5.1](https://github.com/lhrangelis/meubolso-app/tree/0e7267859ea5dfa27d138e541327b1f6a9eb7733) | Simulação, tags, lançamentos offline e espaços compartilhados, seguidos da correção do bloqueio por inatividade. | [`4cb2c5e`](https://github.com/lhrangelis/meubolso-app/commit/4cb2c5e0a69fb975ab66047d59e8e46feaffcb3d) · [`0e72678`](https://github.com/lhrangelis/meubolso-app/commit/0e7267859ea5dfa27d138e541327b1f6a9eb7733) |
| Aceite no Android | Registro do reteste da Fase 5.1 com o APK de QA. | [`df0852b`](https://github.com/lhrangelis/meubolso-app/commit/df0852b10dd8253f9e56c365413ce94525d45c2e) |
| [Fases 5.2 a 5.13](#fases-52-a-513) | Conexão pessoal, múltiplas instituições, regras bancárias, transferências e conciliação. | [`bbf5a18`](https://github.com/lhrangelis/meubolso-app/commit/bbf5a189e96d40053d1a0ab4ca73ba8b153ec316) · [`1f8939b`](https://github.com/lhrangelis/meubolso-app/commit/1f8939b9e2c8d62e78b231a08f932ec915f35cd5) |
| Android 1.0.0 (4) em validação | Google, importação automática no vínculo, central e push. | [`41d1529`](https://github.com/lhrangelis/meubolso-app/commit/41d15298cb41b11a01764096a8bd833f0d0ab319) |
| [Demonstração pública e calendário](#demonstração-pública-e-calendário) | Site da demonstração com tour, calendário financeiro, exclusão de conta e textos legais. | [`8f38c58`](https://github.com/lhrangelis/meubolso-app/commit/8f38c58) · [`683e0da`](https://github.com/lhrangelis/meubolso-app/commit/683e0da) |

### Comparar etapas

- [Da primeira demonstração à Fase 1](https://github.com/lhrangelis/meubolso-app/compare/primeira-demo...fase-1) - veja como o registro de despesas passou a alimentar o extrato e os gráficos.
- [Da Fase 1 à Fase 2](https://github.com/lhrangelis/meubolso-app/compare/fase-1...fase-2) - acompanhe a introdução de autenticação, tabelas e políticas de acesso por usuário.
- [Da Fase 4 à revisão da Fase 4.1](https://github.com/lhrangelis/meubolso-app/compare/fase-4...fase-4.1) - confira os ajustes de saldo histórico e os testes de inatividade.
- [Da Fase 4.1 à Fase 5](https://github.com/lhrangelis/meubolso-app/compare/5890d3909627fec24e51797efcb17aeb8515d297...20202d70e642fd088b7c09d5ef0379d8493d828f) - cartões, arquivos, análises e temas.
- [Da Fase 5 à Fase 5.1](https://github.com/lhrangelis/meubolso-app/compare/20202d70e642fd088b7c09d5ef0379d8493d828f...0e7267859ea5dfa27d138e541327b1f6a9eb7733) - simulação, fila de sincronização, relatórios e revisão de sessão.

As notas abaixo detalham as fases da mais recente para a mais antiga.

## Demonstração pública e calendário

28 a 31 de dezembro de 2026 · APK 5 validado no Android 9 · [Mudanças desde o Open Finance](https://github.com/lhrangelis/meubolso-app/compare/e691b3a...main)

- Demonstração publicada no GitHub Pages a cada mudança na `main`, depois de tipos, lint e testes. A entrada apresenta o app e um tour opcional percorre quatro telas.
- Calendário mensal com entradas, contas, faturas, prazos de metas e o menor saldo previsto.
- Exclusão da própria conta com nova autenticação.
- Política de Privacidade e Termos de Uso no app e em endereços públicos, ainda em versão preliminar.
- Confirmação de cadastro e recuperação de senha com retorno ao app pelo celular.
- Destino do push configurável por ambiente. A migração correspondente ainda não foi aplicada no Supabase.
- Correção da digital no Android 9 e 10, ícone próprio nos avisos e interruptores nos lembretes agendados. Conferidos no APK 5, no Android 9.
- Código organizado por funcionalidade e testes de interface dos fluxos da demonstração.
- [Validação pendente](docs/qa/testes-pendentes.md) em aparelho físico.

## Open Finance e notificações

27 de dezembro de 2026 · Android 1.0.0 (4) · [Mudanças desde a Fase 5.1](https://github.com/lhrangelis/meubolso-app/compare/0e7267859ea5dfa27d138e541327b1f6a9eb7733...41d15298cb41b11a01764096a8bd833f0d0ab319)

- Entrada com Google, seleção de conta e tela de carregamento durante o acesso e a verificação de sessão.
- Seletor com 15 logos bancários e opção de outra instituição. Imagens do Open Finance Brasil distribuídas por `logos-bancos-br` 0.8.7.
- Conexão pelo Passport no painel de desenvolvimento. A primeira carga de até 90 dias e a agenda começam ao confirmar o vínculo. A reconexão com histórico preserva as referências bancárias.
- Central no sino do Início com contador, filtro de Open Finance e preferências individuais. Avisos de Pix, despesas, orçamento, saldo baixo, metas, resumo mensal e alta de cobranças recorrentes.
- Envio remoto opcional para calendário e avisos bancários no Android. O servidor consulta recibos do Expo. O bloqueio automático preserva os agendamentos e a saída explícita solicita cancelamento.
- [Validação pendente](docs/qa/testes-pendentes.md) da entrega física, do primeiro vínculo com dados novos e dos fluxos em múltiplos aparelhos.

## Fases 5.2 a 5.13

25 de dezembro de 2026 · As fases identificam etapas do desenvolvimento. O Git reúne as mudanças em dois commits, [até a 5.9](https://github.com/lhrangelis/meubolso-app/commit/bbf5a189e96d40053d1a0ab4ca73ba8b153ec316) e [da 5.10 à 5.13](https://github.com/lhrangelis/meubolso-app/commit/1f8939b9e2c8d62e78b231a08f932ec915f35cd5). A última fase com tag no Git é `fase-5.1`.

| Fase | O que mudou |
| --- | --- |
| [5.2](docs/integracoes/pluggy-poc.md) | Primeira leitura do Mercado Pago no Windows, isolada do aplicativo. |
| [5.3](docs/integracoes/pluggy-supabase.md#fase-53--verificação-pessoal-no-supabase) | Verificação da conexão pelo Supabase com acesso restrito ao titular. |
| [5.4](docs/integracoes/pluggy-supabase.md#fase-54--contas-e-saldos) | Consulta de contas e saldos antes de criar ou vincular uma conta. |
| [5.5](docs/integracoes/pluggy-supabase.md#fase-55--primeira-importação-do-extrato) | Importação de até 90 dias de movimentos efetivados, com revisão de coincidências e cálculo do saldo inicial. |
| [5.5.1](docs/integracoes/pluggy-supabase.md#fase-551--revisar-categorias-antes-da-importação) | Revisão das sugestões de categoria antes da confirmação. |
| [5.6](docs/integracoes/pluggy-supabase.md#fase-56--sincronização-automática) | Agendamento de consultas no servidor, com pausa e retomada por conta. |
| [Webhook opcional](docs/integracoes/pluggy-supabase.md#webhook-opcional) | Eventos assinados da Pluggy antecipam a consulta das contas ativas da conexão. |
| [5.7.1](docs/integracoes/pluggy-supabase.md#fase-571--painel-de-open-finance) | Painel com a última tentativa, a próxima consulta e o teste de webhook assinado. |
| [5.7.2 a 5.7.4](docs/integracoes/pluggy-supabase.md#fases-572-a-574--gestão-da-conexão) | Histórico de sincronizações, consulta do consentimento e desvinculação com opção de manter os dados. |
| [5.8](docs/integracoes/pluggy-supabase.md#fase-58--transferências-próprias) | Associação das duas pontas de transferências entre contas próprias. |
| [5.9](docs/integracoes/pluggy-supabase.md#fase-59--regras-pessoais) | Regras pessoais de categorização por descrição. |
| [5.10](docs/integracoes/pluggy-supabase.md#fase-510--conciliação-bancária) | Conciliação do saldo e investigação de diferenças no extrato. |
| [5.11](docs/integracoes/pluggy-supabase.md#fase-511--múltiplas-instituições-no-passport) | Várias instituições no Passport, cada conta com agenda independente. |
| [5.12](docs/integracoes/pluggy-supabase.md#fase-512--avisos-do-open-finance) | Consulta dos últimos 30 avisos bancários do titular e controle de leitura. |
| [5.13](docs/integracoes/pluggy-supabase.md#fase-513--estabilidade-e-validação) | Adiamento durante a atualização da instituição, bloqueio de lotes incompletos e agrupamento de avisos repetidos por até 24 horas. |

A [configuração atual](docs/integracoes/pluggy-supabase.md) inclui a importação automática no vínculo, introduzida em 27 de dezembro.

## 24 de dezembro de 2026 · Fase 5.1

- A versão reúne gestão de faturas, importação CSV e OFX, metas, relatórios, alertas e [lançamentos offline](docs/recursos.md).
- Após o [QA 04](docs/qa/historico/rodada-04-relatorio.md), a correção reforçou o bloqueio por inatividade. A tag `fase-5.1` aponta para o código do APK de QA, versão 1.0.0 (3).
- O responsável pelo projeto concluiu os [testes no Android](docs/qa/historico/rodada-04-reteste-android.md) sem relatar problemas. Os 59 testes automatizados, o lint e a verificação de tipos passaram.
- O Supabase de desenvolvimento já tinha as sete migrações do repositório. A conferência encontrou políticas de segurança por linha ativadas nas 15 tabelas do esquema financeiro.

## 22 de dezembro de 2026 · Fase 5

A [primeira rodada de evolução](docs/historico/execucao-fase-5.md) trouxe contas e categorias personalizáveis, crédito e faturas, séries, arquivos, metas com histórico e análises. O modo escuro passou a guardar a preferência no aparelho ou navegador.

## 21 de dezembro de 2026 · Fase 4.1 revisada após testes no Android

O responsável pelo projeto aprovou o reteste geral no Moto G6 Plus com Android 9 via Expo Go. O [registro de testes](docs/qa/testes-por-fase.md) separa esse resultado dos cenários ainda pendentes.

- Validação de nome obrigatório na meta, visibilidade de senha e acesso compacto à demonstração.
- A aba atual preserva o conteúdo. Na conta pessoal, puxar para baixo nas consultas móveis atualiza os dados sem desmontar a tela.
- O temporizador da conta pessoal é descartado ao sair. A demonstração fica fora do controle de inatividade. Três testes com relógio simulado ampliam a suíte para 18 testes.
- Em Android anterior ao 11, a autenticação local solicita somente biometria forte, evitando a combinação incompatível com a credencial do aparelho. Veja a [documentação do Android](https://developer.android.com/identity/sign-in/biometric-auth).

## 21 de dezembro de 2026 · Fase 4.1 inicial

- Marca MeuBolso, máscara de data, valores brasileiros e conta identificada no extrato consolidado.
- Histórico com data de referência, saldo inicial negativo, remoção de contas vazias e aviso para projeções com poucos dados.
- Planejamento futuro, percentuais unificados, remoção de limite, metas arquiváveis e gastos sem cobertura.
- Ajustes de privacidade, tratamento de saída e preservação de formulários no bloqueio local e em conflitos.
- Histórico das migrações alinhado ao Supabase e suíte ampliada para 15 testes.

## 21 de dezembro de 2026 · Fase 4 · Dashboard e planejamento

- O Dashboard compara receitas, despesas e resultado com o mês anterior. No mês atual, a comparação termina no mesmo dia ou no último dia disponível do mês anterior.
- A aba Saldos exibe seis meses por conta ou no consolidado. Como as contas ainda não têm data de abertura, todo saldo inicial entra na base histórica.
- A partir do dia 7 e até a véspera do fechamento, a projeção desconta do saldo atual a média diária das despesas registradas multiplicada pelos dias restantes. Supõe que não haverá novas receitas ou transferências. Sem despesas, a estimativa fica indisponível.
- Planejamento separa gastos das categorias com limite e sem limite. O alerta considera cada categoria individualmente.

## 21 de dezembro de 2026 · Fase 3 em validação

- Criação e renomeação de categorias pessoais ao adicionar ou editar despesas. Integração com filtros, gráficos e orçamentos.
- Pesquisa por descrição sem distinção de acentos ou caixa.
- Confirmação da gravação antes de fechar o formulário e opção de retornar aos dados preenchidos em caso de falha de comunicação.
- Testes de isolamento, reenvio, edição de transferências e virada de mês.
- Pendente no ambiente de desenvolvimento a revisão do alerta do Supabase Auth sobre proteção contra senhas vazadas desativada.

## 21 de dezembro de 2026 · Fase 2 em validação

- Integração com Supabase Auth por e-mail e senha. Cadastro, confirmação, recuperação, entrada e saída.
- Separação do ambiente de demonstração e dos dados pessoais.
- Persistência relacional de contas, movimentações, orçamentos e metas com políticas por titular. Gravação com controle de revisão.
- Integração de armazenamento seguro e autenticação local para dispositivos compatíveis.
- Validação manual na web de cadastro, recebimento de e-mail, login, nova sessão, persistência de despesa e exclusão.
- [Registro dos testes e pendências](docs/qa/testes-por-fase.md).

## Fase 1 · Fundação e demonstração

- Projeto Expo e TypeScript, navegação com Expo Router e identidade visual compartilhada.
- Painel inicial, extrato, formulário de lançamentos, contas, planejamento e Dashboard com gráficos interativos.
- Dados fictícios de seis meses, cálculos em centavos e separação das transferências próprias.
- Testes de domínio e prévias web em largura de celular.

## Próximos marcos planejados

1. Validar o aplicativo no iPhone e ampliar os testes de concorrência entre aparelhos.
2. Validar a entrega de push no Android com o aplicativo fechado e o encaminhamento após autenticação.
3. Acompanhar o primeiro vínculo de uma conta nova e uma coleta espontânea até a importação e o aviso.
