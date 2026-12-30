# MeuBolso · Pendências de validação no Android

Base do levantamento — [QA 04](rodada-04-relatorio.md), commit `4cb2c5e`, [roteiro Android](../checklist-android.md). Na rodada original, dos 53 cenários, 43 passaram, 1 falhou, 5 ficaram bloqueados e 4 aguardam observação. **Manter a liberação suspensa.** A03, única falha confirmada na rodada, passou em 5 de 5 repetições com a correção em desenvolvimento. Falta confirmar no APK qa atualizado.

## 1. Começar pelo BlueStacks atual (Android 9)

Usar o APK de desenvolvimento para diagnóstico e o APK qa com o código embarcado para confirmar o resultado. Preservar o histórico do titular D e usar outro titular de teste limpo. A demonstração não exercita o bloqueio de sessão pessoal.

| Prioridade e caso | Trabalho e critério de aprovação |
|---|---|
| Alta · A03 · saldo exposto | **Passou no BlueStacks em desenvolvimento (5/5).** Repetir no APK qa com a correção embarcada. Após Home e novo login, deixar a tela com saldo sem interação. Aos 300 e 330 segundos, conferir login obrigatório, saldo oculto e preservação dos 12 alarmes semanais. |
| N02 · conta | Recriar uma conta com vencimento amanhã antes das 9h locais. Na véspera às 9h, conferir entrega única e abertura da edição correta após autenticação. |
| N03 · cartão | Criar duas compras no mesmo ciclo. Conferir um aviso de fechamento e um de vencimento nas respectivas datas às 9h. Cada toque deve abrir Contas uma única vez. |
| N04 · semanal | Conferir as 12 segundas agendadas e aguardar uma entrega regular às 9h. Abrir Dashboard e comparar os últimos sete dias com o Extrato, excluindo datas futuras. |
| N05 · ciclo do app | Repetir entregas em primeiro plano, após Home e após remover dos recentes. Conferir destino único, isolamento entre titulares e cancelamento ao desativar ou sair manualmente. Completar a parte de tela segura no telefone. |

### Reteste de A03 · 24/12/2026 · São Paulo (UTC−3)

BlueStacks Android 9, sem biometria, APK development `ec789565` e código local corrigido via Metro 8082 sobre `4cb2c5e`. Em cada execução, o titular B tinha apenas o aviso semanal ativo. Home exigiu novo login e preservou os 12 alarmes. Após entrar novamente, um toque em Início marcou a última renovação do [temporizador](../../../src/backend/inactivity.ts). A tela permaneceu em primeiro plano, sem novos gestos.

| Condição durante a espera | Início | Último toque | Disparo | Fim do temporizador | Login |
|---|---|---|---|---|---|
| Dados estáveis, sem depurador | 14:15:28.337 | 14:15:34.538 | 14:20:34.541 | 14:20:34.541 | 14:20:34.605 |
| Dados estáveis, com depurador | 14:21:31.930 | 14:21:37.991 | 14:26:37.995 | 14:26:37.996 | 14:26:38.068 |
| Depurador e consulta à agenda | 14:27:45.520 | 14:27:51.737 | 14:32:51.741 | 14:32:51.742 | 14:32:51.822 |
| Depurador e exclusão pela Web | 14:34:04.267 | 14:34:10.499 | 14:39:10.503 | 14:39:10.504 | 14:39:10.578 |
| Depurador, consulta e exclusão pela Web | 14:40:15.433 | 14:40:21.684 | 14:45:21.686 | 14:45:21.687 | 14:45:21.766 |

**Resultado.** O Logcat registrou disparos entre 300,002 e 300,004 segundos após o último toque. Nas cinco execuções, as capturas aos 300 e 330 segundos mostraram a [tela de acesso](../../../src/features/auth/access.tsx#L425) sem saldo. O ADB contou 12 alarmes aos 301 e 330 segundos. As duas consultas retornaram 12 avisos. Nas duas últimas execuções, a segunda sessão excluiu uma despesa de teste de R$ 8 durante a espera. Ao final, novo login confirmou o saldo inicial e o extrato vazio. A saída manual zerou os alarmes.

**Limite do reteste.** A falha intermitente não se repetiu. A causa original permanece em aberto. O APK qa disponível (`bc436a99`) é anterior à correção e seu resultado original de 1/1 não valida o código novo. Confirmar a correção também em aparelho recente com biometria desativada.

**Avisos.** A rodada terminou com zero alarmes. Reprogramar antes das 9h e registrar data, fuso, hora de recebimento, estado do app e Logcat sanitizado. As cópias antecipadas já demonstraram navegação em desenvolvimento. Falta observar os avisos originais.

**Complemento fora dos dez casos em aberto.** D03 passou de dia e em simulação. No qa, lançar perto das 23h e conferir após meia-noite se a data original permanece no Extrato, Dashboard e exportação e se um novo lançamento assume o novo dia. Repetir em Android recente. O crash antigo do Expo Go segue sem reteste nesse host, que agora oferece apenas prévia de avisos.

## 2. Reservar para o Android físico

| Caso | Critério de aprovação no aparelho |
|---|---|
| A02 e bloqueio após Home ou inatividade | Com biometria cadastrada, cancelar a autenticação após Home e após cinco minutos sem toque. Manter o saldo oculto em ambos os casos. Desbloquear com a digital correta e conferir que os avisos foram preservados. |
| O02 · reabertura offline | No APK qa, preparar a fila offline, fechar e reabrir sem rede. Desbloquear com biometria e conferir categorias, saldo, lançamento de R$ 50 presente, lançamento de R$ 20 ausente e fila preservada antes de reconectar. |
| N02–N05 · validação final | Com tela bloqueada e bloqueio seguro ativo, verificar se os textos ocultam valores, se o toque exige autenticação e se abre o destino correto apenas uma vez. Verificar entregas em segundo plano sob a gestão de bateria do aparelho. |

O BlueStacks desta rodada não tinha biometria cadastrada nem bloqueio seguro. Um emulador compatível pode simular partes desses fluxos. A validação do sensor real e do comportamento do fabricante exige o aparelho.

## 3. Dependências que o telefone sozinho não resolve

| Caso | Requisito |
|---|---|
| N01 · permissão inicial | Android 13 ou superior, em instância compatível ou telefone. Testar primeira solicitação, recusa e concessão. O bloqueio global e o bloqueio do canal Finanças já passaram no Android 9. |
| E01 · convite | Configurar cliente de e-mail com identidade de teste e pasta de rascunhos no BlueStacks. Conferir destinatário no compositor sem enviar. |
| N06 · push remoto | Confirmar FCM, worker e autorização explícita de envio em homologação. Depois validar entrega e cancelamento em cliente compatível. |
