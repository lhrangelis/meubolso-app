# Documentação do MeuBolso

[Voltar ao projeto](../README.md) · [Histórico de versões e capturas](../CHANGELOG.md)

## Desenvolvimento

| Para | Consulte |
| --- | --- |
| Executar o app e configurar o Supabase | [Configuração e acesso](configuracao.md) |
| Entender os cálculos e o modelo de dados | [Arquitetura e regras financeiras](arquitetura.md) |
| Consultar as etapas das fases 5 e 5.1 | [Primeira etapa](execucao/EXECUTION_LOG.md) · [Segunda etapa](execucao/EXECUTION_LOG2.md) · [Recursos e limitações](evolucao-local.md) |

## Testes e validação

Execute `npm.cmd test` na raiz para rodar a [suíte automatizada](../tests). O [registro de testes](testes.md) reúne os resultados das fases anteriores e os cenários de validação manual.

Para testar no Android, consulte os [perfis de build e APKs](build-qa-android.md), prepare o [ambiente de QA](supabase-qa.md) e siga o [checklist do aparelho](checklist-android.md) junto com o roteiro da rodada.

| Rodada | Roteiro | Resultado | Correções |
| --- | --- | --- | --- |
| 01 | - | [Relatório](qa/QA_REPORT.md) | [Instruções](qa/PROMPT_DEV_QA.md) · [Correções](qa/DEV_FIX_REPORT.md) |
| 02 | [Roteiro](qa/PROMPT_QA.md) | [Relatório](qa/QA_REPORT_02.md) | [Correções](qa/DEV_FIX_REPORT_02.md) |
| 03 | [Roteiro](qa/PROMPT_QA_03.md) | [Relatório](qa/QA_REPORT_03.md) | [Correções](qa/DEV_FIX_REPORT_03.md) |
| 04 | [Roteiro](qa/PROMPT_QA_04.md) | [Relatório inicial](qa/QA_REPORT_04.md) | [Pendências da rodada](qa/PENDENCIAS_ANDROID_QA04.md) · [Reteste no Android](qa/CHECKLIST_ANDROID_0e72678.md) |

O relatório da rodada 04 registra o problema de inatividade anterior à correção. O [aceite da Fase 5.1](../CHANGELOG.md#fase-51) foi registrado após o reteste do APK de QA do commit `0e72678`. A validação no iPhone continua pendente.

Guarde os roteiros, relatórios e registros de correções em `docs/qa/`. Os ZIPs com capturas e arquivos de teste ficam em `docs/qa/evidencias/`, fora do Git. As capturas atuais ficam em `docs/telas/fase-5.1/`. O histórico reutiliza essas imagens e guarda as anteriores em `docs/historico/`.
