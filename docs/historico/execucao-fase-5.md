# Resumo executivo · 22/12/2026

Implementação local na branch **features**, sobre ee9f05d. Sem commit, push, staging ou implantação. Os percentuais medem itens implementados do roteiro, incluindo os que a Fase 4.1 já atendia. O aceite físico permanece pendente.

| Módulo | Cobertura funcional local | Conferência principal |
| --- | --- | --- |
| Contas | 8/8 · 100% | Arquivamento e proteção da última ativa |
| Categorias | 6/6 · 100% | Tipos, hierarquia, exclusão segura e lote |
| Gestão | 10/10 · 100% | Séries finitas, vencimentos, cartão, arquivos |
| Planejamento | 8/8 · 100% | Alertas, cópia e diferenças de progresso |
| Dashboard | 8/8 · 100% | Agregação por titular, projeções e comparações |

## Como testar

1. No PowerShell abra a pasta do projeto. Execute `git branch --show-current` e confira **features**. Com Node 24, execute `npm.cmd ci` se ainda não instalou as dependências desta versão.
2. Execute `npm.cmd run preview`, abra [localhost:3000](http://localhost:3000) e escolha **Explorar demonstração**. Use somente dados fictícios. Recarregar restaura a amostra.
3. Em **Contas**, confira o exemplo de sincronização da poupança e cadastre um cartão. Em **Adicionar**, crie uma categoria e uma regra, depois uma despesa parcelada. Em **Extrato → A pagar**, avance o mês. Volte a **Contas** para fechar, reabrir e registrar o pagamento. Esse registro não movimenta um banco real.
4. Em **Planejar**, copie limites e atualize uma meta. Em **Dashboard → Análises**, altere as datas e confira renda, gastos e projeção. Siga os [casos de teste](../qa/testes-por-fase.md) para arquivos, privacidade e demais cenários.
5. Para o modo pessoal, siga a [configuração](../configuracao.md) em um Supabase de teste. Aplique somente as migrações ausentes em ordem, incluindo a quarta. Para celular, encerre a prévia com Ctrl+C e execute `npm.cmd start`. Use cliente compatível com SDK 58 e os novos módulos.
6. Para reproduzir as verificações, execute `npm.cmd run typecheck`, `npm.cmd run lint`, `npm.cmd test`, `npx.cmd expo install --check`, `npx.cmd expo-doctor` e `npx.cmd expo export --platform all`.

## Revisão final

- TypeScript e ESLint passaram. Testes passaram em 23/23, inclusive PostgreSQL em memória com quatro migrações e dois titulares. Expo Doctor aprovou 20/20 verificações, dependências compatíveis e exportações web, Android e iOS concluídas.
- Na demonstração web, duas parcelas pendentes de R$ 50,01 e R$ 50,00 em meses consecutivos mantiveram o saldo de R$ 15.231,20. Após o teste refinei o cálculo de renda comprometida e acrescentei um teste para despesas recorrentes variáveis.
- Conferir aparelhos físicos, seletor de arquivos, compartilhamento, biometria, dados reais anonimizados, conflitos em rede e o ambiente Supabase hospedado. Os alertas do npm registrados no módulo 3 continuam para revisão. A validação Expo verifica compatibilidade das versões.
- Limites adotados incluem 120 ocorrências, 500 registros por arquivo, pagamento integral e confirmação manual das pendências. O histórico de sincronização é somente leitura, com evento fictício na amostra. Sem integração Pluggy. Veja [regras e hipóteses](../arquitetura.md).

# Evolução local · features · 22/12/2026
Base limpa. SDK 58, PostgreSQL via RPC, testes PGlite. Referência e saldo negativo existentes.

## 1 · Contas [SUCESSO]
src/app/{contas,despesa}.tsx, src/shared.tsx, src/domain/ledger.ts, supabase/migrations/20261222042408_evolucao.sql e tests/database.test.mjs. Mantidos saldo com sinal e referência. Arquivamento preserva consolidado e histórico. Origem sincronizada e eventos são somente leitura, sem Pluggy. A última conta ativa é protegida.
npm run typecheck, npm run lint e npm test (18/18) passaram. npx expo export --platform all passou após liberar execução do Hermes. Conferir símbolos no dispositivo.

## 2 · Categorias [SUCESSO]
src/{category-editor,shared,state/ledger,app/despesa,app/extrato}.tsx, src/{backend/storage,domain/ledger}.ts, evolucao.sql e tests/database.test.mjs. Nomes únicos por titular, Outros é a alternativa comum para registros antigos. Um nível de filhos, regra mais específica primeiro, seleção manual prevalece. Lotes atômicos incrementam uma revisão por item. Exclusão protegida por chaves estrangeiras.
Typecheck e lint sem erros, 18/18 testes, exportação das três plataformas aprovada. Revisar modal em telas pequenas.

## 3 · Gestão [SUCESSO]
app.json, package*.json, src/{credit,files,shared,app/contas,app/despesa,app/index,app/extrato}.tsx, src/{domain/ledger,backend/storage}.ts, evolucao.sql, tests/{ledger,database}.test.mjs. Parcelas com centavos residuais no início, até 120 ocorrências, pagamento integral por ciclo. CSV e OFX UTF-8 com prévia e deduplicação conservadora. Expo instalou document-picker, file-system e sharing. npm informou 5 alertas moderados e 12 altos no conjunto instalado. Sem atualização forçada.
Após ajustar o ID do rascunho para o lint, typecheck, lint, 20/20 testes e exportação tripla passaram. Validar arquivos reais anonimizados e compartilhamento em aparelhos.

## 4 · Planejamento [SUCESSO]
src/app/{planejamento,contas,index}.tsx, src/{domain/ledger,backend/storage}.ts, evolucao.sql, tests/{ledger,database}.test.mjs. Cópia apenas dos limites ausentes. Avisos internos recalculados no Início e em Planejar, sem push. Sugestão inclui mês atual e mês final. Histórico por diferença do acumulado, sem mexer no banco vinculado.
Typecheck e lint limpos, 21/21 testes e exportação tripla aprovada. Conferir o arquivamento em tela estreita.

## 5 · Dashboard [SUCESSO]
src/{overview,app/dashboard,state/ledger}.tsx, src/{backend/storage,domain/ledger}.ts, evolucao.sql e tests/{database,ledger}.test.mjs. Agregação mensal por RPC, com conferência de revisão. Análises complementares no dispositivo a partir dos dados já carregados. Heurísticas descritas em docs/arquitetura.md.
Typecheck, lint, 22/22 testes e exportação Android, iOS e web passaram. Validar com histórico mais longo e comparar com os extratos originais.

## Ajuste de acesso pessoal
Configuração local restaurada fora do Git. O Supabase conectado contém as três migrações da Fase 4.1. Em src/backend/storage.ts, src/state/ledger.tsx, src/shared.tsx e src/category-editor.tsx, o cliente passou a permitir a leitura anterior e avisar antes de gravações incompatíveis. Nenhum script aplicado no serviço remoto.

## Segunda rodada · 22/12/2026
Escopo recebido 1, 2 e 4. Não há requisitos para 3 e 5. Manter o banco publicado intocado. Estorno abate dívida até zerar, sem gerar receita. A fila só assume lançamentos quando há suporte a recibos. Indicadores derivados em centavos no domínio compartilhado para funcionar também offline. Considerar todas as despesas pendentes por prudência e alertar acima de 80% da renda prevista na simulação.

Espaços usam vínculo revogável e visibilidade de resumos, sem dar a terceiros acesso ao razão pessoal. O convite fica associado ao e-mail confirmado. O administrador escolhe enviar o aviso no cliente de e-mail. A notificação semanal não exibe valores na tela bloqueada. Despacho remoto pelo servidor em processo separado, sem chave privilegiada no cliente. O PDF de período respeita o filtro e o anual consolida todos os bancos. A abertura offline usa o desbloqueio local apenas quando o provedor sinaliza falha temporária e existe identidade protegida. Mantidos acesso online de primeira utilização e isolamento da demonstração.
