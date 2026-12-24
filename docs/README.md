# Documentação do MeuBolso

[Voltar ao projeto](../README.md) · [Histórico de versões e capturas](../CHANGELOG.md)

## Desenvolvimento

| Para | Consulte |
| --- | --- |
| Executar o app e configurar o Supabase | [Configuração e acesso](configuracao.md) |
| Entender os cálculos e o modelo de dados | [Arquitetura e regras financeiras](arquitetura.md) |
| Acompanhar as mudanças na branch `features` | [Primeira etapa](execucao/EXECUTION_LOG.md) · [Segunda etapa](execucao/EXECUTION_LOG2.md) · Recursos e limitações (local, `docs/evolucao-local.md`) |

## Testes e validação

Execute `npm.cmd test` na raiz para rodar a [suíte automatizada](../tests/). O [registro de testes](testes.md) reúne os resultados das fases anteriores e os cenários de validação manual.

Para testar no Android, consulte os perfis de build e APKs (local, `docs/build-qa-android.md`), prepare o ambiente de QA (local, `docs/supabase-qa.md`) e siga o checklist do aparelho (local, `docs/checklist-android.md`) junto com o roteiro da rodada.

| Rodada | Roteiro | Resultado | Correções |
| --- | --- | --- | --- |
| 01 | — | [Relatório](qa/QA_REPORT.md) | [Instruções](qa/PROMPT_DEV_QA.md) · [Correções](qa/DEV_FIX_REPORT.md) |
| 02 | [Roteiro](qa/PROMPT_QA.md) | [Relatório](qa/QA_REPORT_02.md) | [Correções](qa/DEV_FIX_REPORT_02.md) |
| 03 | [Roteiro](qa/PROMPT_QA_03.md) | [Relatório](qa/QA_REPORT_03.md) | [Correções](qa/DEV_FIX_REPORT_03.md) |
| 04 | [Roteiro](qa/PROMPT_QA_04.md) | — | — |

Guarde os roteiros, relatórios e registros de correções em `docs/qa/`. Os ZIPs com capturas e arquivos de teste ficam em `docs/qa/evidencias/`, fora do Git. As imagens publicadas no README e no histórico ficam em `docs/telas/` e `docs/historico/`, respectivamente.
