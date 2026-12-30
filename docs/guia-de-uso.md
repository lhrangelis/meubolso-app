# Guia de uso

[Voltar à documentação](README.md)

Os dois primeiros roteiros funcionam na [demonstração online](https://lhrangelis.github.io/meubolso-app/), com dados fictícios. Recarregar a página restaura os lançamentos iniciais.

## Explore a central de notificações

Toque no sino do Início. Abra **Preferências**, desative **Nova despesa** e volte à lista para conferir o contador. Reative a opção para ver os avisos novamente. A demonstração usa dados fictícios e dispensa uma conexão bancária.

## Simule uma compra em três parcelas

1. No Início, toque em **Como calculamos** para conferir o valor disponível por dia.
2. Abra **E se eu comprar? Simular despesa**, informe `450,00` e selecione **Parcelado**.
3. Escolha três parcelas e compare os saldos previstos para os próximos seis meses. Para testar sem gravar, saia da simulação sem converter a compra em lançamento.

[Ver a simulação em imagens](../CHANGELOG.md#fase-51) · Para alternar entre os temas claro e escuro, toque na lua ou no sol no Início ou na tela de acesso.

<p align="center">
  <img src="telas/open-finance/Adicionar.png" width="31%" alt="Lançamento com categorias, tags e centros de custo" />
  <img src="telas/open-finance/Arquivos.png" width="31%" alt="Extrato com opções de exportar a seleção e importar CSV ou OFX" />
  <img src="telas/open-finance/Analises.png" width="31%" alt="Análises por período com relatório anual e opção de PDF" />
</p>

*Da esquerda para a direita, cadastro de lançamento, importação e exportação no Extrato e relatórios do Dashboard.*

## Conta pessoal e sincronização

- **Acesso.** Entre por e-mail e senha ou pelo Google. O MeuBolso verifica a sessão ao abrir e oferece desbloqueio biométrico em aparelhos compatíveis.
- **Saldo inicial.** Informe o saldo no início da data de referência, antes da primeira movimentação do dia. O valor pode ser negativo.
- **Uso offline.** O primeiro acesso requer conexão. Depois, alterações de lançamentos podem aguardar envio na fila local. Confira a sincronização antes de limpar os dados do aplicativo. Cadastros e pagamentos de faturas exigem conexão.
- **Exclusão de conta.** No fim do Início, apague o acesso e os dados em definitivo após confirmar sua identidade. Veja [o que é removido](configuracao.md#exclusão-de-conta).
- **Privacidade e termos.** Consulte os dois textos na tela de acesso ou no fim do Início. Quem instala o projeto informa o [próprio nome e contato](configuracao.md#privacidade-e-termos).
- **Espaços compartilhados.** Cada pessoa escolhe quais saldos, limites de cartão ou tetos de categoria compartilhar para consulta. O histórico de movimentações permanece privado.

<p align="center">
  <img src="telas/open-finance/Acesso.png" width="31%" alt="Entrada por e-mail ou Google e acesso à demonstração" />
  <img src="telas/open-finance/Bancos.png" width="31%" alt="Seleção da instituição no cadastro de conta" />
  <img src="telas/open-finance/Avisos.png" width="31%" alt="Central de notificações com filtro de Open Finance" />
</p>

*Acesso, escolha do banco e central de notificações. A escolha do logotipo identifica a conta no app. A autorização de acesso ao extrato é feita pelo Passport.*

## Como funciona a integração bancária

Na prévia de desenvolvimento, o titular configurado abre **Contas → Open Finance → Adicionar instituição**. O link ou QR Code leva ao Passport para autorizar a instituição. Ao confirmar **Vincular e sincronizar**, o MeuBolso consulta até 90 dias de movimentos efetivados e ativa a agenda daquela conta.

O servidor importa os dados que a Pluggy disponibiliza. A atualização pode demorar. Quando o saldo diverge ou há risco de duplicação, o lote fica para revisão. Reconectar a mesma conta mantendo o histórico preserva as referências usadas para evitar duplicatas.

## Quais avisos chegam com o aplicativo fechado?

| Tipo | Comportamento |
| --- | --- |
| Contas, faturas e resumo semanal | Agendamento local ou remoto no celular, às 9h. |
| Open Finance | Avisos na central e envio remoto opcional com texto genérico. A importação manual aparece apenas na central. |
| Pix, despesas, orçamento, saldo, metas, resumo mensal e recorrências | Calculados quando o app atualiza os dados. A exibição local no celular é opcional. |

O serviço de push Android está configurado no ambiente de desenvolvimento. A entrega com a build 4 ainda aguarda [teste no aparelho](qa/testes-pendentes.md). O painel de gestão bancária é restrito ao modo de desenvolvimento. A central de avisos também está disponível no APK de QA.
