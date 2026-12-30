# Testes e registros de aceite

[Voltar ao README](../../README.md) · [Preparar ambiente](../configuracao.md)

## Versão em validação · Android 1.0.0 (4)

No commit [41d1529](https://github.com/lhrangelis/meubolso-app/commit/41d15298cb41b11a01764096a8bd833f0d0ab319), passaram os 96 testes, a verificação de tipos, o lint e a exportação dos pacotes Android, iOS e web. A entrega física de push, a integração com uma conexão bancária inédita e os demais testes de aparelho estão no [checklist consolidado](testes-pendentes.md).

## Histórico das fases anteriores

Registro de 21 de dezembro de 2026. As capturas do README foram feitas na web. O empacotamento das plataformas móveis e a execução em hardware são etapas diferentes.

## Verificações realizadas

| Ambiente | Cenário | Resultado |
| --- | --- | --- |
| Web, teste manual do responsável pelo projeto | Cadastro, recebimento do e-mail e login | Aprovado |
| Web, teste manual | Sair e entrar novamente | Aprovado |
| Web, teste manual | Criar despesa, reencontrar o registro após nova sessão e excluí-lo | Aprovado |
| Web, demonstração | Navegação, gráficos, filtros, transferências, edição, exclusão, orçamento, meta e reinício da amostra | Aprovado |
| Banco local com PGlite | Isolamento de dois titulares, permissões, referências entre contas, reversão de gravação e conflito de revisão | Aprovado |
| Supabase de desenvolvimento | Consulta sem autenticação, leitura e escrita com dois titulares simulados em transação revertida | Leitura anônima recusada e dados isolados |
| TypeScript e ESLint | Verificação estática | Aprovado |
| Expo | Exportação dos pacotes Android, iOS e web | Aprovado |
| Recuperação por link | Redefinir a senha e fazer novo login | Pendente de teste completo |
| Moto G6 Plus, Android 9, Expo Go | Testes A e B de navegação, saldos e transferências relatados pelo responsável | Aprovado |
| Moto G6 Plus, Android 9, Expo Go | Reteste geral das correções da Fase 4.1 pelo responsável | Aprovado, sem novos problemas relatados |
| Dispositivos físicos | Validação no iPhone, cenários específicos de biometria e sincronização entre aparelhos | Pendente |

## Reproduzir os testes automatizados

Execute `npm.cmd test` na raiz. São 18 testes. Há 14 de [domínio](../../tests/ledger.test.mjs), três de [inatividade](../../tests/inactivity.test.mjs) e um que aplica as três migrações em um [PostgreSQL em memória](../../tests/database.test.mjs). O teste local simula a identidade do Supabase e não envia e-mails.

1. Saldo de R$ 1.000,00 menos R$ 45,00 resulta em R$ 955,00.
2. Uma transferência altera as contas individuais, mantendo os totais de receitas e despesas.
3. Dashboard, categorias e saldos conferem com a amostra.
4. O domínio valida datas de calendário e preserva centavos.
5. A entrada rejeita valores inválidos, ambíguos ou com precisão excessiva.
6. Renomear uma categoria preserva saldo, lançamentos e limites.
7. Editar e excluir transferências preserva o consolidado e os filtros separam a virada do mês.
8. O banco recusa acessos indevidos, referências entre titulares e gravações com revisão antiga.

## Categorias pessoais e falha de rede

Na demonstração web, a despesa Consulta de R$ 37,20 na nova categoria Saúde apareceu no Dashboard e abriu o Extrato filtrado com o mesmo valor. O teste em PostgreSQL local simulou repetição de escrita, isolamento e renomeação em cascata.

Ainda falta simular uma interrupção real durante o envio no modo pessoal. O formulário deve manter os dados em memória se não houver confirmação. Se a gravação já tiver sido efetivada, uma nova tentativa com a revisão antiga deve exigir recarga. Confira o extrato antes de criar outra operação.

## Roteiro para repetir em aparelhos físicos

Repita em Android e iPhone com valores fictícios. Em cada execução, registre modelo, versão do sistema, tipo de build, resultado e eventual erro sem incluir credenciais.

- [ ] Abrir a demonstração e verificar a navegação, o teclado, as áreas seguras e a legibilidade dos gráficos.
- [ ] Entrar no modo pessoal e conferir que os exemplos da demonstração não aparecem.
- [ ] Anotar o saldo inicial, registrar R$ 45,00 de despesa e conferir a diferença no saldo, no extrato e no gráfico.
- [ ] Entrar no segundo dispositivo, usar **Atualizar dados** e conferir a mesma movimentação.
- [ ] Manter uma versão antiga em um dispositivo, salvar no outro e confirmar que uma edição concorrente pede recarga.
- [ ] Colocar o aplicativo em segundo plano, cancelar o desbloqueio e confirmar que os valores permanecem protegidos.
- [ ] Validar desbloqueio local e inatividade de cinco minutos. Testar Face ID em build de desenvolvimento.
- [ ] Encerrar a sessão, reabrir o app e confirmar que o acesso pessoal exige autenticação.
- [ ] Excluir a movimentação de teste, atualizar o outro aparelho e conferir o retorno ao saldo anterior.

## Exercício isolado na demonstração

Em **Início**, selecione **Reiniciar demonstração** e depois **Começar só com R$ 1.000**. Registre uma despesa de R$ 45,00 e confira o saldo de R$ 955,00. Crie uma segunda conta com saldo zero e transfira R$ 100,00 para ela. A primeira conta deve exibir R$ 855,00, a segunda R$ 100,00 e o consolidado R$ 955,00.

## Fase 4 · Validação manual

- [ ] Em Dashboard → Fluxo, comparar o período indicado com o Extrato e repetir com uma única conta.
- [ ] Em Saldos, tocar nos meses, alternar contas e conferir o saldo mais recente com Contas. Conferir a projeção com as premissas do histórico de entregas.
- [ ] Em Planejamento, ultrapassar o limite de uma categoria e registrar uma despesa em outra sem orçamento. Conferir o alerta e os dois totais.
- [ ] Ocultar os valores pelo Início e conferir que os novos gráficos, totais e alertas ficam ocultos.

## Fase 4.1 · Regressão

Na demonstração web, o saldo de R$ 15.231,20 passou a R$ 13.996,64 após cadastrar uma conta com saldo inicial de −R$ 1.234,56. A entrada 10122026 apareceu como 10/12/2026. Também foram verificados o avanço até janeiro de 2027, o arquivamento e a reativação da meta de reserva, a identificação de conta no Início e o bloqueio de edição de limites com os valores ocultos. A versão inicial da Fase 4.1 passou nas verificações de TypeScript, ESLint, 15 testes e exportação para as três plataformas.

A suíte cobre valores brasileiros, saldo negativo, o limite em 99,99%, 100% e 100,01%, gastos sem orçamento, datas de referência e transferências no primeiro dia. O teste de banco atualiza uma base já populada, rejeita datas inconsistentes e valida remoção de limite, arquivamento e proteção da última conta.

- [ ] Android e iOS — ocultar valores e conferir os formulários. Colocar uma edição em segundo plano, cancelar a biometria e desbloquear. Conferir que o rascunho reaparece só para o mesmo titular.
- [ ] Testar saída sem rede e abrir de novo. Validar falha de revogação e ausência de acesso aos dados.
- [ ] Tentar editar simultaneamente em dois aparelhos. Conferir o rascunho antes de descartar e recarregar.
- [ ] Em uma instalação de teste, cadastrar conta com referência, sair e entrar. Confirmar data, sinal, saldo e histórico.
- [ ] Revalidar recuperação por e-mail. A prévia ainda usa o retorno web no computador.

## Reteste no Moto G6 Plus

O responsável confirmou o resultado geral após os ajustes. A configuração inicial era Android 9 sem bloqueio de tela, com abertura pelo QR Code do Expo Go. O reteste não especificou se houve cadastro de uma digital.

No Android 9 sem bloqueio de tela, o retorno ao login da conta pessoal ao minimizar é esperado. Um temporizador da conta anterior podia voltar a ser armado por toques na demonstração. Os testes com relógio simulado cobrem a saída, a renovação ao tocar e o bloqueio ao minimizar.

Na prévia web em 360 × 640, o cartão da demonstração apareceu inteiro e foi possível alternar a visibilidade da senha. A meta sem nome ou só com espaços mostrou a mensagem e manteve o botão desativado. Tocar novamente em Planejar preservou a edição. A meta de R$ 700 apareceu na lista após informar o nome e salvar.

### Roteiro de regressão para novas versões

- No Android, conferir a última linha da demonstração e alternar o olho da senha. Repetir a criação da meta sem nome.
- Sair da conta pessoal, entrar na demonstração, tocar em uma aba e aguardar seis minutos sem recarregar o Expo Go. A demonstração deve permanecer aberta.
- Com uma digital forte cadastrada, entrar novamente na conta pessoal. Minimizar, retornar e desbloquear. Sem biometria, conferir o aviso de novo login.
- Na conta pessoal, filtrar o Extrato, repetir a aba e puxar para baixo no topo da tela. Conferir o indicador e os filtros após a atualização. Sem rede, a última consulta deve ficar visível com um aviso. O gesto não se aplica à demonstração ou à edição de formulários.

## Branch features · 22/12/2026

A suíte atual possui 23 testes e aplica quatro migrações. Inclui isolamento entre titulares, arquivamento, exclusão protegida, lotes com reversão, crédito disponível, fechamento e pagamento, histórico de metas, recorrências, centavos, caixa previsto e leitura de arquivos. Exportação concluída em Android, iOS e web.

Na demonstração web, o teste de R$ 100,01 pendentes em duas parcelas produziu R$ 50,01 em dezembro e R$ 50,00 em janeiro. O consolidado permaneceu em R$ 15.231,20. Foram abertos Análises, Planejar e Contas. A heurística de despesas fixas foi refinada após esse teste e passou na suíte automatizada.

### Roteiro adicional para aparelho e Supabase de teste

- [ ] Arquivar uma conta, verificar o histórico no Extrato, reativar e atualizar em outro aparelho.
- [ ] Criar uma categoria de receita, uma filha e uma regra. Digitar a descrição, trocar manualmente e reclassificar em lote. Tentar excluir a categoria usada.
- [ ] Cadastrar cartão com limite de R$ 500, comprar R$ 300, verificar R$ 200 disponíveis, fechar, reabrir, fechar e pagar. Conferir o débito único e a recomposição do limite.
- [ ] Importar um CSV de teste com a linha `15/12/2026;Mercado;-95,10`. Repetir e conferir duplicidade, depois testar OFX, cancelamento do seletor e compartilhamento do CSV filtrado.
- [ ] Fixar limite de R$ 100 e atingir R$ 80, R$ 90 e R$ 100. Copiar para um mês que já tenha um limite diferente. Ele deve permanecer.
- [ ] Salvar R$ 150 numa meta e depois R$ 90. O histórico deve mostrar aporte de R$ 150 e resgate de R$ 60. Confirmar saldo bancário inalterado.
- [ ] Validar período personalizado, troca de conta e privacidade dos gráficos. Repetir com fonte ampliada e biometria ativa.

## Tema claro e escuro · 22/12/2026

- 28 testes aprovados, incluindo os 23 anteriores e cinco em [theme.test.mjs](../../tests/theme.test.mjs). A suíte verifica a preferência padrão, contraste das combinações de texto e cores personalizadas em ambas as paletas.
- TypeScript e ESLint passaram. Expo Doctor aprovou 20 verificações. A checagem de versões e a exportação Android, iOS e web passaram.
- Na web em 360 × 640 e 320 × 568, foram conferidos os temas, a persistência após recarga, o formulário de acesso, validação de e-mail, cadastro e recuperação sem envio, privacidade de saldos, navegação, modal de categorias, busca no Extrato, Dashboard, Planejar e Contas. Uma despesa fictícia de R$ 45,00 reduziu o consolidado de R$ 15.231,20 para R$ 15.186,20. A troca de tema preservou o valor e a categoria.
- [ ] Validar em Android e iOS o reinício a frio, teclado, barra de status, fonte ampliada, acessibilidade, login pessoal, bloqueio biométrico e retorno do seletor de arquivos. A validação de banco desta rodada foi local com PGlite.
