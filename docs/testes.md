# Testes e aceite das fases 2 a 4

[Voltar ao README](../README.md) · [Preparar ambiente](configuracao.md)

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
| Android e iPhone físicos | Uso, biometria e persistência entre dispositivos | Pendente |

## Reproduzir os testes automatizados

Execute `npm.cmd test` na raiz. São oito testes, dos quais sete verificam o [domínio](../tests/ledger.test.mjs) e um aplica a migração em um [PostgreSQL em memória](../tests/database.test.mjs). O teste local simula a identidade do Supabase e não envia e-mails.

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

## Roteiro pendente para aparelhos físicos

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
