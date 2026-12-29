# MeuBolso · Roteiro de pendências

[Documentação](../README.md) · [Checklist detalhado e registro dos resultados](TESTES_PENDENTES.md) · [Build Android](../build-qa-android.md)

**Base da revisão** · `main` em `e691b3a` · Android 1.0.0 (4), perfil `qa`, ainda sem aceite físico.

Na revisão dessa versão, os 96 testes automatizados, o lint e a verificação de tipos passaram. A consulta ao GitHub não encontrou issues abertas. Os 38 cenários do checklist continuam pendentes de validação manual. As propostas de recursos e as tarefas de preparação para produção ficam fora dessa contagem.

**Ordem sugerida** · Comece pelo push no celular (P01 a P04). Inicie a observação da próxima coleta bancária (OF03) e aproveite a espera para testar no BlueStacks. Registre os resultados pelos códigos do checklist. Se faltar um evento real ou equipamento, mantenha o caso em aberto.

## Correção de Problema

- [ ] **Selo “Demonstração” no Início (R04).** Na web em 390 × 844, o último “o” fica sozinho na segunda linha. Ajustar o espaço do cabeçalho e conferir em 390 × 844 e 412 × 892, nos dois temas e com fonte ampliada. O texto deve permanecer legível, sem cortar letras nem cobrir o sino.
- [ ] **Destino do push por ambiente (R06).** As migrações [de envio](../../supabase/migrations/20261228001255_push_android.sql) e [de recibos](../../supabase/migrations/20261228002532_push_recibos.sql) usam a URL do projeto original. Tornar o destino configurável, prever a atualização dos ambientes existentes e impedir o envio se faltar configuração. Validar em homologação que cada agendamento chama somente a função do próprio projeto.
- [ ] **Instruções de migração (R06).** Revisar o [guia de configuração](../configuracao.md) para distinguir o procedimento histórico da Fase 4 da atualização atual. Documentar instalação limpa e atualização de banco existente. Reproduzir os dois caminhos em ambiente isolado e conferir se todas as migrações pendentes foram aplicadas em ordem.

**Se a sincronização parecer atrasada**, registre em OF03 quando o movimento foi efetivado, quando apareceu na Pluggy e quando o MeuBolso o importou. Se o dado já estiver disponível e o processamento terminar sem importar nem explicar a pendência, abra uma correção com o resultado da execução. A coleta do banco pode demorar.

## Features novas

Propostas para priorizar depois da validação. A primeira importação automática, o login Google e o push Android já estão implementados.

| Prioridade sugerida | Proposta | Quando considerar pronta |
| --- | --- | --- |
| Alta | Disponibilizar a gestão do Open Finance no APK de QA para o titular autorizado. Hoje o painel exige desenvolvimento. | Adicionar, pausar e reconectar pelo APK sem Metro. Verificar que outra conta não acessa os vínculos. |
| Alta | Permitir excluir a conta pessoal do MeuBolso pelo app. | Solicitar nova autenticação, explicar o que será apagado e permitir cancelamento. Em conta descartável, confirmar o encerramento das sessões, das sincronizações e dos avisos, preservando os dados de outros titulares. |
| Alta | Disponibilizar política de privacidade e termos de uso. | Permitir a consulta antes do cadastro e nas configurações. Descrever dados tratados, integrações, retenção, exclusão e canal de contato. |
| Alta | Concluir a [recuperação de senha](../configuracao.md#cadastro-e-recuperação) no celular. | Abrir o link do e-mail no app sem depender do PC, redefinir a senha e testar link expirado ou reutilizado. Preservar o fluxo web. |
| Média | Exportar os dados pessoais completos, além da seleção do Extrato. | Documentar o conteúdo do arquivo e conferir contas, lançamentos, cartões, metas, orçamentos e preferências. Excluir credenciais e dados de outros usuários. |
| Média | Ampliar o uso offline para cadastros e pagamentos de faturas. | Criar ou editar um cadastro e registrar uma baixa sem rede. Reabrir o app, reconectar e verificar saldo, fatura e fila. Repetir após interrupção sem duplicar o pagamento. |
| Média | Mostrar em Contas por que o saldo ainda não mudou. | Distinguir a última consulta do MeuBolso da atualização do provedor, indicar quando a data da coleta é desconhecida e oferecer revisão apenas se necessária. |
| Média | Habilitar push remoto no iPhone. | Configurar APNs e validar entrega com tela bloqueada, abertura protegida e cancelamento ao sair. |

## Testes físicos no Android

Use o [APK de QA 4](https://expo.dev/accounts/lhrangelis/projects/financas/builds/f5fc7ee3-7769-4139-8e94-9e03315492b2) em aparelho com bloqueio seguro. Confira a fila offline antes de atualizar. Para a permissão inicial, use Android 13 ou superior.

| Ordem | Casos | O que verificar |
| --- | --- | --- |
| 1 | P01 a P04 | Abrir sem Metro, cadastrar o aparelho em **Sino → Preferências → Lembretes agendados → Configurar alertas** e selecionar **Remoto**. Salvar e tocar uma vez em **Testar push após salvar**. Remover dos recentes e bloquear a tela, sem sair da conta nem forçar parada. Aguardar até dois minutos. Esperar um aviso genérico e uma única abertura após autenticação. |
| 2 | P05 a P07 | Conferir recibo no servidor após 15 minutos e registrar a exibição real separadamente. Testar recusa e concessão de permissão, canal silenciado, economia de bateria, cancelamento, saída e troca de titular. |
| 3 | P08, A01, A03, A04 | Voltar do Google, cancelar a biometria e testar bloqueio após minimizar e após cinco minutos parado. Reabrir sem rede e desbloquear. Conferir privacidade, fila preservada e continuidade dos avisos. |
| 4 | N08, N09 | Verificar um aviso local por evento novo. Às 9h locais, testar lembretes de conta, fatura e resumo de segunda-feira nos modos local e remoto separadamente. Conferir destino do toque e cancelamento após edição ou pagamento. |
| 5 | OF05 | Com o app fechado, aguardar uma importação automática nova. Esperar um único push sem dados bancários e a central filtrada após desbloqueio. A importação manual aparece apenas na central. |

## Testes gerais (pode rodar no BlueStacks)

Comece com dados fictícios. Para os fluxos pessoais, use contas de QA. Os códigos abaixo remetem aos passos completos do [checklist](TESTES_PENDENTES.md).

| Ordem | Casos | Resultado esperado |
| --- | --- | --- |
| 1 | A01 a A03, R04 | Tela de carregamento encerra mesmo em caso de erro. Testar senha, Google, troca de titular e recuperação pela web. Nenhum dado do usuário anterior permanece visível. Conferir logos, temas, fontes, teclado e navegação. |
| 2 | R01, R02 | Com R$ 1.000, gastar R$ 45 e transferir R$ 100 para uma conta zerada. Esperar R$ 855 e R$ 100, total de R$ 955. Conferir gráficos, simulação, faturas, parcelas, recorrências, CSV e OFX repetidos e exportação em PDF. |
| 3 | N01 a N07 | Conferir filtros, contador, leitura, privacidade e preferências por titular. Testar Pix, despesas, orçamento de 80% e 100%, saldo baixo, metas, assinaturas e virada do mês. Atualizar duas vezes e conferir ausência de duplicatas. |
| 4 | A04, A05, R03 | Offline, editar R$ 45 para R$ 50 e criar e excluir R$ 20. Reconectar e esperar apenas R$ 50. Usar uma segunda sessão para testar conflito de edição, convite, acesso limitado e revogação. |

### Casos que exigem outro ambiente

- **Prévia web ou build de desenvolvimento com titular autorizado (OF01, OF03, OF04, OF10).** Testar uma conta inédita com até 90 dias disponíveis, sem conciliação manual. Repetir a consulta e conferir abertura, saldo, agenda e ausência de duplicatas. Acompanhar uma movimentação natural por instituição, com e sem webhook quando possível. Na reconexão com histórico, deve entrar só a novidade. O reteste anterior do Santander preservou oito registros, sem movimento novo.
- **Homologação isolada (P05, OF02, OF06 a OF10, R06).** Simular falhas, extrato vazio, divergências e respostas parciais. Validar revisão, transferências próprias, regras, consentimento e recuperação. Testar exclusão somente em conta descartável. Conferir instalação limpa, migrações, funções, agendamentos, backup e restauração.
- **iPhone físico (R05).** Validar Face ID, bloqueio, fila offline, arquivos, compartilhamento e avisos locais. Registrar o push remoto separadamente quando houver configuração de APNs.

Guarde no registro apenas horários, ambiente e resultados sem dados pessoais. Não faça transferências reais nem apague histórico pessoal para produzir um cenário.

## Preparação para produção

Etapas propostas para uma distribuição pública. O [perfil de QA](../../eas.json) usa o ambiente de desenvolvimento. O aceite do APK 4 cobre apenas a versão testada.

- [ ] **Separar os ambientes.** Configurar o Supabase de produção com credenciais, retornos de autenticação, funções e agendamentos próprios. Antes de habilitar os envios, conferir os destinos do push e repetir o ensaio de backup e restauração de R06 em homologação.
- [ ] **Automatizar a validação no GitHub Actions.** Executar lint, verificação de tipos e testes a cada pull request e alteração na `main`. Confirmar que uma falha aparece na revisão sem exigir acesso a dados de produção.
- [ ] **Monitorar erros e sincronizações.** Acompanhar falhas do app, execuções da fila bancária e entrega de push. Simular uma falha em homologação e verificar se é possível identificar a etapa afetada sem registrar tokens, saldos ou extratos.
- [ ] **Criar o perfil de produção no EAS.** Configurar versão, assinatura e ambiente de cada plataforma. Conferir nos primeiros pacotes de teste o login, a recuperação de senha e o destino das chamadas ao servidor.
- [ ] **Preparar Google Play e App Store.** Reunir descrição, capturas por plataforma, contato de suporte, política de privacidade e instruções de exclusão de conta. Registrar separadamente o resultado dos testes físicos no Android e no iPhone e as pendências de cada loja antes do envio.
