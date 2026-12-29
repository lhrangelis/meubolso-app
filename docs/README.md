# Documentação do MeuBolso

[Voltar ao projeto](../README.md) · [Histórico de versões e capturas](../CHANGELOG.md)

## Desenvolvimento

| Para | Consulte |
| --- | --- |
| Executar o app e configurar o Supabase | [Configuração e acesso](configuracao.md) |
| Configurar a entrada com Google | [OAuth e retornos para web e celular](LOGIN_GOOGLE.md) |
| Consultar as fases 5.2 a 5.13 | [Evolução da integração](../CHANGELOG.md#fases-52-a-513) · [Prova de conceito no Windows](pluggy-poc.md) |
| Conectar um banco e entender a automação | [Pluggy Passport, conciliação e avisos](pluggy-supabase.md) |
| Validar notificações com o app fechado | [APK e Firebase](build-qa-android.md) · [Teste de entrega](qa/TESTES_PENDENTES.md) |
| Entender os cálculos e o modelo de dados | [Arquitetura e regras financeiras](arquitetura.md) |
| Consultar as etapas das fases 5 e 5.1 | [Primeira etapa](execucao/EXECUTION_LOG.md) · [Segunda etapa](execucao/EXECUTION_LOG2.md) · [Recursos e limitações](evolucao-local.md) |

## Testes e validação

[Roteiro de pendências](qa/ROTEIRO.md) · Correção de interface, propostas de recursos, testes físicos no Android e testes gerais no BlueStacks.

**[Checklist atual · Android 1.0.0 (4), web, iPhone e Open Finance](qa/TESTES_PENDENTES.md)** · 38 cenários agrupados por dependência. Comece por P01 a P04 para testar o push.

[Registro histórico da fase 5.13](qa/old/TESTES_PENDENTES_5_13.md) · As instruções e o estado das conexões daquele levantamento pertencem à versão anterior.

Execute `npm.cmd test` na raiz para rodar a [suíte automatizada](../tests). O [registro de testes](testes.md) reúne os resultados das fases anteriores e os cenários de validação manual.

Para testar no Android, consulte os [perfis de build e APKs](build-qa-android.md), prepare o [ambiente de QA](supabase-qa.md) e siga o [checklist do aparelho](checklist-android.md) junto com o roteiro da rodada.

| Rodada | Roteiro | Resultado | Correções |
| --- | --- | --- | --- |
| 01 | - | [Relatório](qa/old/QA_REPORT.md) | [Instruções](qa/old/PROMPT_DEV_QA.md) · [Correções](qa/old/DEV_FIX_REPORT.md) |
| 02 | [Roteiro](qa/old/PROMPT_QA.md) | [Relatório](qa/old/QA_REPORT_02.md) | [Correções](qa/old/DEV_FIX_REPORT_02.md) |
| 03 | [Roteiro](qa/old/PROMPT_QA_03.md) | [Relatório](qa/old/QA_REPORT_03.md) | [Correções](qa/old/DEV_FIX_REPORT_03.md) |
| 04 | [Roteiro](qa/old/PROMPT_QA_04.md) | [Relatório inicial](qa/old/QA_REPORT_04.md) | [Pendências da rodada](qa/old/PENDENCIAS_ANDROID_QA04.md) · [Reteste no Android](qa/old/CHECKLIST_ANDROID_0e72678.md) |

O relatório da rodada 04 registra o problema de inatividade anterior à correção. O [aceite da Fase 5.1](../CHANGELOG.md#fase-51) foi registrado após o reteste do APK de QA do commit `0e72678`. A validação no iPhone continua pendente.

O checklist vigente fica em [qa/](qa/). Os roteiros, relatórios e registros de correções das rodadas anteriores ficam em [qa/old/](qa/old/). Os ZIPs com capturas e arquivos de teste ficam em `docs/qa/evidencias/`, fora do Git. Consulte as [capturas atuais](telas/open-finance/), a [galeria da Fase 5.1](telas/fase-5.1/) e as [telas anteriores](historico/).
