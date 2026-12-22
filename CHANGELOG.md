# Histórico do MeuBolso

[Voltar ao README](README.md)

## 21 de dezembro de 2026 · Fase 4.1 revisada após testes no Android

O responsável pelo projeto aprovou o reteste geral no Moto G6 Plus com Android 9 via Expo Go. O [registro de testes](docs/testes.md) separa esse resultado dos cenários ainda pendentes.

- Validação de nome obrigatório na meta, visibilidade de senha e acesso compacto à demonstração.
- A aba atual preserva o conteúdo. Na conta pessoal, puxar para baixo nas consultas móveis atualiza os dados sem desmontar a tela.
- O temporizador da conta pessoal é descartado ao sair. A demonstração fica fora do controle de inatividade. Três testes com relógio simulado ampliam a suíte para 18 testes.
- Em Android anterior ao 11, a autenticação local solicita somente biometria forte, evitando a combinação incompatível com a credencial do aparelho. Veja a [documentação do Android](https://developer.android.com/identity/sign-in/biometric-auth).

## 21 de dezembro de 2026 · Fase 4.1 inicial

- Marca MeuBolso, máscara de data, valores brasileiros e conta identificada no extrato consolidado.
- Histórico com data de referência, saldo inicial negativo, remoção de contas vazias e aviso para projeções com poucos dados.
- Planejamento futuro, percentuais unificados, remoção de limite, metas arquiváveis e gastos sem cobertura.
- Ajustes de privacidade, tratamento de saída e preservação de formulários no bloqueio local e em conflitos.
- Histórico das migrações alinhado ao Supabase e suíte ampliada para 15 testes.

## 21 de dezembro de 2026 · Fase 4 · Dashboard e planejamento

- O Dashboard compara receitas, despesas e resultado com o mês anterior. No mês atual, a comparação termina no mesmo dia ou no último dia disponível do mês anterior.
- A aba Saldos exibe seis meses por conta ou no consolidado. Como as contas ainda não têm data de abertura, todo saldo inicial entra na base histórica.
- A partir do dia 7 e até a véspera do fechamento, a projeção desconta do saldo atual a média diária das despesas registradas multiplicada pelos dias restantes. Supõe que não haverá novas receitas ou transferências. Sem despesas, a estimativa fica indisponível.
- Planejamento separa gastos das categorias com limite e sem limite. O alerta considera cada categoria individualmente.

## 21 de dezembro de 2026 · Fase 3 em validação

- Criação e renomeação de categorias pessoais ao adicionar ou editar despesas. Integração com filtros, gráficos e orçamentos.
- Pesquisa por descrição sem distinção de acentos ou caixa.
- Confirmação da gravação antes de fechar o formulário e opção de retornar aos dados preenchidos em caso de falha de comunicação.
- Testes de isolamento, reenvio, edição de transferências e virada de mês.
- Pendente no ambiente de desenvolvimento a revisão do alerta do Supabase Auth sobre proteção contra senhas vazadas desativada.

## 21 de dezembro de 2026 · Fase 2 em validação

- Integração com Supabase Auth por e-mail e senha. Cadastro, confirmação, recuperação, entrada e saída.
- Separação do ambiente de demonstração e dos dados pessoais.
- Persistência relacional de contas, movimentações, orçamentos e metas com políticas por titular. Gravação com controle de revisão.
- Integração de armazenamento seguro e autenticação local para dispositivos compatíveis.
- Validação manual na web de cadastro, recebimento de e-mail, login, nova sessão, persistência de despesa e exclusão.
- [Registro dos testes e pendências](docs/testes.md).

## Fase 1 · Fundação e demonstração

- Projeto Expo e TypeScript, navegação com Expo Router e identidade visual compartilhada.
- Painel inicial, extrato, formulário de lançamentos, contas, planejamento e Dashboard com gráficos interativos.
- Dados fictícios de seis meses, cálculos em centavos e separação das transferências próprias.
- Testes de domínio e prévias web em largura de celular.

## Próximos marcos planejados

1. Concluir a validação de recuperação de acesso, sessões e biometria nos aparelhos físicos.
2. Validar alterações concorrentes entre aparelhos e recuperação após falha de rede.
3. Evoluir a integração bancária em ambiente de teste com dados sintéticos. Validar a disponibilidade do acesso pessoal do Meu Pluggy antes de conectar contas reais.
4. Implementar conciliação e atualização bancária com credenciais mantidas exclusivamente no servidor.
