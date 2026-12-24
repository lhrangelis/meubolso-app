# Recursos da segunda rodada

## Acesso e compatibilidade

O app detecta a capacidade do banco pelo snapshot. As migrações locais seguem a ordem de data. A evolução de cartões e categorias de 20261223181656 precede 20261223181659 (fatura, recibos, tags) e 20261223181702 (espaços e alertas). A migração 20261223181838 acrescenta índices, chave primária de vínculos e política restritiva de convites. Não há migração automática no cliente. Antes de uma publicação, validar as sete migrações em homologação com backup e restauração ensaiada. Os testes locais usam PostgreSQL em memória.

- Início mostra o valor diário. Abra o cálculo para conferir contas, cartões, metas e o divisor até a próxima receita recorrente. Sem previsão, conta até o próximo mês. A margem de ritmo fica nesse painel enquanto a tela estiver aberta. O radar usa o último valor de cada mês por descrição normalizada e ignora parcelamentos.
- E se eu comprar abre o formulário de despesa. Preencha data, valor, frequência, conta e cartão. A simulação compara seis meses de caixa consolidado e avisa quando os gastos do mês ultrapassam 80% das receitas cadastradas. Converter passa pelas mesmas validações do cadastro. Alterações no catálogo de categorias ou tags são salvas separadamente.
- Contas mostra as faturas. Pagamentos saem do caixa da conta vinculada na data da baixa. Estornos e descontos reduzem as despesas originais e liberam limite. A distribuição segue a ordem de compra. A antecipação quita as parcelas selecionadas. O crédito está limitado ao saldo aberto. Uma fatura fechada com baixa não pode ser reaberta.
- Cadastre tags no formulário. O Extrato permite filtrar por tag. Dashboard → Análises agrupa cada tag separadamente. Os totais gerais somam cada lançamento uma vez.
- Extrato → Importar ou exportar usa as linhas filtradas. Dashboard → Análises oferece PDF do período e relatório anual de todas as contas. Na web selecione salvar como PDF na impressão. No celular use o compartilhamento. O ano corrente é parcial. Saldos iniciais sem data tornam o passado estimado. Confronte com os informes das instituições.

## Fila e acesso offline

O primeiro acesso exige rede. Com a quinta migração, criar, alterar e apagar lançamentos usa snapshot e fila por projeto e usuário. Os demais cadastros e as baixas de cartão precisam de conexão. Se o armazenamento estiver indisponível e não houver fila carregada, a gravação tenta o servidor. O status aparece no topo. Em sessão aberta há tentativas a cada 15 segundos e também no evento de reconexão web. Cada lote usa um UUID com recibo transacional. A revisão impede sobrescrita concorrente. Se houver conflito, conferir os lançamentos locais antes de confirmar o descarte da fila e recarregar. Não há mesclagem automática. Não limpar os dados do app ou do site com itens por enviar.

O cache usa AES com chave do SecureStore no celular. Após login com biometria configurada, uma falha temporária de rede na renovação permite abrir o cache após desbloqueio local. Credenciais antigas sem identificador precisam de uma renovação online. Uma sessão rejeitada exige novo login. No navegador, o cache usa AES-GCM e chave não exportável no IndexedDB. A sessão continua em memória, a reabertura exige login e o site precisa de contexto seguro. O cache persiste por titular. Só use dispositivos confiáveis e uma aba por vez.

## Compartilhamento

Em Contas → Espaços compartilhados, entre no modo pessoal e consulte os espaços. O administrador cria o convite por endereço e pode abrir um e-mail preenchido para envio manual. O destinatário tem sete dias para aceitar no mesmo painel com o endereço confirmado. Os membros vinculam e desvinculam seus próprios recursos. O compartilhamento é de consulta e mostra o nome e o saldo da conta, o limite disponível do cartão ou o teto mensal da categoria. O histórico e os demais recursos permanecem privados. O administrador vê os e-mails dos membros e pode removê-los. Sair remove os vínculos desse membro. Apagar o espaço preserva os dados pessoais. Atualize a consulta para ver mudanças.

## Alertas

Em aparelho com build nativa atualizada, abra Configurar alertas em Início. Selecione os tipos e permita notificações. O agendamento local é padrão. As 60 próximas ocorrências são recalculadas na abertura e em mudanças do extrato. O resumo inclui até 12 segundas-feiras. A notificação omite valores e abre o Dashboard com o total dos últimos sete dias. Conta abre o lançamento e cartão abre Contas. As datas usam o fuso local na geração. Alterações em outro aparelho exigem atualizar dados. Reabra para renovar a janela.

O envio remoto depende de EAS com credenciais APNs/FCM, EXPO_PUBLIC_EAS_PROJECT_ID, segurança de acesso do Expo Push e sexta migração. Para ativá-lo futuramente, agende no servidor a execução de `node supabase/dispatch.mjs` a cada minuto, com SUPABASE_URL, SUPABASE_SECRET_KEY e EXPO_ACCESS_TOKEN no gerenciador de segredos do servidor. Nunca inclua esses segredos no aplicativo. A função de despacho é restrita ao papel service_role e reserva até 100 avisos por cinco minutos. Falhas de transporte permitem nova tentativa por até um dia. Em resposta perdida pode haver duplicação. O serviço sinaliza tickets recusados e não consulta recibos finais de entrega. Cancelamento remoto ao sair depende da conexão. O worker não foi ativado nesta rodada.

## Roteiro em aparelho

1. Entrar em homologação, criar tags e uma compra em três parcelas. Conferir caixa, orçamento e limite antes e depois de baixa parcial, crédito e antecipação com desconto.
2. Desligar a rede, editar e excluir lançamentos, reiniciar com biometria e reconectar. Conferir os recibos, inclusive com alteração concorrente feita por outro aparelho.
3. Simular compra com saldo negativo e cancelar. Conferir o filtro no PDF e comparar saldos com dezembro e janeiro. Testar nos dois temas.
4. Verificar convite com dois e-mails confirmados, aceitar, vincular um recurso, conferir isolamento e revogar.
5. Em build de desenvolvimento verificar permissões, toque em cada aviso com app fechado e bloqueado e cancelamento. Em homologação testar a fila remota com dispositivos de teste.