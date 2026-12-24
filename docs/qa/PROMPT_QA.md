# MeuBolso · Segunda rodada de QA

Execute uma rodada independente de QA funcional, exploratório e de regressão na branch `features`. Confirme as correções no Android, valide o modo pessoal com o Supabase e entregue uma decisão de aceite sustentada por evidências novas. Os resultados do desenvolvimento servem como referência. Não herde aprovações anteriores.

## 1. Escopo e preparação

1. Leia [AGENTS.md](../../AGENTS.md), [QA anterior](QA_REPORT.md), [correções](DEV_FIX_REPORT.md), configuração do QA (local, `docs/supabase-qa.md`), regras de negócio (local, `docs/evolucao-local.md`) e o checklist Android completo (local, `docs/checklist-android.md`). Execute **todos os 53 códigos** desse checklist. As instruções abaixo complementam cada bloco. Se receber apenas este arquivo, abra a raiz do projeto no computador de desenvolvimento para acessar os demais documentos.
2. Registre data, hora, fuso, `git status -sb`, `git rev-parse --short HEAD`, versão do app, SDK, Expo Go ou build, modelo, Android, resolução e navegador. Há trabalho local sem commit. Em caso de branch ou versão incorreta, confirme o alvo antes de testar. Preserve os arquivos existentes. Não altere o código, não descarte mudanças, não faça checkout, commit, push, publicação ou implantação.
3. A rodada anterior teve 28 aprovações, quatro falhas em R01–R04 e um bloqueio em P03 entre 33 cenários. Comece por P01–P03 e R01–R05. Continue os cenários independentes se faltar acesso a algum recurso. Em caso de exposição ou perda de dados, suspenda as operações afetadas e registre o risco imediatamente.
4. Use o Android disponível e repita em aparelho físico e build própria quando disponíveis. O ambiente de referência foi BlueStacks Pie64, Android 9, Expo Go 58.0.7, SDK 58 e Metro 8081. Reutilize os servidores do projeto se ativos. Para iniciar, use `npm start` na raiz e `npm run preview` em outro terminal para a Web em http://localhost:3000. No Android use o endereço LAN anunciado pelo Expo. Confira o dispositivo antes de enviar comandos.

```powershell
$adb = "C:\Program Files\BlueStacks_nxt\HD-Adb.exe"
& $adb devices
```

5. Use toques reais no seletor, compartilhamento, Voltar, duplo toque, teclado e rolagem. Acompanhe Metro, React Native DevTools e Logcat. Diferencie interface, depurador, API e testes automatizados. Não injete estados que contornem a etapa avaliada. Use dados fictícios. Não envie arquivos, mensagens ou notificações a terceiros.

## 2. P03 · Acesso pessoal e Supabase

O destino de `.env.local` é o projeto de **desenvolvimento** existente. Há uma conta anterior fora do teste. Não há instância separada de produção confirmada. Use somente A e B pelo aplicativo. Não use chaves administrativas, SQL de escrita, cadastros reais ou alterações de Auth, políticas e migrações.

Se tiver acesso de leitura ao painel ou conector, confira as versões abaixo. As seis migrações funcionais e a complementar já foram aplicadas. Não reaplique scripts. Esta configuração substitui o diagnóstico anterior de três migrações.

| Versão | Migração |
|---|---|
| 20261221144210 | financas_initial |
| 20261221165404 | categorias_pessoais |
| 20261221200814 | referencia_e_planejamento |
| 20261223181656 | evolucao |
| 20261223181659 | fluxo_local |
| 20261223181702 | espacos_alertas |
| 20261223181838 | indices_e_vinculos |

- Na preparação, as 15 tabelas tinham RLS e chave primária. O esquema privado `financas` deve permanecer fora da Data API. O app usa RPCs. O despacho de notificações é restrito ao serviço. A proteção contra senhas vazadas estava desativada. Registre a situação sem mudar controles.
- A e B têm e-mail confirmado, Conta pessoal, R$ 1.000,00 e extrato inicialmente vazio. Confira antes de gravar. Se houver diferenças, preserve dados existentes, registre o saldo S e reconcilie pelas variações.
- Siga docs/supabase-qa.md (local, `docs/supabase-qa.md`). As credenciais estão em `%LOCALAPPDATA%\MeuBolso\QA\A.xml` e `B.xml`, protegidas pelo Windows DPAPI no mesmo computador e usuário. Use `Import-Clixml` em memória apenas para preencher o login. Não imprima credenciais, não passe senhas em argumentos de comandos e não registre e-mails, tokens ou identificadores pessoais em logs, capturas, ZIP ou relatório. Se necessário, solicite login local ao responsável, sem pedir senhas no chat. Os endereços sintéticos não recebem e-mail.
- Abra A no Android e A na Web para sincronização. Use B em perfil separado ou janela privada. Confira a identidade antes de cada ação. Após mudança remota, use Atualizar dados ou puxe a tela de consulta. O teste anterior por API confirmou três sessões simultâneas, repetição de lote sem duplicação, conflito por revisão, recusa de titular incorreto, convite e revogação. Refaça os fluxos pelo app. A ausência de acesso administrativo de leitura não impede testes funcionais com A e B.

## 3. QA-01 · Importação e exportação no Extrato

Reinicie **somente a demonstração** em Início → Reiniciar demonstração → Começar só com R$ 1.000. Grave estes arquivos UTF-8 em Downloads do Android, sem as cercas Markdown. Use nomes exclusivos da rodada. A conta deve aceitar as datas. Abra dezembro de 2026 no Extrato. Se houver datas futuras no aparelho, diferencie pendências de valores efetivados e repita com datas passadas para validar o caixa.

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

A falha anterior era a rejeição de leitura em FileSystemFile.text antes da prévia. Agora o seletor usa a URI autorizada pelo Android diretamente e a exportação aguarda o fim da escrita. Não conceda permissões gerais adicionais de armazenamento.

| R01 · Ação | Resultado esperado |
|---|---|
| Extrato → Importar ou exportar → Conta pessoal → Escolher CSV ou OFX. Voltar do seletor | Nenhuma gravação, botões disponíveis novamente |
| Selecionar cada arquivo, conferir e cancelar a prévia | Duas linhas por arquivo, acentos, datas, sinais e centavos corretos. Extrato vazio |
| Confirmar o CSV com toque duplo rápido | Apenas duas linhas. Resultado +R$ 11,11 |
| Confirmar o OFX | Quatro linhas. Receitas R$ 31,34, despesas R$ 16,90, resultado +R$ 14,44, saldo efetivado R$ 1.014,44 |
| Reimportar ambos e testar arquivo misto com repetição e uma linha inédita | Duplicatas identificadas. Só a inédita pode ser adicionada. Cancele esse caso para manter a base |
| Exportar e abrir em leitor CSV | Cabeçalho e quatro linhas em UTF-8. Compare campos e totais. Reimporte na mesma conta e confira a deduplicação |
| Arquivo vazio, só cabeçalho, data impossível, valor inválido, OFX incompleto, mais de 2 MB, 501 linhas e data anterior à referência | Mensagem em português, nenhuma inclusão parcial e nova tentativa disponível |

Teste também um provedor desconectado, se disponível. Diferencie falha de seleção, leitura, formato e persistência. Uma falha induzida e tratada corretamente é um resultado esperado.

## 4. QA-02 · PDF do Extrato, Dashboard e fechamento anual

O PDF gerado pelo Expo antes ficava fora do cache autorizado para compartilhamento. A nova versão grava uma cópia no cache do projeto. Confira **tela, abertura do compartilhamento nativo, arquivo recebido e conteúdo** em cada contexto. Cancele e volte ao app, depois repita e salve localmente.

| Código | Preparação e conferência |
|---|---|
| R02 | Reinicie a demonstração. Registre Café −12,34 e Bônus +23,45 com a tag Ação nas datas do CSV. Inclua Controle −5,00 em dezembro sem tag. Filtre #Ação no Extrato. O PDF deve conter somente Café e Bônus e resultado +R$ 11,11 |
| R03 | Com os mesmos três registros, selecione Conta pessoal em Dashboard → Análises. Dezembro de 2026 deve dar +R$ 6,11. Novembro vazio deve mostrar totais zero e indicação de ausência de lançamentos. Depois acrescente 52 despesas semanais de R$ 1 desde 01/01/2026. Personalize de 01/01 a 31/12/2026. Espere 55 linhas, receitas R$ 23,45, despesas R$ 69,34 e resultado −R$ 45,89 |
| R04 | Reinicie e configure Itaú com R$ 1.000 em 01/01/2025. Registre −R$ 100 em 31/12/2025 e −R$ 50 em 01/01/2026. Abra o anual de 2025. Itaú R$ 900, despesas R$ 100, patrimônio R$ 1.000 de janeiro a novembro e R$ 900 em dezembro. A saída de 2026 deve ficar fora do relatório de 2025 |
| R05 | No ano corrente, confira a data de corte parcial e a soma de todas as contas mesmo com uma única conta selecionada no Dashboard. Compare com saldos calculados de forma independente |

- Verifique datas, acentos, categorias, valores, filtros, títulos longos, quebras e continuidade das linhas em todas as páginas. O relatório extenso ocupou três páginas no teste anterior. A quantidade pode variar conforme o renderizador.
- O BlueStacks anterior salvou o PDF no Gerenciador de Mídia e não possuía leitor. Se necessário, transfira apenas o arquivo fictício ao PC e abra em leitor local. Registre a abertura no Android como bloqueada se não houver leitor, mesmo com o conteúdo validado no PC.
- Confira leitura pelo destinatário depois do retorno ao app e limpeza das cópias do projeto após uma hora ou na exportação seguinte depois de expiradas. Não altere o relógio nem apague cache para simular a expiração. Se a janela não transcorrer, registre a verificação como pendente.

## 5. Verificação das seis melhorias

Registre um parecer separado por melhoria e vincule os códigos do checklist. Verifique temas claro e escuro, fonte ampliada, teclado visível, botões acessíveis e valores ocultos pelo olho.

| Item | Teste e critério de aceite |
|---|---|
| MEL-01 · Erros | Induza erros seguros de leitura, arquivo inválido, indisponibilidade de compartilhamento e conexão. Diferencie falha ao gerar de falha ao compartilhar. Mensagens úteis em português, sem exceções nativas, caminhos ou conteúdo financeiro nos logs. Identifique casos não reproduzíveis |
| MEL-02 · Faturas | Em C04 com R$ 40 em aberto, tentar pagar e estornar R$ 41. Conferir máximo junto ao campo e mensagens específicas de pagamento e estorno com R$ 40,00. Tentar zero, antecipar sem seleção e dar desconto maior que a soma selecionada. Nenhuma alteração de caixa, limite ou histórico nas recusas |
| MEL-03 · Fechamento | Configure corte dia 25, vencimento dia 5. Feche manualmente e quite a fatura de 05/01/2027. Compras de 23 e 25/12/2026 devem ser recusadas com indicação do vencimento e próxima data, 26/12. Uma compra no dia 26 deve entrar em 05/02/2027 se livre. Teste série que cruza fatura fechada, sem inclusão parcial. A regra de recusa foi mantida |
| MEL-04 · Orçamento | Em 23/31 dias, gastar R$ 84 de R$ 100. Margem 5 mostra ritmo com previsão para o dia 28. Margem 15 retira o ritmo e mantém consumo de 84%. Testar marcos de 80, 90 e 100% e excesso de R$ 5 ao chegar a R$ 105, sem alerta de ritmo redundante. Em outra data recalcule pelo percentual do mês, sem mudar o relógio. Se a combinação for inviável, documente |
| MEL-05 · Disponibilidade | Em I01–I02, R$ 1.000 menos R$ 100 pendentes, R$ 200 de cartão e R$ 100 reservados deixam R$ 600 por cinco dias, R$ 120/dia. Pagar R$ 50 reduz caixa e dívida igualmente. Acrescentar R$ 600 pendentes deve deixar zero livre. Editar essa pendência para R$ 700 deve mostrar déficit de R$ 100 e R$ 0/dia. Distinguir os três estados sem mostrar valor negativo como livre |
| MEL-06 · Operações simultâneas | Tocar rapidamente em selecionar, confirmar, exportar CSV e compartilhar PDF. Conferir progresso, bloqueio das ações concorrentes, uma operação efetiva, retorno após erro ou cancelamento e nova tentativa sem travar. Fechar o seletor de compartilhamento não comprova entrega |

## 6. Regressão completa

Execute os passos e valores do checklist (local, `docs/checklist-android.md`) para cada código. Reinicie a demonstração com R$ 1.000 entre blocos independentes, preservando o estado dentro das sequências.

| Bloco | Quantidade | Ênfase |
|---|---:|---|
| P01–P03 | 3 | Preparação, acessibilidade, ambiente e autenticação |
| D01–D06 | 6 | Navegação, tema persistente, edição, transferências, validação, privacidade |
| C01–C07 | 7 | Cartão de R$ 1.000, compra de R$ 300 em três vezes, baixas de R$ 40 e R$ 20, estorno de R$ 10, quitação de R$ 30, antecipação por R$ 190. Caixa final R$ 720, limite restaurado. Nova compra de R$ 100 em 33,34 + 33,33 + 33,33 |
| T01–T05 | 5 | Tags múltiplas sem dupla contagem, renomear, excluir, regra por palavra e reclassificação em lote |
| I01–I07 | 7 | Indicador diário, margem, simulação de seis meses, conversão única, radar com três meses anteriores |
| R01–R05 | 5 | Arquivos e fechamento conforme seções 3 e 4 |
| A01–A04 | 4 | Persistência, biometria, inatividade de cinco minutos, encerramento sem biometria, repetição de cartão e tags em A com conferência na segunda sessão |
| O01–O05 | 5 | Criar e editar offline de R$ 45 para R$ 50, criar e excluir R$ 20, reiniciar, reconectar por até 60 s, interromper envio e conferir ausência de duplicações. Provocar conflito com A na Web. Registrar as duas versões antes de descartar somente a fila fictícia dessa rodada |
| E01–E05 | 5 | A convida B internamente. Cancele qualquer envio de e-mail. Confira privacidade antes do aceite, privilégios, vínculos seletivos de conta, cartão e orçamento, desvinculação, remoção e revogação. Histórico pessoal sempre privado |
| N01–N06 | 6 | Permissão, avisos de conta e cartão, resumo semanal, toque e cancelamento em diferentes estados do app. Verificar ausência de valores na tela bloqueada |

Para O02, use build instalada com bundle embarcado e biometria compatível. Para notificações, confira a build nativa e o horário local das 9h. Registre eventos futuros como pendentes com data e hora de revisão. N06 depende de EAS, FCM e worker de teste ativo. Na preparação havia apenas a fila do banco. Sem infraestrutura, marque bloqueado. Não habilite envio remoto ou altere o relógio.

Na Web, repita login, importação, cancelamento, arquivo vazio e inválido, download de CSV e impressão ou salvamento de PDF. No iOS, se disponível, repita seletor, prévia, compartilhamento e retorno ao app. Diferencie execução real, bundle gerado e plataforma indisponível.

## 7. Verificações técnicas e entrega

Execute na raiz e registre resultados reais, versões e erros relevantes. A referência anterior foi 43 testes aprovados e 20/20 no Expo Doctor. Não aplique correções automáticas durante o QA.

```powershell
npx expo lint
npx tsc --noEmit
npm test
npx expo-doctor
```

Crie **`docs/qa/QA_REPORT_02.md`** e um arquivo **`docs/qa/evidencias/MeuBolso-QA-02.zip`** com evidências revisadas e sem segredos. Preserve QA_REPORT.md, DEV_FIX_REPORT.md e o checklist original. Se a entrega já existir, use um sufixo de data e hora. Inclua no relatório os seguintes itens.

1. Resumo executivo e decisão **aprovar**, **reprovar** ou **manter pendente**, com justificativa. Separe os 33 cenários comparáveis dos 20 adicionais. A soma dos quatro estados deve fechar em 53. Não some MEL, subcasos e plataformas extras como códigos adicionais.
2. Ambiente, branch, commit, alterações locais relevantes, ferramentas, datas, métodos de interação e limitações. Identifique usuários só como A e B.
3. Uma linha por código com resultado, passos, esperado, observado, valores, evidência e necessidade de reteste. Use PASS para execução completa, FAIL para divergência observada, BLOCKED para pré-requisito ausente e PENDING para etapa ainda não executada. Uma falha obrigatória reprova o código mesmo se outra parte estiver bloqueada. Não aprove cenários incompletos.
4. Parecer individual para QA-01, QA-02, MEL-01 a MEL-06 e P03. Explique o que mudou desde a rodada anterior. Diferencie comprovação no Android, no PC e em testes automatizados.
5. Para cada defeito, informe ID, severidade, frequência, pré-condições, reprodução mínima, impacto, esperado, observado e evidência sanitizada. Separe fatos de hipóteses. Documente bloqueios com pré-requisito para retomada.
6. Inclua resultados técnicos e um índice das capturas, PDFs, CSV e recortes de log organizados por código. Não inclua XML de credenciais, .env, dump de banco, capturas de login, notificações alheias ou logs brutos.

Não aprove a versão com divergência de saldo ou limite, perda ou duplicação, acesso indevido, falha de bloqueio, travamento impeditivo ou falha obrigatória de importação e PDF. Explicite o risco de qualquer cobertura pendente.

Ao finalizar, restaure rede, fonte, tema e preferências alteradas. Cancele avisos de teste após a observação ou registre os ainda agendados com data de revisão. Remova somente arquivos e dados fictícios desta execução quando for possível pela interface, respeitando faturas fechadas. Registre resíduos inevitáveis. Não exclua A ou B, não apague filas preexistentes e não limpe o armazenamento do app. Encerre as sessões de teste e confira o estado final do repositório. Entregue os caminhos dos artefatos e um resumo das prioridades para a próxima ação.
