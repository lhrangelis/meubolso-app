# MeuBolso

[![Demonstração web](https://github.com/lhrangelis/meubolso-app/actions/workflows/demo.yml/badge.svg?branch=main)](https://github.com/lhrangelis/meubolso-app/actions/workflows/demo.yml)
[![Licença MIT](https://img.shields.io/badge/licen%C3%A7a-MIT-087F68)](LICENSE)

Aplicativo de finanças pessoais para acompanhar o saldo das contas, planejar gastos e simular compras antes de registrá-las. Desenvolvido com React Native, Expo, TypeScript e PostgreSQL via Supabase.

**[Abrir a demonstração no navegador](https://lhrangelis.github.io/meubolso-app/)** · Sem cadastro nem instalação, no computador ou no celular. Toque em **Explorar demonstração**: um tour opcional apresenta o app em quatro passos, com dados fictícios.

<p align="center">
  <img src="docs/telas/open-finance/Inicio.png" width="31%" alt="Início com saldo, gasto diário e orçamento de Alimentação" />
  <img src="docs/telas/open-finance/Graficos.png" width="31%" alt="Receitas e despesas de seis meses e gastos por categoria no modo escuro" />
  <img src="docs/telas/open-finance/Planejamento.png" width="31%" alt="Orçamento de dezembro e limites por categoria" />
</p>

*Início, gráficos do Dashboard e planejamento mensal. Capturas da demonstração web em formato de celular (412 × 892), com dados fictícios.*

## Destaques técnicos

- **Isolamento por usuário no banco.** Todas as tabelas do esquema `financas` usam Row Level Security, e a gravação passa por funções SQL que registram uma revisão a cada alteração para detectar conflitos entre aparelhos.
- **Regras financeiras separadas da interface.** Saldos, faturas, parcelas e projeções ficam em [src/domain](src/domain), em TypeScript sem dependência do React e com valores em centavos inteiros.
- **Uso offline.** Uma fila por usuário guarda lançamentos feitos sem conexão e usa recibos para evitar duplicidade no reenvio.
- **Open Finance.** Edge Functions consultam a Pluggy, e o app ajuda a conciliar saldos, identificar transferências próprias e revisar possíveis duplicatas.
- **Testes sem serviços externos.** 112 testes cobrem o domínio, as funções do servidor e as migrações SQL, executadas em um PostgreSQL em memória com PGlite. Testes de interface percorrem a demonstração no navegador com Playwright.
- **Publicação automática.** Tipos, lint, testes e fluxos de interface precisam passar antes de a demonstração ser publicada no GitHub Pages.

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

Veja os [roteiros e detalhes de uso](docs/guia-de-uso.md).

## Tecnologias

| Camada | Tecnologia |
| --- | --- |
| Interface e navegação | Expo SDK 58, React Native 0.88, TypeScript e Expo Router |
| Visualizações | React Native SVG e componentes próprios |
| Acesso pessoal | Supabase Auth, Expo SecureStore e LocalAuthentication |
| Persistência | PostgreSQL, funções SQL e políticas por usuário |
| Integrações | Pluggy Passport, Supabase Edge Functions, Cron, Expo Notifications e Firebase Cloud Messaging |
| Qualidade | TypeScript estrito, ESLint, Node Test Runner, PGlite e Playwright |

## Estrutura do projeto

```text
src/
├── app/           Rotas e telas (Expo Router)
├── features/      Código por funcionalidade: acesso, contas, lançamentos, análises, Open Finance...
├── components/    Componentes visuais compartilhados
├── state/         Estado financeiro e tema
├── domain/        Regras financeiras, sem interface
└── backend/       Supabase, sessão, cache e fila offline
supabase/
├── functions/     Edge Functions
└── migrations/    Esquema, políticas e funções SQL
tests/             Testes automatizados
docs/              Arquitetura, configuração e registros de QA
```

A [arquitetura](docs/arquitetura.md) explica o fluxo dos dados, o modelo relacional e as regras de cálculo.

## Executar localmente

Requisitos: Git, Node.js 24 e npm.

```bash
git clone https://github.com/lhrangelis/meubolso-app.git
cd meubolso-app
npm ci
npm run preview
```

Abra [localhost:3000](http://localhost:3000) e escolha **Explorar demonstração**. Ela dispensa credenciais. No PowerShell, use `npm.cmd` se a execução de scripts estiver bloqueada.

Para usar uma conta pessoal com o seu próprio Supabase, siga o [guia de configuração](docs/configuracao.md).

## Verificar o projeto

```bash
npm run check
```

O comando executa a verificação de tipos, o lint e os testes. Também é possível rodar cada etapa com `npm run typecheck`, `npm run lint` e `npm test`.

Os testes de interface usam a versão web gerada e o Google Chrome instalado:

```bash
npm run demo:build
npm run test:e2e
```

## Situação do projeto

A demonstração web está disponível para teste. O modo pessoal, o Open Finance e as notificações no Android 1.0.0 (4) estão em validação, e os [testes pendentes em aparelhos](docs/qa/testes-pendentes.md) estão registrados. A gestão do Open Finance fica restrita ao ambiente de desenvolvimento.

## Documentação

- [Índice completo](docs/README.md)
- [Arquitetura e regras financeiras](docs/arquitetura.md)
- [Configuração e acesso](docs/configuracao.md)
- [Histórico de versões e evolução das telas](CHANGELOG.md)
- [Como contribuir](CONTRIBUTING.md)

## Licença e autoria

Projeto de portfólio de [Luís Angelis](https://github.com/lhrangelis), distribuído sob a [licença MIT](LICENSE).
