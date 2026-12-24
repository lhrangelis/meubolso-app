# MeuBolso

Aplicativo de finanças pessoais para acompanhar saldos, registrar despesas e entender para onde vai o dinheiro. O projeto reúne uma interface em React Native e uma camada de persistência em PostgreSQL com Supabase Auth.

**Fase 5.1 · Testes concluídos no Android · validação no iPhone pendente**

[Histórico de versões](CHANGELOG.md) · [Tags no GitHub](https://github.com/lhrangelis/meubolso-app/tags) · [Comparar a primeira demonstração com a Fase 4.1](https://github.com/lhrangelis/meubolso-app/compare/primeira-demo...fase-4.1)

<p align="center">
  <img src="docs/telas/Inicio.png" width="30%" alt="Início com saldo consolidado e orçamento de alimentação" />
  <img src="docs/telas/Dashboard.png" width="30%" alt="Receitas e despesas dos últimos seis meses" />
  <img src="docs/telas/Categorias.png" width="30%" alt="Distribuição de gastos por categoria e participação percentual" />
</p>

As imagens mostram a versão web em largura de celular com dados fictícios. As capturas são anteriores à adoção do nome MeuBolso na interface.

## Modo escuro

Toque na lua ao lado da marca na tela de acesso ou no Início. Toque no sol para voltar ao tema claro. A preferência vale para o navegador ou aparelho, incluindo a demonstração. O primeiro acesso usa o tema claro.

## Recursos da versão atual

O [registro de execução](docs/execucao/EXECUTION_LOG.md) reúne o roteiro de teste e as limitações. O [roteiro de reteste no Android](docs/qa/CHECKLIST_ANDROID_0e72678.md) cobre o APK de QA. A sincronização bancária da demonstração usa dados fictícios.

- **Contas** permite arquivar, personalizar e cadastrar cartões. As faturas podem ser fechadas, reabertas antes do pagamento e baixadas integralmente.
- **Adicionar** aceita categorias de receita ou despesa, regras por descrição, vencimentos, recorrências e parcelas.
- **Extrato** reúne pendências, filtros, reclassificação em lote, prévia CSV e OFX e exportação CSV.
- **Planejar** copia limites, alerta sobre o consumo e registra o histórico e o prazo das metas.
- **Dashboard → Análises** oferece período personalizado, comparações, patrimônio e previsão de caixa.

O projeto Supabase de desenvolvimento está atualizado com as sete migrações. Consulte a [configuração](docs/configuracao.md) e o [roteiro de acesso para QA](docs/supabase-qa.md). As capturas e o aceite da Fase 4.1 abaixo correspondem à versão anterior.

## Referência dos saldos

Em Contas, informe a data e o saldo **no início daquele dia**, antes de qualquer lançamento. O saldo pode ser negativo. Ao atualizar uma conta antiga, escolha uma data igual ou anterior ao primeiro movimento. Instalações existentes precisam da [terceira migração](supabase/migrations/20261221200814_referencia_e_planejamento.sql) antes de usar a Fase 4.1. Consulte a [configuração](docs/configuracao.md) para evitar reaplicar scripts anteriores.

## Experimentar sem cadastro

Com Git, Node.js 24 e npm instalados, execute os comandos abaixo no PowerShell.

```powershell
git clone https://github.com/lhrangelis/meubolso-app.git
cd meubolso-app
npm.cmd ci
npm.cmd run preview
```

Abra [localhost:3000](http://localhost:3000) e escolha **Explorar demonstração**. Os exemplos cobrem seis meses e ficam em memória. Recarregar a página restaura os dados iniciais. Em outros terminais, use `npm` no lugar de `npm.cmd`.

**Experimente este fluxo** — No Dashboard, selecione um mês e toque na categoria Alimentação. Confira os lançamentos que compõem o total no Extrato. Registre uma nova despesa no mesmo mês e veja o impacto em Planejar.

## Funcionalidades

| Área | O que é possível fazer |
| --- | --- |
| Início | Ver saldo consolidado, receitas, despesas, orçamento em destaque e lançamentos recentes. |
| Extrato | Buscar pela descrição, filtrar por conta, mês, tipo e categoria, editar e excluir registros. |
| Adicionar | Registrar receita, despesa ou transferência entre contas próprias. Criar e renomear categorias de despesa em **Gerenciar categorias**. |
| Dashboard | Comparar períodos em Fluxo e consultar seis meses de saldos e a projeção de fechamento em Saldos. |
| Planejar | Definir ou remover limites para até 12 meses à frente. Criar metas com nome obrigatório, atualizar o progresso, arquivar e reativar. |
| Contas | Definir saldo inicial e data de referência, consultar extratos e excluir contas vazias sem movimentações. |

<p align="center">
  <img src="docs/telas/Extrato.png" width="23%" alt="Extrato de movimentações" />
  <img src="docs/telas/Adicionar.png" width="23%" alt="Formulário de lançamento" />
  <img src="docs/telas/Planejamento.png" width="23%" alt="Orçamentos mensais" />
  <img src="docs/telas/Contas.png" width="23%" alt="Saldos de duas contas" />
</p>

## Desenvolvimento

| Camada | Tecnologia |
| --- | --- |
| Interface e navegação | Expo SDK 58, React Native 0.88, TypeScript e Expo Router |
| Visualizações | React Native SVG e componentes próprios |
| Acesso pessoal | Supabase Auth, Expo SecureStore e LocalAuthentication |
| Persistência | PostgreSQL, funções SQL e políticas por usuário |
| Qualidade | TypeScript estrito, ESLint, Node Test Runner e PGlite |

O modo pessoal começa com saldo zero. Depois da migração de fluxo local, os lançamentos podem ser salvos offline e enviados automaticamente ao reconectar. As demais alterações exigem conexão. Para consultar mudanças de outro dispositivo, atualize os dados. No celular, puxe a tela de consulta para baixo a partir do topo. Na web, use **Atualizar dados** no Início. O modo demonstração e o modo pessoal têm estados separados. A integração bancária via Pluggy Passport está no planejamento.

## Documentação

- [Índice da documentação e relatórios de QA](docs/README.md)
- [Segunda rodada local, regras de cálculo, alertas e espaços compartilhados](docs/evolucao-local.md)
- [Instalação, Supabase, autenticação e dispositivos](docs/configuracao.md)
- [Arquitetura, modelo de dados e regras financeiras](docs/arquitetura.md)
- [Testes executados e roteiro de validação física](docs/testes.md)
- [Histórico de versões, notas de cada fase e próximos marcos](CHANGELOG.md)

## Verificar o projeto

```powershell
npm.cmd run typecheck
npm.cmd run lint
npm.cmd test
npx.cmd expo export --platform all
```

Os testes cobrem cálculos financeiros, inatividade e persistência em PostgreSQL local em memória. A suíte dispensa credenciais. A exportação verifica os pacotes JavaScript para Android, iOS e web. A instalação e a execução em aparelhos são verificadas separadamente.

Projeto de portfólio de [lhrangelis](https://github.com/lhrangelis). Consulte a [licença incluída no projeto](LICENSE).
