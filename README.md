# MeuBolso

Aplicativo de finanças pessoais para acompanhar o saldo das contas, planejar gastos e simular compras antes de registrá-las. Desenvolvido com React Native, Expo e PostgreSQL via Supabase.

**[Abrir a demonstração no navegador](https://lhrangelis.github.io/meubolso-app/)** · Sem cadastro nem instalação, no computador ou no celular. Usa dados fictícios.

**Open Finance e notificações** · Android 1.0.0 (4) em validação · [38 cenários de teste](docs/qa/TESTES_PENDENTES.md)

[Histórico de versões](CHANGELOG.md) · [Tags no GitHub](https://github.com/lhrangelis/meubolso-app/tags) · [Comparar com a Fase 5.1](https://github.com/lhrangelis/meubolso-app/compare/0e7267859ea5dfa27d138e541327b1f6a9eb7733...41d15298cb41b11a01764096a8bd833f0d0ab319)

<p align="center">
  <img src="docs/telas/open-finance/Inicio.png" width="31%" alt="Início com saldo, gasto diário e orçamento de Alimentação" />
  <img src="docs/telas/open-finance/Graficos.png" width="31%" alt="Receitas e despesas de seis meses e gastos por categoria no modo escuro" />
  <img src="docs/telas/open-finance/Planejamento.png" width="31%" alt="Orçamento de dezembro e limites por categoria" />
</p>

*Início, gráficos do Dashboard e planejamento mensal. Capturas da demonstração web em formato de celular (412 × 892), com dados fictícios.*

## Experimentar sem cadastro

Abra a [demonstração online](https://lhrangelis.github.io/meubolso-app/) e toque em **Explorar demonstração**. Um tour opcional apresenta o app em quatro passos.

Para executar no seu computador, com Git, Node.js 24 e npm instalados, use os comandos abaixo no PowerShell.

```powershell
git clone https://github.com/lhrangelis/meubolso-app.git
cd meubolso-app
npm.cmd ci
npm.cmd run preview
```

Abra [localhost:3000](http://localhost:3000) e escolha **Explorar demonstração**. Os exemplos cobrem seis meses e ficam em memória. Recarregar a página restaura os lançamentos iniciais. As preferências do sino ficam neste dispositivo. Em outros terminais, use `npm` no lugar de `npm.cmd`.

### Explore a central de notificações

Toque no sino do Início. Abra **Preferências**, desative **Nova despesa** e volte à lista para conferir o contador. Reative a opção para ver os avisos novamente. A demonstração usa dados fictícios e dispensa uma conexão bancária.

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
| Calendário | Ver entradas, contas, faturas e prazos de metas por dia, com o menor saldo previsto do mês. |
| Planejar | Definir limites por categoria, copiá-los para o próximo mês e acompanhar metas com prazo e histórico. |
| Contas | Definir saldos iniciais, cadastrar cartões e acompanhar faturas, pagamentos parciais, estornos e antecipações. |
| Open Finance | Vincular contas pelo Pluggy Passport, importar o histórico, conferir divergências e identificar transferências próprias no ambiente de desenvolvimento. |
| Notificações | Filtrar avisos bancários, marcar como lidos e escolher alertas de Pix, despesas, saldo, orçamento, metas, resumo mensal e aumentos recorrentes. |

<p align="center">
  <img src="docs/telas/open-finance/Adicionar.png" width="31%" alt="Lançamento com categorias, tags e centros de custo" />
  <img src="docs/telas/open-finance/Arquivos.png" width="31%" alt="Extrato com opções de exportar a seleção e importar CSV ou OFX" />
  <img src="docs/telas/open-finance/Analises.png" width="31%" alt="Análises por período com relatório anual e opção de PDF" />
</p>

*Da esquerda para a direita, cadastro de lançamento, importação e exportação no Extrato e relatórios do Dashboard.*

## Conta pessoal e sincronização

- **Acesso.** Entre por e-mail e senha ou pelo Google. O MeuBolso verifica a sessão ao abrir e oferece desbloqueio biométrico em aparelhos compatíveis.
- **Saldo inicial.** Informe o saldo no início da data de referência, antes da primeira movimentação do dia. O valor pode ser negativo.
- **Uso offline.** O primeiro acesso requer conexão. Depois, alterações de lançamentos podem aguardar envio na fila local. Confira a sincronização antes de limpar os dados do aplicativo. Cadastros e pagamentos de faturas exigem conexão.
- **Exclusão de conta.** No fim do Início, apague o acesso e os dados em definitivo após confirmar sua identidade. Veja [o que é removido](docs/configuracao.md#exclusão-de-conta).
- **Privacidade e termos.** Consulte os dois textos na tela de acesso ou no fim do Início. Quem instala o projeto informa o [próprio nome e contato](docs/configuracao.md#privacidade-e-termos).
- **Espaços compartilhados.** Cada pessoa escolhe quais saldos, limites de cartão ou tetos de categoria compartilhar para consulta. O histórico de movimentações permanece privado.

<p align="center">
  <img src="docs/telas/open-finance/Acesso.png" width="31%" alt="Entrada por e-mail ou Google e acesso à demonstração" />
  <img src="docs/telas/open-finance/Bancos.png" width="31%" alt="Seleção da instituição no cadastro de conta" />
  <img src="docs/telas/open-finance/Avisos.png" width="31%" alt="Central de notificações com filtro de Open Finance" />
</p>

*Acesso, escolha do banco e central de notificações. A escolha do logotipo identifica a conta no app. A autorização de acesso ao extrato é feita pelo Passport.*

### Como funciona a integração bancária

Na prévia de desenvolvimento, o titular configurado abre **Contas → Open Finance → Adicionar instituição**. O link ou QR Code leva ao Passport para autorizar a instituição. Ao confirmar **Vincular e sincronizar**, o MeuBolso consulta até 90 dias de movimentos efetivados e ativa a agenda daquela conta.

O servidor importa os dados que a Pluggy disponibiliza. A atualização pode demorar. Quando o saldo diverge ou há risco de duplicação, o lote fica para revisão. Reconectar a mesma conta mantendo o histórico preserva as referências usadas para evitar duplicatas.

### Quais avisos chegam com o aplicativo fechado?

| Tipo | Comportamento |
| --- | --- |
| Contas, faturas e resumo semanal | Agendamento local ou remoto no celular, às 9h. |
| Open Finance | Avisos na central e envio remoto opcional com texto genérico. A importação manual aparece apenas na central. |
| Pix, despesas, orçamento, saldo, metas, resumo mensal e recorrências | Calculados quando o app atualiza os dados. A exibição local no celular é opcional. |

O serviço de push Android está configurado no ambiente de desenvolvimento. A entrega com a build 4 ainda aguarda [teste no aparelho](docs/qa/TESTES_PENDENTES.md). O painel de gestão bancária é restrito ao modo de desenvolvimento. A central de avisos também está disponível no APK de QA.

## Desenvolvimento

| Camada | Tecnologia |
| --- | --- |
| Interface e navegação | Expo SDK 58, React Native 0.88, TypeScript e Expo Router |
| Visualizações | React Native SVG e componentes próprios |
| Acesso pessoal | Supabase Auth, Expo SecureStore e LocalAuthentication |
| Persistência | PostgreSQL, funções SQL e políticas por usuário |
| Integrações | Pluggy Passport, Supabase Edge Functions, Cron, Expo Notifications e Firebase Cloud Messaging |
| Qualidade | TypeScript estrito, ESLint, Node Test Runner e PGlite |

## Documentação

- [Índice da documentação e relatórios de QA](docs/README.md)
- [Simulação, uso offline, alertas e espaços compartilhados](docs/evolucao-local.md)
- [Instalação, Supabase, autenticação e dispositivos](docs/configuracao.md)
- [Login com Google](docs/LOGIN_GOOGLE.md) · [Open Finance e sincronização](docs/pluggy-supabase.md)
- [Build Android e push](docs/build-qa-android.md) · [Checklist atual](docs/qa/TESTES_PENDENTES.md)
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

Os 96 testes cobrem regras financeiras, sessão, temas, persistência em PostgreSQL em memória, sincronização bancária, fila de push e recibos simulados. A suíte dispensa credenciais. A exportação verifica os pacotes JavaScript para Android, iOS e web. A instalação e a execução em aparelhos são verificadas separadamente.

Projeto de portfólio de [lhrangelis](https://github.com/lhrangelis). Consulte a [licença incluída no projeto](LICENSE).
