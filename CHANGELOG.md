# Histórico de versões do MeuBolso

[Voltar ao README](README.md)

[Evolução das telas](#evolução-das-telas) · [Linha do tempo](#linha-do-tempo) · [Próximos marcos](#próximos-marcos-planejados)

## Evolução das telas

Como mudou o registro de um almoço de **R$ 45,00**? Nas duas primeiras versões, o mesmo exemplo mostra o que mudou no formulário e no saldo. Na Fase 4.1, a demonstração já permite acompanhar o impacto dos gastos no orçamento e na projeção do mês.

*Capturas da versão web em formato de celular (390 × 844), com dados fictícios. As duas primeiras etapas foram reproduzidas a partir dos commits originais.*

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

[Comparar o código da primeira demonstração com a Fase 4.1](https://github.com/lhrangelis/meubolso-app/compare/primeira-demo...fase-4.1)

## Linha do tempo

Em 21 de dezembro de 2026, o MeuBolso evoluiu de um formulário de despesas com saldo em memória para um aplicativo com contas pessoais, planejamento e projeções. A Fase 5.1 consolida os recursos testados no Android antes da integração bancária.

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
| [Fase 5.1](https://github.com/lhrangelis/meubolso-app/tree/0e72678) | Cartões, modo escuro, fila offline, espaços compartilhados e bloqueio por inatividade. | [0e72678](https://github.com/lhrangelis/meubolso-app/commit/0e72678) |

### Comparar etapas

- [Da primeira demonstração à Fase 1](https://github.com/lhrangelis/meubolso-app/compare/primeira-demo...fase-1) — veja como o registro de despesas passou a alimentar o extrato e os gráficos.
- [Da Fase 1 à Fase 2](https://github.com/lhrangelis/meubolso-app/compare/fase-1...fase-2) — acompanhe a introdução de autenticação, tabelas e políticas de acesso por usuário.
- [Da Fase 4 à revisão da Fase 4.1](https://github.com/lhrangelis/meubolso-app/compare/fase-4...fase-4.1) — confira os ajustes de saldo histórico e os testes de inatividade.

As notas abaixo detalham as fases da mais recente para a mais antiga.

## 24 de dezembro de 2026 · Fase 5.1

- A versão reúne gestão de faturas, importação CSV e OFX, metas, relatórios, alertas e [lançamentos offline](docs/evolucao-local.md).
- O responsável pelo projeto concluiu os [testes no Android](docs/qa/CHECKLIST_ANDROID_0e72678.md) sem relatar problemas. Os 59 testes automatizados, o lint e a verificação de tipos passaram.
- O Supabase de desenvolvimento já tinha as sete migrações do repositório. A conferência encontrou políticas de segurança por linha ativadas nas 15 tabelas do esquema financeiro.

## 22 de dezembro de 2026 · Revisão local da branch features

A [primeira rodada de evolução](docs/execucao/EXECUTION_LOG.md) trouxe contas e categorias personalizáveis, crédito e faturas, séries, arquivos, metas com histórico e análises.

## 21 de dezembro de 2026 · Fase 4.1 revisada após testes no Android

O responsável pelo projeto aprovou o reteste geral no Moto G6 Plus com Android 9 via Expo Go. O [registro de testes](docs/testes.md) separa esse resultado dos cenários ainda pendentes.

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
- [Registro dos testes e pendências](docs/testes.md).

## Fase 1 · Fundação e demonstração

- Projeto Expo e TypeScript, navegação com Expo Router e identidade visual compartilhada.
- Painel inicial, extrato, formulário de lançamentos, contas, planejamento e Dashboard com gráficos interativos.
- Dados fictícios de seis meses, cálculos em centavos e separação das transferências próprias.
- Testes de domínio e prévias web em largura de celular.

## Próximos marcos planejados

1. Validar o aplicativo no iPhone e ampliar os testes de concorrência entre aparelhos.
2. Testar a leitura de contas, saldos e até 90 dias de transações pela API pessoal da Pluggy em ambiente isolado.
3. Implementar conciliação e atualização bancária com credenciais mantidas exclusivamente no servidor.
