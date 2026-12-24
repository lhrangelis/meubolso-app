# MeuBolso

Aplicativo de finanças pessoais para acompanhar o saldo das contas, planejar gastos e simular compras antes de registrá-las. Desenvolvido com React Native, Expo e PostgreSQL via Supabase.

**Fase 5.1** · [Reteste concluído no Android](docs/qa/CHECKLIST_ANDROID_0e72678.md) · Validação no iPhone pendente

[Histórico de versões](CHANGELOG.md) · [Tags no GitHub](https://github.com/lhrangelis/meubolso-app/tags) · [Da primeira demonstração à Fase 5.1](https://github.com/lhrangelis/meubolso-app/compare/564256f57524f5cc3263142912f310041e2f72bf...0e7267859ea5dfa27d138e541327b1f6a9eb7733)

<p align="center">
  <img src="docs/telas/fase-5.1/Inicio.png" width="31%" alt="Início com saldo, gasto diário e orçamento de Alimentação" />
  <img src="docs/telas/fase-5.1/Graficos.png" width="31%" alt="Receitas e despesas de seis meses e gastos por categoria no modo escuro" />
  <img src="docs/telas/fase-5.1/Planejamento.png" width="31%" alt="Orçamento de dezembro e limites por categoria" />
</p>

*Início, gráficos do Dashboard e planejamento mensal. Capturas da demonstração web em formato de celular (390 × 844), com dados fictícios.*

## Experimentar sem cadastro

Com Git, Node.js 24 e npm instalados, execute os comandos abaixo no PowerShell.

```powershell
git clone https://github.com/lhrangelis/meubolso-app.git
cd meubolso-app
npm.cmd ci
npm.cmd run preview
```

Abra [localhost:3000](http://localhost:3000) e escolha **Explorar demonstração**. Os exemplos cobrem seis meses e ficam em memória. Recarregar a página restaura os dados iniciais. Em outros terminais, use `npm` no lugar de `npm.cmd`.

### Simule uma compra em três parcelas

1. No Início, toque em **Como calculamos** para conferir o valor disponível por dia.
2. Abra **E se eu comprar? Simular despesa**, informe `450,00` e selecione **Parcelado**.
3. Escolha três parcelas e compare os saldos previstos para os próximos seis meses. Para testar sem gravar, saia da simulação sem converter a compra em lançamento.

[Ver a simulação em imagens](CHANGELOG.md#fase-51) · Para alternar entre os temas claro e escuro, toque na lua ou no sol no Início ou na tela de acesso.

## Funcionalidades

| Área | O que é possível fazer |
| --- | --- |
| Início | Conferir o saldo consolidado, o orçamento em destaque e o valor disponível por dia. |
| Adicionar | Registrar receitas, despesas e transferências, criar recorrências, parcelar compras e organizar lançamentos por categorias e tags. |
| Extrato | Filtrar pendências, reclassificar em lote, importar CSV ou OFX e exportar a seleção em CSV ou PDF. |
| Dashboard | Comparar meses, projetar saldos, analisar gastos por tag e gerar relatórios por período ou ano. |
| Planejar | Definir limites por categoria, copiá-los para o próximo mês e acompanhar metas com prazo e histórico. |
| Contas | Definir saldos iniciais, cadastrar cartões e acompanhar faturas, pagamentos parciais, estornos e antecipações. |

<p align="center">
  <img src="docs/telas/fase-5.1/Adicionar.png" width="31%" alt="Lançamento com categorias, tags e centros de custo" />
  <img src="docs/telas/fase-5.1/Arquivos.png" width="31%" alt="Extrato com opções de exportar a seleção e importar CSV ou OFX" />
  <img src="docs/telas/fase-5.1/Analises.png" width="31%" alt="Análises por período com relatório anual e opção de PDF" />
</p>

*Da esquerda para a direita, cadastro de lançamento, importação e exportação no Extrato e relatórios do Dashboard.*

## Conta pessoal e sincronização

- **Saldo inicial.** Informe o saldo no início da data de referência, antes da primeira movimentação do dia. O valor pode ser negativo.
- **Uso offline.** O primeiro acesso requer conexão. Depois, alterações de lançamentos podem aguardar envio na fila local. Confira a sincronização antes de limpar os dados do aplicativo. Cadastros e pagamentos de faturas exigem conexão.
- **Espaços compartilhados.** Cada pessoa escolhe quais saldos, limites de cartão ou tetos de categoria compartilhar para consulta. O histórico de movimentações permanece privado.
- **Alertas.** O aplicativo oferece agendamento local no Android. O serviço de envio remoto não foi ativado nesta etapa.

Para configurar um ambiente pessoal, consulte as [sete migrações e as instruções de acesso](docs/configuracao.md). A integração bancária via Pluggy Passport está planejada. As sincronizações bancárias exibidas na demonstração são fictícias.

## Desenvolvimento

| Camada | Tecnologia |
| --- | --- |
| Interface e navegação | Expo SDK 58, React Native 0.88, TypeScript e Expo Router |
| Visualizações | React Native SVG e componentes próprios |
| Acesso pessoal | Supabase Auth, Expo SecureStore e LocalAuthentication |
| Persistência | PostgreSQL, funções SQL e políticas por usuário |
| Qualidade | TypeScript estrito, ESLint, Node Test Runner e PGlite |

## Documentação

- [Índice da documentação e relatórios de QA](docs/README.md)
- [Simulação, uso offline, alertas e espaços compartilhados](docs/evolucao-local.md)
- [Instalação, Supabase, autenticação e dispositivos](docs/configuracao.md)
- [Arquitetura, modelo de dados e regras financeiras](docs/arquitetura.md)
- [Testes das fases anteriores e validação física](docs/testes.md)
- [Histórico de versões, notas de cada fase e próximos marcos](CHANGELOG.md)

## Verificar o projeto

```powershell
npm.cmd run typecheck
npm.cmd run lint
npm.cmd test
npx.cmd expo export --platform all
```

Os 59 testes da Fase 5.1 cobrem cálculos financeiros, inatividade, temas e persistência em PostgreSQL em memória, entre outros cenários. A suíte dispensa credenciais. A exportação verifica os pacotes JavaScript para Android, iOS e web. A instalação e a execução em aparelhos são verificadas separadamente.

Projeto de portfólio de [lhrangelis](https://github.com/lhrangelis). Consulte a [licença incluída no projeto](LICENSE).
