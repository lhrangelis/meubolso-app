# Prompt — Engenharia de Software | Correções pós-QA do MeuBolso

Atue como um Engenheiro de Software Mobile Sênior, especialista em React Native, Expo, Android, arquitetura de aplicações financeiras e integração com módulos nativos.

Sua missão é investigar as causas raízes, corrigir os bugs identificados durante a rodada de QA do aplicativo **MeuBolso**, implementar as melhorias propostas e responder às dúvidas de regras de negócio levantadas pelo agente de QA.

## 1. Contexto e preparação

Antes de iniciar, siga estas etapas.

- Confirme que está na branch `features`.
- Leia integralmente o arquivo [QA_REPORT.md](./QA_REPORT.md), disponível em `docs/qa/`.
- Leia e respeite as instruções do `AGENTS.md`.
- Inspecione o estado atual do repositório e preserve todas as alterações existentes.
- Consulte a documentação oficial correspondente à versão instalada do Expo antes de modificar APIs.
- Analise os impactos das correções em Android, iOS e Web.

### Ambiente da rodada anterior

- Expo SDK 58.
- Expo Go 58.0.7.
- BlueStacks Pie64.
- Android 9.
- Modelo emulado SM-G998B.
- Windows com ADB e Metro.

### Resultado da rodada anterior

| Resultado | Quantidade |
|---|---:|
| Aprovados | 28 |
| Reprovados | 4 |
| Bloqueados | 1 |
| Total | 33 |

Os 37 testes automatizados existentes passaram, assim como lint e TypeScript.

**A aprovação da versão permanece pendente.**

## 2. BUG QA-01 — Falha na importação de CSV e OFX

| Campo | Informação |
|---|---|
| Severidade | Alta |
| Cenário | R01 |
| Arquivo inicial para investigação | `src/files.tsx` |

### Reprodução

1. Entrar na demonstração.
2. Acessar Extrato.
3. Abrir Importar ou exportar.
4. Selecionar uma conta.
5. Tocar em Escolher CSV ou OFX.
6. Selecionar um arquivo válido na pasta Downloads do Android.

### Comportamento esperado

O aplicativo deve ler o arquivo, apresentar a prévia das transações e permitir cancelar ou confirmar a importação.

### Comportamento observado

A importação falha imediatamente após a seleção do arquivo, antes de apresentar a prévia.

### Erro capturado

```text
Call to function 'FileSystemFile.text' has been rejected.
→ Caused by: Missing 'READ' permission for accessing the file.
```

O erro foi reproduzido com CSV e OFX, inclusive mediante interação direta com o seletor nativo do Android.

As permissões `READ_EXTERNAL_STORAGE` e `WRITE_EXTERNAL_STORAGE` estavam concedidas ao Expo Go.

### Investigação obrigatória

Investigue, entre outras possibilidades, os seguintes pontos.

- A utilização de `expo-document-picker`.
- A utilização de `expo-file-system`.
- O comportamento de `copyToCacheDirectory`.
- A origem e o formato da URI retornada pelo seletor.
- As diferenças entre URIs `content://` e `file://`.
- As restrições de acesso ao sistema de arquivos no SDK 58.
- O isolamento de arquivos dentro do Expo Go.
- Possíveis incompatibilidades entre módulos nativos.
- Diferenças de comportamento entre Expo Go e development build.

A causa raiz ainda precisa ser comprovada. Evite assumir que o problema é simplesmente a ausência de permissões Android.

### Arquivo CSV para reprodução

```csv
Data;Descrição;Valor
21/12/2026;Café;-12,34
22/12/2026;Bônus;23,45
```

### Arquivo OFX mínimo para reprodução

```xml
<OFX>
  <BANKTRANLIST>
    <STMTTRN>
      <DTPOSTED>20261220
      <TRNAMT>-4.56
      <NAME>Pão
    </STMTTRN>
    <STMTTRN>
      <DTPOSTED>20261219
      <TRNAMT>7.89
      <NAME>Crédito
    </STMTTRN>
  </BANKTRANLIST>
</OFX>
```

### Critérios de aceite

- [ ] Selecionar CSV sem erro de permissão.
- [ ] Selecionar OFX sem erro de permissão.
- [ ] Exibir corretamente a prévia.
- [ ] Preservar acentos, datas e centavos.
- [ ] Cancelar sem alterar o extrato.
- [ ] Confirmar uma única vez, evitando duplicações.
- [ ] Importar as quatro transações com impacto líquido de R$ 14,44.
- [ ] Tratar arquivos inválidos ou vazios adequadamente.
- [ ] Validar a identificação de transações duplicadas.
- [ ] Exportar CSV e conseguir abri-lo em um aplicativo compatível.
- [ ] Preservar o funcionamento da versão Web.
- [ ] Evitar permissões excessivas de armazenamento.

## 3. BUG QA-02 — Falha no compartilhamento de PDFs

| Campo | Informação |
|---|---|
| Severidade | Alta |
| Cenários | R02, R03 e R04 |
| Arquivo inicial para investigação | `src/reports.tsx` |

### Reprodução

1. Criar lançamentos fictícios com receitas e despesas.
2. Associar tags aos lançamentos.
3. Acessar Extrato.
4. Filtrar uma tag.
5. Abrir Importar ou exportar.
6. Tocar em Compartilhar PDF.

Repetir o procedimento nos seguintes contextos.

- Dashboard → Análises.
- Relatório personalizado por período.
- Relatório com período vazio.
- Relatório com quantidade de lançamentos suficiente para várias páginas.
- Relatório anual de um exercício encerrado.

### Comportamento esperado

O aplicativo deve gerar um PDF válido e abrir o compartilhamento nativo do Android, permitindo visualizar, salvar ou compartilhar o documento.

### Comportamento observado

O aplicativo apresenta a mensagem abaixo.

```text
Não foi possível compartilhar o PDF.
```

### Exceção capturada pelo depurador do Metro

```text
Error: Call to function 'ExpoSharing.shareAsync' has been rejected.
→ Caused by: Not allowed to read file under given URL.
```

### Registros adicionais do Logcat

```text
NoClassDefFoundError:
androidx.window.extensions.core.util.function.Consumer
```

```text
expo.modules.print.PrintPDFRenderTask.render
```

```text
GL error 0x500
```

A relação desses registros adicionais com a falha principal ainda não foi comprovada.

### Investigação obrigatória

- A integração entre `expo-print` e `expo-sharing`.
- A URI retornada por `printToFileAsync`.
- A existência e a legibilidade do arquivo após sua geração.
- O diretório em que o PDF está sendo criado.
- As permissões de leitura aplicadas pelo Expo SDK 58.
- A possibilidade de incompatibilidade entre diretórios e módulos nativos.
- A necessidade de copiar o documento para um diretório acessível antes do compartilhamento.
- O ciclo de vida e a remoção de arquivos temporários.
- O comportamento do compartilhamento em Expo Go e development build.

Verifique também se QA-01 e QA-02 possuem uma causa raiz comum relacionada ao acesso a arquivos.

### Critérios de aceite

- [ ] Gerar PDF válido pelo Extrato.
- [ ] Gerar PDF pelo Dashboard.
- [ ] Gerar PDF pelo relatório anual.
- [ ] Abrir o compartilhamento nativo.
- [ ] Permitir cancelar e retornar normalmente ao aplicativo.
- [ ] Abrir o PDF em um leitor compatível.
- [ ] Respeitar os filtros selecionados.
- [ ] Preservar caracteres especiais e acentuação.
- [ ] Preservar valores e categorias.
- [ ] Conferir receitas, despesas e resultado.
- [ ] Tratar períodos vazios.
- [ ] Suportar relatórios com várias páginas.
- [ ] Evitar linhas sobrepostas e cortes de conteúdo.
- [ ] Garantir a limpeza segura de arquivos temporários.
- [ ] Preservar o comportamento da versão Web.

### Referência para validação financeira

Utilize uma conta vinculada ao Itaú com os seguintes dados.

- Saldo inicial de R$ 1.000.
- Data de referência em 01/01/2025.
- Despesa de R$ 100 em 31/12/2025.
- Despesa de R$ 50 em 01/01/2026.

Confira o relatório anual de 2025 com base nesta tabela.

| Indicador | Resultado esperado |
|---|---:|
| Saldo no Itaú | R$ 900,00 |
| Despesas anuais | R$ 100,00 |
| Patrimônio de janeiro a novembro | R$ 1.000,00 |
| Patrimônio de dezembro | R$ 900,00 |

Esses valores foram validados corretamente na interface durante o QA. A conferência do PDF permanece pendente.

## 4. Melhorias de experiência e usabilidade — Implementar

Além das correções, implemente as melhorias abaixo, respeitando a identidade visual existente, os temas claro e escuro e a responsividade mobile.

### MEL-01 — Tratamento amigável de erros

Evitar a exposição de mensagens técnicas, exceções nativas e textos em inglês ao usuário final.

Diferenciar os erros de seleção, leitura, formato inválido, importação, geração de PDF, compartilhamento, ausência de aplicativo compatível e falha de conexão, quando aplicável.

#### Exemplos de mensagens

> Não foi possível acessar o arquivo selecionado. Escolha outro arquivo ou tente novamente.

> O arquivo selecionado não contém transações válidas.

> Não foi possível gerar o relatório. Tente novamente.

> O relatório foi gerado, mas não foi possível compartilhá-lo.

Mantenha informações técnicas úteis nos logs de desenvolvimento, sem registrar tokens, credenciais, dados pessoais ou movimentações financeiras sensíveis.

### MEL-02 — Validação de pagamentos e estornos

Atualmente, ao tentar pagar ou estornar R$ 41 em uma fatura com R$ 40 em aberto, o aplicativo exibe a mensagem abaixo.

> Confira o valor, as parcelas e o desconto.

A validação financeira funciona, mas a mensagem é genérica. Implemente mensagens específicas para cada situação.

> O pagamento não pode ultrapassar o saldo em aberto de R$ 40,00.

> O estorno não pode ultrapassar o valor disponível de R$ 40,00.

> Informe um valor maior que zero.

> O desconto não pode ultrapassar o total das parcelas selecionadas.

Se possível, apresente o valor máximo permitido próximo ao campo de preenchimento.

### MEL-03 — Explicação sobre faturas fechadas

Durante o QA, uma compra em 23/12 foi recusada após o fechamento manual e a quitação da fatura.

Uma nova compra em 26/12 foi aceita, pois o cartão possuía fechamento no dia 25.

A mensagem atual informa apenas o seguinte.

> A fatura já foi fechada.

Melhore a orientação ao usuário, informando a situação da fatura e, quando aplicável, a próxima data ou competência disponível.

Preserve a integridade das faturas fechadas e quitadas.

Antes de alterar a regra financeira, responda à dúvida de negócio correspondente na seção 5.

### MEL-04 — Diferenciação dos alertas de orçamento

O aplicativo possui alertas de consumo do orçamento e alertas de ritmo de gastos.

Melhore a diferenciação visual e textual entre eles.

**Consumo do orçamento**

> Você já utilizou 84% do orçamento de Alimentação.

**Ritmo de gastos**

> Você consumiu 84% do orçamento em 74% do mês. Nesse ritmo, o limite será atingido antes do fim do mês.

**Limite ultrapassado**

> Você ultrapassou o orçamento de Alimentação em R$ 5,00.

Evite mensagens redundantes e preserve as preferências configuradas pelo usuário.

### MEL-05 — Apresentação de déficit financeiro

Durante o teste do indicador “Quanto posso gastar hoje?”, o aplicativo calculou corretamente o limite diário mínimo de R$ 0.

Entretanto, o detalhamento apresentou o seguinte texto.

> -R$ 100,00 livres

Melhore a apresentação quando o resultado disponível for negativo. Considere estas mensagens.

> Você possui um déficit previsto de R$ 100,00.

> Seus compromissos atuais ultrapassam o saldo disponível.

> Disponível para gastar hoje: R$ 0,00.

Preserve a fórmula financeira e diferencie visualmente disponibilidade positiva, disponibilidade zerada e déficit.

### MEL-06 — Estados de carregamento e prevenção de ações duplicadas

Revise as operações assíncronas de importação e exportação. Implemente os seguintes recursos quando necessário.

- Indicadores de carregamento.
- Desabilitação temporária dos botões durante o processamento.
- Prevenção contra múltiplos toques.
- Feedback de conclusão.
- Recuperação do estado da interface após cancelamento ou erro.
- Prevenção de importações simultâneas ou duplicadas.

## 5. Dúvidas de regras de negócio — Responder obrigatoriamente

O agente de QA levantou as seguintes dúvidas. Analise o código existente, explique a regra implementada e apresente sua recomendação.

### DÚVIDA-01 — Compra após fechamento antecipado de fatura

Considere o seguinte cenário.

- Fechamento configurado para o dia 25.
- Data atual no dia 23.
- Fatura fechada manualmente e quitada antecipadamente.
- Nova compra realizada no dia 23.

Atualmente, a compra é recusada.

1. Esse comportamento é intencional?
2. Qual regra do domínio determina essa recusa?
3. Seria mais adequado encaminhar automaticamente a compra para a próxima fatura?
4. Essa alteração poderia comprometer o histórico financeiro, os estornos ou os parcelamentos?
5. Qual comportamento você recomenda?

Não altere silenciosamente essa regra financeira caso existam interpretações conflitantes. Apresente a recomendação para decisão do responsável pelo produto.

### DÚVIDA-02 — Independência dos alertas de orçamento

Durante o teste, o orçamento era de R$ 100, o consumo era de R$ 84, aproximadamente 74% do mês havia transcorrido e a margem de alerta estava configurada em 15 pontos percentuais.

O alerta de ritmo desapareceu corretamente, mas o alerta de consumo de 80% permaneceu.

1. Os dois alertas foram projetados para funcionar independentemente?
2. O alerta de 80% deve permanecer mesmo quando o ritmo estiver dentro da margem configurada?
3. Existe possibilidade de configurar os limites de consumo?
4. Como evitar excesso de notificações e mensagens simultâneas?

### DÚVIDA-03 — Disponibilidade financeira negativa

Quando o saldo livre é negativo, o indicador diário é limitado a zero.

1. Qual é a fórmula exata utilizada?
2. O déficit é considerado nas projeções dos meses seguintes?
3. Existe risco de descontar duas vezes uma dívida após o pagamento parcial da fatura?
4. A apresentação explícita do déficit pode ser implementada sem alterar a lógica financeira?

### DÚVIDA-04 — Compatibilidade com Expo Go

1. Os bugs QA-01 e QA-02 são limitações do Expo Go, incompatibilidades do SDK ou falhas da implementação?
2. Existe uma solução oficialmente suportada compatível com o SDK 58?
3. Será necessário gerar uma development build?
4. O comportamento esperado em uma build de produção é diferente?
5. Existe alguma limitação específica do Android 9 ou do BlueStacks?

Fundamente as respostas em evidências técnicas e documentação oficial.

### DÚVIDA-05 — Ambiente de homologação

O cenário P03 ficou bloqueado. Verifique e informe os pontos abaixo.

- Se as seis migrações existentes foram efetivamente aplicadas no ambiente de homologação.
- Se existe um ambiente separado de produção.
- Se existem dois usuários de teste com e-mail confirmado.
- Se existe suporte à execução de duas sessões simultâneas para validar sincronização e isolamento de dados.
- Quais pré-requisitos ainda faltam para o agente de QA executar os testes pessoais.

Não exponha credenciais, tokens ou informações privadas. Não execute operações destrutivas no banco de dados.

## 6. Testes automatizados e prevenção de regressões

Implemente ou amplie os testes pertinentes às alterações realizadas.

Inclua cobertura para os seguintes casos.

- Importação de CSV e OFX.
- Arquivos vazios e inválidos.
- Caracteres especiais.
- Valores negativos e casas decimais.
- Identificação de duplicações.
- Falhas de leitura de arquivos.
- Falhas na geração e compartilhamento de PDFs.
- Cancelamento de operações.
- Filtros dos relatórios.
- Relatórios extensos e períodos vazios.
- Validação de pagamentos e estornos.
- Apresentação de déficit financeiro.
- Diferenciação dos alertas de orçamento.

Sempre que possível, adicione testes de integração que exercitem a comunicação com os módulos nativos.

O parser de CSV e OFX já possui testes automatizados aprovados. A falha identificada pelo QA ocorre na integração com o sistema de arquivos Android. Portanto, testes exclusivos da lógica de processamento são insuficientes para comprovar a correção.

## 7. Validação obrigatória no Android

O BlueStacks está disponível neste computador Windows.

Na rodada anterior, o agente de QA utilizou os seguintes comandos.

```powershell
$adb = "C:\Program Files\BlueStacks_nxt\HD-Adb.exe"

& $adb devices
```

### Dispositivo identificado

```text
emulator-5554
```

### Configuração observada

```text
ADB habilitado
Porta 5555
Android 9
BlueStacks Pie64
```

Utilize o ADB, Metro, React Native DevTools e demais ferramentas disponíveis para reproduzir os bugs antes das alterações e confirmar os resultados após as correções.

Monitore o console do Metro, as exceções JavaScript, o ADB Logcat, os erros dos módulos nativos e o comportamento visual da interface.

Se a correção depender de uma development build, explique objetivamente a necessidade e os procedimentos para validação.

Não classifique como corrigido um problema que tenha sido validado apenas por análise estática ou testes unitários.

## 8. Regras de execução

- Não descarte alterações existentes no projeto.
- Não faça commits ou push sem autorização.
- Não altere regras financeiras aprovadas sem justificativa.
- Não introduza dependências desnecessárias.
- Não realize downgrade do SDK como primeira alternativa.
- Não utilize permissões excessivas de armazenamento.
- Não desative mecanismos de segurança para contornar erros.
- Não exponha dados financeiros sensíveis em logs.
- Não altere manualmente diretórios nativos gerados pelo Expo.
- Preserve todas as funcionalidades aprovadas pelo QA anterior.
- Preserve o funcionamento em Android, iOS e Web.
- Não interrompa o trabalho por dúvidas que não impeçam as demais correções.
- Documente qualquer bloqueio técnico encontrado.

Execute obrigatoriamente os seguintes comandos ao final.

```bash
npx expo lint
npx tsc --noEmit
npm test
npx expo-doctor
```

Caso existam incompatibilidades de dependências, investigue a causa antes de aplicar alterações automáticas.

## 9. Entregável obrigatório

Ao concluir, crie em `docs/qa/` o arquivo `DEV_FIX_REPORT.md`.

Preserve o arquivo `QA_REPORT.md` original para permitir a comparação entre as rodadas.

O relatório de desenvolvimento deverá conter as seções abaixo.

### 9.1. Resumo executivo

- Bugs corrigidos.
- Bugs parcialmente corrigidos.
- Bugs ainda bloqueados.
- Melhorias implementadas.
- Pendências.

### 9.2. Análise de causa raiz

Para cada bug, documente os seguintes itens.

- Identificador.
- Causa raiz comprovada.
- Evidências técnicas.
- Arquivos envolvidos.
- Solução aplicada.
- Justificativa da solução.
- Riscos de regressão.
- Validação realizada antes e depois.

### 9.3. Respostas ao agente de QA

Responder individualmente às dúvidas DÚVIDA-01, DÚVIDA-02, DÚVIDA-03, DÚVIDA-04 e DÚVIDA-05.

Identifique claramente qualquer decisão que dependa do responsável pelo produto.

### 9.4. Matriz de correções

| ID | Descrição | Status | Arquivos alterados | Teste realizado | Pronto para QA |
|---|---|---|---|---|---|
| QA-01 | Importação CSV/OFX | | | | |
| QA-02 | Compartilhamento PDF | | | | |
| MEL-01 | Tratamento de erros | | | | |
| MEL-02 | Pagamentos e estornos | | | | |
| MEL-03 | Faturas fechadas | | | | |
| MEL-04 | Alertas de orçamento | | | | |
| MEL-05 | Déficit financeiro | | | | |
| MEL-06 | Carregamento e duplicações | | | | |

### 9.5. Resultados das verificações

Informe os resultados reais de cada verificação.

- Lint.
- TypeScript.
- Testes automatizados.
- Expo Doctor.
- Testes funcionais no Android.
- Validações de compatibilidade multiplataforma.

### 9.6. Roteiro de reteste

Prepare um roteiro objetivo para o agente de QA executar na próxima rodada, indicando os seguintes pontos.

- Cenários obrigatórios de reteste.
- Novos cenários decorrentes das alterações.
- Possíveis áreas de regressão.
- Configurações necessárias.
- Necessidade de development build.
- Dados fictícios recomendados.
- Resultados esperados.

---

**Objetivo final** — Entregar uma versão tecnicamente corrigida, com causas raízes documentadas, melhorias implementadas, testes executados e evidências suficientes para que o agente de QA realize uma nova rodada independente de validação.
