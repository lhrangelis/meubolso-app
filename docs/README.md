# Documentação do MeuBolso

[Voltar ao projeto](../README.md) · [Histórico de versões e capturas](../CHANGELOG.md)

## Desenvolvimento

| Para | Consulte |
| --- | --- |
| Usar os recursos da demonstração e da conta pessoal | [Guia de uso](guia-de-uso.md) · [Simulação, uso offline, alertas e espaços](recursos.md) |
| Contribuir com o código | [Branches, commits e organização das pastas](../CONTRIBUTING.md) |
| Executar o app e configurar o Supabase | [Configuração e acesso](configuracao.md) |
| Configurar a entrada com Google | [OAuth e retornos para web e celular](integracoes/login-google.md) |
| Consultar as fases 5.2 a 5.13 | [Evolução da integração](../CHANGELOG.md#fases-52-a-513) · [Prova de conceito no Windows](integracoes/pluggy-poc.md) |
| Conectar um banco e entender a automação | [Pluggy Passport, conciliação e avisos](integracoes/pluggy-supabase.md) |
| Validar notificações com o app fechado | [APK e Firebase](qa/build-android.md) · [Teste de entrega](qa/testes-pendentes.md) |
| Entender os cálculos e o modelo de dados | [Arquitetura e regras financeiras](arquitetura.md) |
| Consultar as etapas das fases 5 e 5.1 | [Primeira etapa](historico/execucao-fase-5.md) · [Segunda etapa](historico/execucao-fase-5.1.md) · [Recursos e limitações](recursos.md) |

## Testes e validação

[Roteiro de pendências](qa/roteiro.md) · Correção de interface, propostas de recursos, testes físicos no Android e testes gerais no BlueStacks.

**[Checklist atual · Android 1.0.0 (4), web, iPhone e Open Finance](qa/testes-pendentes.md)** · 38 cenários agrupados por dependência. Comece por P01 a P04 para testar o push.

[Registro histórico da fase 5.13](qa/historico/fase-5.13-testes-pendentes.md) · As instruções e o estado das conexões daquele levantamento pertencem à versão anterior.

Execute `npm.cmd test` na raiz para rodar a [suíte automatizada](../tests). O [registro de testes](qa/testes-por-fase.md) reúne os resultados das fases anteriores e os cenários de validação manual.

Para testar no Android, consulte os [perfis de build e APKs](qa/build-android.md), prepare o [ambiente de QA](qa/ambiente-supabase.md) e siga o [checklist do aparelho](qa/checklist-android.md) junto com o roteiro da rodada.

| Rodada | Roteiro | Resultado | Correções |
| --- | --- | --- | --- |
| 01 | - | [Relatório](qa/historico/rodada-01-relatorio.md) | Instruções · [Correções](qa/historico/rodada-01-correcoes.md) |
| 02 | Roteiro | [Relatório](qa/historico/rodada-02-relatorio.md) | [Correções](qa/historico/rodada-02-correcoes.md) |
| 03 | Roteiro | [Relatório](qa/historico/rodada-03-relatorio.md) | [Correções](qa/historico/rodada-03-correcoes.md) |
| 04 | Roteiro | [Relatório inicial](qa/historico/rodada-04-relatorio.md) | [Pendências da rodada](qa/historico/rodada-04-pendencias-android.md) · [Reteste no Android](qa/historico/rodada-04-reteste-android.md) |

O relatório da rodada 04 registra o problema de inatividade anterior à correção. O [aceite da Fase 5.1](../CHANGELOG.md#fase-51) foi registrado após o reteste do APK de QA do commit `0e72678`. A validação no iPhone continua pendente.

O checklist vigente fica em [qa/](qa/). Os roteiros, relatórios e registros de correções das rodadas anteriores ficam em [qa/historico/](qa/historico/). Os ZIPs com capturas e arquivos de teste ficam em `docs/qa/evidencias/`, fora do Git. Consulte as [capturas atuais](telas/open-finance/), a [galeria da Fase 5.1](telas/fase-5.1/) e as [telas anteriores](historico/).
