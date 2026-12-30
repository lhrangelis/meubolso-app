# Segunda evolução · features · 22/12/2026
Partida limpa em 20202d7. O texto contém módulos 1, 2 e 4. Sem implantação, commit ou integração bancária.
## 1
Compatibilidade por capacidade do snapshot. O cache fica separado por titular e projeto.

### [SUCESSO] Fluxo financeiro
Arquivos em package.json, package-lock.json, src/app/{despesa,extrato,index}.tsx, src/backend/{access.tsx,storage.ts,offline.ts}, src/{credit,labels,overview,shared}.tsx, src/domain/ledger.ts, src/state/ledger.tsx, tests/{database,ledger}.test.mjs e supabase/migrations/20261222175243_fluxo_local.sql.
Pagamento e desconto ficam no lançamento. A fila persiste operações por titular, com revisão e recibo. Tags têm vínculo único e não entram na soma do orçamento. Corrigidos delimitadores SQL e cenário que tentava inserir em ciclo fechado. npm run typecheck, npm run lint, npm test (29/29, inclusive PGlite), npx expo export --platform all passaram. Revisar em aparelho com internet intermitente. Exige sessão válida e migração para sincronização. Cache nativo cifrado, web com chave não exportável no IndexedDB, use dispositivo confiável. Conflito mantém a fila até decisão explícita. Crédito limitado ao saldo devedor.
## 2

### [SUCESSO] Inteligência
Arquivos src/domain/ledger.ts, src/scenarios.tsx, src/app/{index,despesa}.tsx, tests/ledger.test.mjs. Reuso da projeção e do formulário, sem escrita até converter. Sem nova persistência no backend, usa o snapshot. Margem por sessão de tela, radar por nome normalizado (último valor por mês em 3 a 6 meses anteriores). Homônimos podem gerar alerta. Corrigidos colisão de componente e lint. npm run typecheck, npm run lint, npm test (33/33) e exportação Expo Android/iOS/web passaram.
## 4

### [PARCIAL] Alertas, relatórios e espaços
Implementação local concluída. A entrega real de notificações e o compartilhamento nativo aguardam ambiente de homologação.
- Arquivos app.json, package.json, package-lock.json, src/alerts{,.native}.tsx, src/reports.tsx, src/spaces.tsx, src/app/{_layout,contas,dashboard,index,extrato}.tsx, src/overview.tsx, src/domain/ledger.ts, supabase/dispatch.mjs, supabase/migrations/20261222180123_espacos_alertas.sql, tests/{database,ledger}.test.mjs.
- Convite de sete dias por e-mail confirmado, com envio manual via mailto. RLS restringe vínculos aos membros. A função privada retorna resumos, o titular conserva edição exclusiva. Testados dois titulares, remoção, contas, cartões, orçamentos, e-mail incorreto, negação de acesso ao despacho e isolamento das filas.
- Agenda local ou remota por aparelho e notificações sem valores. Serviço Node testado com transporte simulado e PostgreSQL local. A ativação exige EAS, credenciais e agendamento de servidor. Monitorar tickets recusados e eventual duplicação após falha de transporte. Sem teste real de APNs/FCM.
- PDF filtrado com tabelas e HTML escapado. Ano corrente parcial, saldo por instituição no caixa e patrimônio líquido mês a mês. Conferir impressão, compartilhamento e biometria em aparelho.
- Revisão de integração nos arquivos src/backend/{client.ts,access.tsx,browserCache.ts,offline.ts,storage.ts}, src/state/ledger.tsx, src/credit.tsx e migração de fluxo local. Proteção do cache, retomada biométrica, fila sem bloqueio durante envio lento, preservação de pagamentos em clientes antigos. Ajustes no lint de notificações e sessão. Instruções em README.md, docs/evolucao-local.md e docs/execucao/EXECUTION_LOG.md.
- npm run typecheck e npm run lint sem erros ou avisos. npm test 37/37 aprovados. Seis migrações em PGlite, sem alteração do Supabase remoto. npx expo export --platform all concluiu Android, iOS e web em diretório temporário. Expo Doctor 20/20. Exportação de bundles não substitui uma build nativa. npm audit --package-lock-only indicou os mesmos 17 pacotes no HEAD e no diretório de trabalho, 5 moderados e 12 altos. Evitada atualização forçada do SDK.
- Nenhum commit, push, stage, merge ou mudança de branch. Nenhum envio real de convite ou notificação. Sem Pluggy. Roteiro de homologação em docs/evolucao-local.md.
