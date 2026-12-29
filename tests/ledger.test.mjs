import test from 'node:test';
import assert from 'node:assert/strict';
import { financialEvents } from '../src/domain/notifications.ts';

test('Central separa limites, meta e saldo, incluindo o mês anterior na virada do ano', () => {
  const now = new Date(2027,0,10).getTime();
  const data = {
    entries: [
      { id:'1', kind:'Despesa', at:now, title:'Almoço', category:'Comida', cents:80 },
      { id:'2', kind:'Receita', at:new Date(2026,11,30).getTime(), title:'Salário', cents:1000 },
    ],
    budgets:[{month:2027*12, category:'Comida', limit:100}],
    goals:[{id:'g',name:'Viagem',target:100,saved:100}],
  };
  const kinds = () => financialEvents(data,99,100,now).map(e=>e.kind).sort();
  assert.deepEqual(kinds(),['expense','goal','low','month','near']);
  data.entries[0].cents = 100;
  assert.deepEqual(kinds(),['expense','full','goal','low','month']);
  assert.ok(!financialEvents(data,100,100,now).some(e=>e.kind==='low'));
  assert.ok(!financialEvents(data,-1,null,now).some(e=>e.kind==='low'));
});

test('Central distingue Pix recebido, compra no cartão, pendências e aumento de assinatura', () => {
  const now = new Date(2026,9,8).getTime();
  const charge = {account:'a',kind:'Despesa',title:'Streaming',category:'Assinaturas',cents:1500,at:now};
  const entries = [
    {...charge,id:'new',card:'c',pending:true},
    {...charge,id:'old',card:'c',at:new Date(2026,8,5).getTime(),cents:1000},
    {...charge,id:'future',at:now+1000},
    {...charge,id:'pending',pending:true},
    {...charge,id:'pix',title:'Pix recebido',kind:'Receita'},
    {...charge,id:'own',title:'Pix recebido',kind:'Transferência'},
  ];
  const kinds = () => financialEvents({entries,budgets:[],goals:[]},0,null,now).map(e=>e.kind).sort();
  assert.deepEqual(kinds(),['expense','increase','month','pix']);
  entries[0].series='Parcelado';
  assert.deepEqual(kinds(),['expense','month','pix']);
});
import {
  exclusive,
  finishImport,
  processing,
  step,
  shareFile,
  retention,
} from '../src/domain/transfers.ts';
import {
  financeChannel,
  belongsToOtherAccount,
  preserveAlerts,
  alertStep,
  AlertSetupError,
} from '../src/domain/notificationSetup.ts';
import {
  advancePreview,
  paymentError,
  closedInvoiceMessage,
  roomText,
  consumption,
  hasDuplicates,
  dailyRoom,
  pace,
  radar,
  simulate,
  queueEntries,
  annualReport,
  reportHtml,
  calendarAlerts,
  available,
  settle,
  outstanding,
  overview,
  threshold,
  suggested,
  replicate,
  schedule,
  parseStatement,
  invoiceDate,
  report,
  budgetPercent,
  parseOpening,
  calendarDay,
  formatDateInput,
  beforeOpening,
  periodInsights,
  budgetSummary,
  balance,
  totals,
  parseCents,
  sample,
  byCategory,
  select,
  current,
  withCategory,
  normalize,
  monthDate,
  parseDate,
} from '../src/domain/ledger.ts';

test('R$ 1.000 menos R$ 45', () => {
  const a = sample(true).accounts[0];
  assert.equal(
    balance(a, [{ account: a.id, kind: 'Despesa', cents: 4500 }]),
    95500,
  );
});
test('transferência altera saldos individuais sem inflar os fluxos', () => {
  const rows = [
    {
      account: 'a',
      to: 'b',
      kind: 'Transferência',
      cents: 20000,
      at: Date.now(),
    },
  ];
  assert.equal(balance({ id: 'a', opening: 100000 }, rows), 80000);
  assert.equal(balance({ id: 'b', opening: 10000 }, rows), 30000);
  assert.deepEqual(totals(rows), { income: 0, spent: 0, result: 0, count: 0 });
  assert.equal(select(rows, current(), 'b').length, 1);
});
test('dashboard confere com o extrato e os saldos das contas', () => {
  const { entries, accounts } = sample();
  const rows = select(entries, current());
  assert.equal(totals(rows).income, 585000);
  assert.equal(
    totals(rows).spent,
    byCategory(rows).reduce((n, g) => n + g.value, 0),
  );
  assert.equal(
    accounts.reduce((n, a) => n + balance(a, entries) - a.opening, 0),
    totals(entries.filter((e) => !e.pending)).result,
  );
  assert.equal(select(entries, current() - 6).length, 0);
});
test('datas válidas e centavos exatos', () => {
  assert.equal(parseDate('31/02/2024'), null);
  assert.ok(parseDate('29/02/2024'));
  assert.equal(parseCents('0,1'), 10);
  assert.equal(parseCents('0.01'), 1);
  assert.equal(parseCents('0', true), 0);
});
test('rejeita ambiguidade, zero, negativos e mais de duas casas', () => {
  for (const value of [
    '0',
    '',
    '0,00',
    '-12',
    '2.999',
    '1.00,00',
    '1e4',
    '999999999',
  ]) {
    assert.equal(parseCents(value), null);
  }
});
test('categoria pessoal acompanha o orçamento e a despesa sem alterar o saldo', () => {
  const data = sample();
  const next = withCategory(data, undefined, 'Saúde');
  next.entries = [
    { kind: 'Despesa', category: 'Saúde', cents: 1234, account: '1' },
    ...data.entries,
  ];
  next.budgets = [
    { category: 'Saúde', month: current(), limit: 5000 },
    ...data.budgets,
  ];
  const edited = withCategory(next, 'Saúde', 'Farmácia');
  assert.equal(edited.budgets[0].category, 'Farmácia');
  assert.equal(
    byCategory(edited.entries).find((g) => g.category === 'Farmácia').value,
    1234,
  );
  assert.equal(
    balance(data.accounts[0], edited.entries),
    balance(data.accounts[0], next.entries),
  );
  assert.equal(normalize(' FARMÁCIA '), 'farmacia');
  assert.equal(next.entries[0].category, 'Saúde');
});
test('transferência editada e excluída, limites do mês e consolidado', () => {
  const a = { id: 'a', opening: 100000 },
    b = { id: 'b', opening: 20000 };
  const m = current();
  const last = monthDate(m).getTime() - 1;
  const rows = [
    { kind: 'Receita', account: 'a', at: last, cents: 50000 },
    {
      kind: 'Transferência',
      account: 'a',
      to: 'b',
      at: last + 1,
      cents: 30000,
    },
    { kind: 'Despesa', account: 'b', at: last + 1, cents: 12000 },
  ];
  assert.equal(select(rows, m - 1).length, 1);
  assert.equal(totals(select(rows, m)).result, -12000);
  assert.equal(balance(a, rows), 120000);
  assert.equal(balance(b, rows), 38000);
  rows[1].cents = 20000;
  assert.equal(balance(a, rows) + balance(b, rows), 158000);
  rows.splice(1, 1);
  assert.equal(balance(a, rows), 150000);
  assert.equal(balance(b, rows), 8000);
});

const january = 2026 * 12;
const accounts = [
  { id: 'a', opening: 1000 },
  { id: 'b', opening: 200 },
];
function entry(month, day, cents, to) {
  return {
    account: 'a',
    at: monthDate(month, day).getTime(),
    kind: to ? 'Transferência' : 'Despesa',
    cents,
    to,
  };
}
test('janeiro compara até o mesmo dia de dezembro e projeta em centavos', () => {
  const rows = [
    entry(january - 1, 10, 100),
    entry(january - 1, 11, 200),
    entry(january, 10, 401),
    entry(january, 11, 500),
  ];
  const data = periodInsights(
    accounts,
    rows,
    january,
    '',
    monthDate(january, 10),
  );
  assert.equal(data.previous.spent, 100);
  assert.equal(data.now.spent, 401);
  assert.equal(data.history.at(-1).balance, 499);
  assert.equal(data.projection, -343);
});
test('histórico preserva saldo anterior à janela e neutraliza transferências somente no consolidado', () => {
  const rows = [entry(january - 8, 1, 100), entry(january, 2, 300, 'b')];
  const read = (id) =>
    periodInsights(accounts, rows, january, id, monthDate(january + 1, 2));
  assert.deepEqual(
    read('').history.map((p) => p.balance),
    [1100, 1100, 1100, 1100, 1100, 1100],
  );
  assert.equal(read('a').history.at(-1).balance, 600);
  assert.equal(read('b').history.at(-1).balance, 500);
  assert.equal(read('b').now.income, 0);
  assert.equal(read('a').projection, null);
});
test('respeita fevereiro bissexto e oculta estimativas sem base ou no fechamento', () => {
  const march = 2024 * 12 + 2;
  const read = (day) =>
    periodInsights(
      accounts,
      [entry(march, 1, 700), entry(march - 1, 29, 25)],
      march,
      '',
      monthDate(march, day),
    );
  assert.equal(read(30).previousDays, 29);
  assert.equal(read(30).previous.spent, 25);
  assert.equal(read(6).projection, null);
  assert.equal(read(7).projection, -1925);
  assert.equal(read(31).projection, null);
  assert.equal(
    periodInsights(accounts, [], march, '', monthDate(march, 10)).projection,
    null,
  );
});
test('alerta por categoria mesmo abaixo do limite total e isola gastos sem orçamento', () => {
  assert.deepEqual(
    budgetSummary(
      [
        { category: 'A', limit: 100 },
        { category: 'B', limit: 500 },
      ],
      [
        { category: 'A', value: 150 },
        { category: 'C', value: 200 },
      ],
    ),
    { covered: 150, outside: 200, exceeded: 1, limit: 600 },
  );
});
test('aceita valores brasileiros e limita negativos ao saldo inicial', () => {
  assert.equal(parseCents('1.000,00'), 100000);
  assert.equal(parseOpening('-1.234,56'), -123456);
  assert.equal(parseOpening('--5'), null);
  assert.equal(parseCents('-1.000,00'), null);
  assert.equal(formatDateInput('29122026'), '29/12/2026');
});
test('percentuais distinguem limite exato, excesso e ausência de orçamento', () => {
  assert.deepEqual(
    [9999, 10000, 10001].map((n) => budgetPercent(n, 10000)),
    ['99%', '100%', '>100%'],
  );
  assert.equal(
    budgetSummary([], [{ category: 'A', value: 5000 }]).outside,
    5000,
  );
  assert.equal(budgetPercent(5000, 0), '—');
});
test('data de referência limita o histórico e considera a transferência uma vez', () => {
  const day = monthDate(january, 10).getTime();
  const dated = [accounts[0], { ...accounts[1], opened: calendarDay(day) }];
  assert.equal(beforeOpening(dated, day - 1, 'a', 'b').id, 'b');
  assert.equal(beforeOpening(dated, day, 'a', 'b'), undefined);
  const rows = [entry(january, 10, 50, 'b')];
  const all = periodInsights(dated, rows, january, '', monthDate(january, 15));
  assert.equal(all.history[4].balance, 1000);
  assert.equal(all.history[5].balance, 1200);
  const dest = periodInsights(
    dated,
    rows,
    january,
    'b',
    monthDate(january, 15),
  );
  assert.equal(dest.history[4].available, false);
  assert.equal(dest.history[5].balance, 250);
  assert.equal(dest.estimated, false);
  assert.equal(all.estimated, true);
});

test('parcelas preservam os centavos e o último dia do mês', () => {
  const base = {
    id: 'x',
    at: new Date(2028, 0, 31).getTime(),
    cents: 100,
    kind: 'Despesa',
    account: '1',
  };
  const rows = schedule(base, 'Parcelado', 3);
  assert.deepEqual(
    rows.map((e) => e.cents),
    [34, 33, 33],
  );
  assert.deepEqual(
    rows.map((e) => calendarDay(e.at)),
    ['2028-01-31', '2028-02-29', '2028-03-31'],
  );
  assert.equal(invoiceDate(base.at, { closing: 25, due: 5 }), '2028-03-05');
  assert.equal(
    balance(
      { opening: 50, id: '1' },
      rows.map((e) => ({ ...e, pending: true })),
    ),
    50,
  );
});
test('CSV e OFX aplicam regras e ignoram duplicatas', () => {
  const tags = [{ name: 'Café', keyword: 'cafe', kind: 'Despesa' }];
  const csv = 'Data;Descrição;Valor\n01/02/2025;Café;-1,25';
  const { rows } = parseStatement(csv, '1', [], tags);
  assert.equal(rows[0].category, 'Café');
  assert.equal(parseStatement(report(rows), '1', rows, tags).duplicates, 1);
  assert.equal(
    parseStatement(
      '<STMTTRN><DTPOSTED>20250201<TRNAMT>-1.25<NAME>Café</STMTTRN>',
      '1',
      rows,
      tags,
    ).duplicates,
    1,
  );
});

test('alertas exatos, sugestão e cópia sem sobrescrever limites', () => {
  assert.deepEqual(
    [79, 80, 89, 90, 100].map((n) => threshold(n, 100)),
    [undefined, 80, 80, 90, 100],
  );
  assert.equal(
    suggested({ target: 101, saved: 0, deadline: '2027-02-10' }, 2027 * 12),
    51,
  );
  assert.deepEqual(
    replicate(
      [
        { month: 1, category: 'a' },
        { month: 2, category: 'a' },
      ],
      1,
    ),
    [],
  );
});

test('projeção e patrimônio descontam fatura apenas uma vez', () => {
  const now = new Date(2026, 1, 12).getTime();
  const charge = {
    id: 'x',
    at: now,
    account: '1',
    card: 'k',
    kind: 'Despesa',
    title: 'Loja',
    cents: 70,
    pending: true,
    bill: '2026-03-01',
  };
  const summary = overview(
    [{ id: '1', opening: 100 }],
    [charge],
    now,
    now,
    '',
    now,
  );
  assert.equal(summary.wealth.at(-1).net, 30);
  assert.equal(summary.forecast[0].cash, 100);
  assert.equal(summary.forecast[1].cash, 30);
});

test('recorrência variável não é fixa, fatura recorrente conta uma vez', () => {
  const months = [0, 1, 2].flatMap((m) =>
    ['Mercado', 'Aluguel', 'Plano'].map((title, i) => ({
      title,
      kind: 'Despesa',
      at: new Date(2026, m, 1).getTime(),
      cents: i === 0 ? (m + 1) * 100 : 500,
      account: 'a',
      card: i === 2 ? 'k' : undefined,
    })),
  );
  const day = new Date(2026, 2, 1).getTime();
  const data = overview([{ id: 'a', opening: 0 }], months, day, day, '', day);
  assert.equal(data.recurring.length, 3);
  assert.equal(data.committed, 1000);
  assert.throws(() => parseStatement('10/10/2026,Café,-15,50', 'a', [], []));
});

test('pagamento parcial e crédito recompõem limite sem criar receita', () => {
  const day = '2026-12-22',
    a = { id: 'a', opening: 1000 };
  const entry = {
    id: 'x',
    account: 'a',
    kind: 'Despesa',
    at: new Date(day).getTime(),
    card: 'k',
    pending: true,
    cents: 500,
    bill: day,
  };
  const partial = settle([entry], [entry], 150, 50, day);
  assert.equal(balance(a, partial), 850);
  assert.equal(available({ id: 'k', ceiling: 1000 }, partial), 700);
  assert.equal(outstanding(partial[0]), 300);
  assert.equal(totals(partial).spent, 450);
  assert.equal(totals(partial).income, 0);
  assert.throws(() => settle(partial, partial, 301, 0, day));
  const paid = settle(partial, partial, 300, 0, day);
  assert.equal(balance(a, paid), 550);
  assert.equal(outstanding(paid[0]), 0);
});

const today = new Date(2026, 0, 10).getTime();
const fixed = {
  id: 'x',
  account: 'a',
  kind: 'Despesa',
  title: 'Fibra',
  category: 'Casa',
  cents: 100,
  at: today,
  pending: true,
};
test('Livre por dia desconta cartão parcial, conta e reserva uma vez', () => {
  const room = dailyRoom(
    1000,
    [
      fixed,
      { ...fixed, card: 'k', applied: 50 },
      {
        ...fixed,
        kind: 'Receita',
        series: 'Mensal',
        at: new Date(2026, 0, 15).getTime(),
      },
    ],
    [
      { saved: 100, account: 'a' },
      { saved: 80, archived: true, account: 'a' },
    ],
    today,
  );
  assert.equal(room.daily, 150);
  assert.equal(dailyRoom(0, [fixed], [], today).days, 22);
});
test('Ritmo mensal respeita margem e projeta esgotamento', () => {
  assert.equal(pace(50, 100, 10, today).end, 20);
  assert.equal(pace(40, 100, 10, today).fast, false);
  assert.equal(pace(40, 100, 5, today).fast, true);
});
test('Radar exige três meses anteriores e ignora parcelas', () => {
  const past = [1, 2, 3].map((i) => ({
    ...fixed,
    at: new Date(2026, -i, 1).getTime(),
  }));
  assert.equal(
    radar([...past, { ...fixed, cents: 110 }], today)[0].increase,
    10,
  );
  assert.equal(
    radar([...past, { ...fixed, cents: 110, series: 'Parcelado' }], today)
      .length,
    0,
  );
});
test('Simulação não altera o extrato e acumula compromissos', () => {
  const entries = Object.freeze([fixed]);
  const result = simulate(
    [{ id: 'a', opening: 150 }],
    entries,
    [{ ...fixed, at: new Date(2026, 1, 2).getTime() }],
    today,
  );
  assert.equal(result.length, 6);
  assert.equal(result[1].before, 50);
  assert.equal(result[1].cash, -50);
  assert.ok(result[1].high);
});

test('Fechamento por banco considera a data do caixa e ignora contas futuras', () => {
  const year = annualReport(
    [
      { id: 'a', institution: 'Banco', opening: 500 },
      { id: 'b', institution: 'Banco', opening: 50 },
      { id: 'x', opening: 1000, opened: '2027-01-01' },
    ],
    [
      { ...fixed, pending: false },
      { ...fixed, pending: false, paid: '2027-01-05', card: 'k' },
    ],
    2026,
    new Date(2027, 0, 6).getTime(),
  );
  assert.deepEqual(year.banks, [['Banco', 450]]);
  assert.equal(year.wealth.length, 12);
  assert.equal(year.wealth[11].net, 350);
  assert.equal(year.complete, true);
});
test('PDF escapa dados do usuário', () => {
  const html = reportHtml('A&B', [{ ...fixed, title: '<script>1</script>' }]);
  assert.ok(html.includes('A&amp;B'));
  assert.ok(!html.includes('<script>'));
});
test('Alertas deduplicam cartão por ciclo e respeitam calendário e preferências', () => {
  const c = { id: 'k', closing: 31, due: 5 },
    purchase = { ...fixed, card: 'k', bill: '2026-03-05' };
  const tasks = calendarAlerts(
    [purchase, purchase, { ...fixed, at: new Date(2026, 1, 20).getTime() }],
    [c],
    ['bill', 'close', 'due'],
    today,
  );
  assert.deepEqual(
    tasks.map((t) => t.kind),
    ['bill', 'close', 'due'],
  );
  assert.equal(new Date(tasks[1].at).getDate(), 28);
  assert.equal(new Date(tasks[0].at).getDate(), 19);
  assert.equal(
    new Date(calendarAlerts([], [], ['week'], today)[0].at).getDay(),
    1,
  );
  assert.equal(calendarAlerts([fixed], [], [], today).length, 0);
});

test('Fila conserva criação, edição e exclusão após reinício e ignora faturas', () => {
  const before = { revision: 7, data: { labels: [], entries: [] } };
  const first = queueEntries(
    before,
    { ...before.data, entries: [fixed] },
    () => 'one',
  );
  const later = JSON.parse(JSON.stringify(first));
  const second = queueEntries(
    later,
    { ...later.data, entries: [{ ...fixed, cents: 200 }] },
    () => 'two',
  );
  const last = queueEntries(
    second,
    { ...second.data, entries: [] },
    () => 'three',
  );
  assert.deepEqual(
    last.queue.map((q) => q.token),
    ['one', 'two', 'three'],
  );
  assert.equal(last.queue[1].ops[0].row.cents, 200);
  assert.equal(last.queue[2].ops[0].remove, true);
  assert.equal(last.revision, 7);
  assert.equal(
    queueEntries(
      first,
      { ...first.data, entries: [{ ...fixed, closed: true }] },
      () => 'x',
    ),
    null,
  );
});

const qaCsv =
  'Data;Descrição;Valor\n21/12/2026;Café;-12,34\n22/12/2026;Bônus;23,45';
const qaOfx =
  '<OFX><BANKTRANLIST><STMTTRN><DTPOSTED>20261220<TRNAMT>-4.56<NAME>Pão</STMTTRN><STMTTRN><DTPOSTED>20261219<TRNAMT>7.89<NAME>Crédito</STMTTRN></BANKTRANLIST></OFX>';

test('R01 · prévia, revalidação, acentos e ida e volta do CSV', () => {
  const entries = [];
  const parse = (text) => parseStatement(text, 'a', entries, []);
  const csv = parse(qaCsv);
  assert.equal(entries.length, 0);
  const rows = [...csv.rows, ...parse(qaOfx).rows];
  assert.equal(totals(rows).result, 1444);
  assert.deepEqual(
    rows.map((e) => e.title),
    ['Café', 'Bônus', 'Pão', 'Crédito'],
  );
  assert.equal(calendarDay(rows[0].at), '2026-12-21');
  assert.equal(hasDuplicates(rows, entries), false);
  assert.equal(hasDuplicates(rows, [rows[1]]), true);
  assert.equal(parse(qaCsv + '\n21/12/2026;Café;-12,34').duplicates, 1);
  const exported = report(rows);
  assert.equal(totals(parse(exported).rows).result, 1444);
  entries.push(...rows);
  assert.equal(parse(exported).duplicates, 4);
  for (const invalid of [
    '',
    '   ',
    'Data;Descrição;Valor',
    '31/02/2026;A;-1',
    '<OFX><STMTTRN>',
    '21/12/2026;A;1.2345',
  ])
    assert.throws(() => parse(invalid));
});

test('R02–R04 · seleção, período vazio, 55 linhas e Itaú', () => {
  const rows = parseStatement(qaCsv, 'a', [], []).rows.map((e) => ({
    ...e,
    labels: ['x'],
  }));
  const all = [...rows, { ...rows[0], title: 'Controle', labels: [] }];
  const html = reportHtml(
    'Ação',
    all.filter((e) => e.labels.includes('x')),
  );
  assert.match(html, /11,11/);
  assert.doesNotMatch(html, /Controle/);
  assert.match(reportHtml('Vazio', []), /Sem lançamentos/);
  assert.equal(
    reportHtml('Ano', Array(55).fill(rows[0])).match(/Café/g).length,
    55,
  );
  const annual = annualReport(
    [{ id: 'a', institution: 'Itaú', opening: 100000, opened: '2025-01-01' }],
    [10000, 5000].map((cents, i) => ({
      ...rows[0],
      pending: false,
      at: new Date(2025, 11, 31 + i).getTime(),
      cents,
    })),
    2025,
    new Date(2026, 0, 2).getTime(),
  );
  assert.equal(totals(annual.rows).spent, 10000);
  assert.deepEqual(annual.banks, [['Itaú', 90000]]);
  assert.deepEqual(
    annual.wealth.map((m) => m.net),
    [...Array(11).fill(100000), 90000],
  );
});

test('Falhas de módulos não expõem a exceção e removem o arquivo se o envio falhar', async () => {
  const fail = async () => {
    throw Error('Missing READ permission');
  };
  await assert.rejects(step('read', fail), /acessar o arquivo selecionado/);
  await assert.rejects(step('pick', fail), /selecionar o arquivo/);
  await assert.rejects(
    step('save', async () => {
      throw Error('Network request failed');
    }),
    /conexão/,
  );
  const available = async () => true;
  await assert.rejects(
    shareFile(() => step('pdf', fail), available, fail),
    /gerar o relatório/,
  );
  await assert.rejects(
    shareFile(fail, async () => false, fail),
    /aplicativo compatível/,
  );
  let removed = 0;
  const prepare = async () => ({
    uri: 'file:///qa.pdf',
    remove: () => removed++,
  });
  await assert.rejects(shareFile(prepare, available, fail), /compartilhá-lo/);
  assert.equal(removed, 1);
});

test('Cancelar o compartilhamento libera a interface e adia a remoção', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  let removed = false;
  await exclusive(async () => {
    assert.ok(processing());
    await exclusive(async () => assert.fail('segunda operação'));
    await shareFile(
      async () => ({
        uri: 'qa',
        remove: () => {
          removed = true;
        },
      }),
      async () => true,
      async () => {},
    );
  });
  assert.equal(processing(), false);
  assert.equal(removed, false);
  t.mock.timers.tick(retention);
  assert.ok(removed);
  await assert.rejects(
    exclusive(async () => {
      throw Error();
    }),
  );
  assert.equal(processing(), false);
});

test('Faturas · mensagens e próxima data sem remanejar a compra', () => {
  assert.match(paymentError('Pagar', 4000, 4100, 0), /pagamento.*40,00/);
  assert.match(paymentError('Estorno', 4000, 0, 4100), /estorno.*40,00/);
  assert.match(paymentError('Pagar', 4000, null, 0), /maior que zero/);
  assert.match(paymentError('Antecipar', 4000, -100, 4100), /desconto/);
  assert.equal(paymentError('Pagar', 4000, 4000, 0), '');
  const card = { id: 'c', closing: 25, due: 5 };
  const items = schedule(
    { ...fixed, at: new Date(2026, 11, 23).getTime() },
    '',
    1,
    card,
  );
  const closed = [{ ...items[0], closed: true, pending: false }];
  assert.match(
    closedInvoiceMessage(items, closed, card),
    /05\/01\/2027.*26\/12\/2026/,
  );
  assert.equal(items[0].bill, '2027-01-05');
  assert.equal(closedInvoiceMessage(items, [], card), '');
});

test('Consumo independe do ritmo e déficit nunca aparece como dinheiro livre', () => {
  const now = new Date(2026, 11, 23).getTime();
  assert.match(consumption('Alimentação', 8400, 10000), /84%/);
  assert.match(consumption('Alimentação', 10500, 10000), /5,00/);
  assert.equal(pace(8400, 10000, 5, now).fast, true);
  assert.equal(pace(8400, 10000, 15, now).fast, false);
  assert.match(roomText(-10000, 5, now), /déficit previsto.*100,00/);
  assert.match(roomText(0, 5, now), /comprometido/);
  assert.match(roomText(100, 5, now), /livres/);
});

test('QA02-01 · segundo toque após a gravação não inicia outro arquivo', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  let saves = 0;
  let shares = 0;
  const pending = exclusive(() =>
    finishImport(async () => {
      saves++;
      return true;
    }),
  );
  await Promise.resolve();
  t.mock.timers.tick(300);
  await exclusive(async () => {
    shares++;
  });
  assert.equal(saves, 1);
  assert.equal(shares, 0);
  assert.ok(processing());
  t.mock.timers.tick(250);
  await pending;
  await exclusive(async () => {
    shares++;
  });
  assert.equal(shares, 1);
  await assert.rejects(
    exclusive(() => finishImport(async () => false)),
    /importar/,
  );
  assert.equal(processing(), false);
});

test('QA03-BG · a saída automática preserva avisos locais e remotos', () => {
  assert.equal(preserveAlerts('inactivity'), true);
  assert.equal(preserveAlerts('signOut'), false);
});

test('QA03-BG · troca de titular remove só os avisos financeiros alheios', () => {
  for (const kind of ['bill', 'close', 'due', 'week', 'bank', 'center']) {
    assert.equal(belongsToOtherAccount({ owner: 'C', kind }, 'B'), true);
    assert.equal(belongsToOtherAccount({ owner: 'C', kind }, 'C'), false);
  }
  assert.equal(belongsToOtherAccount(undefined, 'B'), false);
  assert.equal(belongsToOtherAccount({ owner: 'C', kind: 'other' }, 'B'), false);
});

test('QA02-02 · Android com canal próprio e Expo Go com canal padrão', () => {
  assert.equal(financeChannel(true, 28, true), undefined);
  assert.equal(financeChannel(true, 28, false), 'finance');
  assert.equal(financeChannel(true, 35, false), 'finance');
  assert.equal(financeChannel(true, 25, false), undefined);
  assert.equal(financeChannel(false, 18, false), undefined);
});

test('QA02-02 · falhas locais e remotas têm orientações distintas e sem detalhes internos', async () => {
  for (const [stage, match] of Object.entries({
    channel: /canal/,
    permission: /Permita/,
    schedule: /agenda/,
    preferences: /preferências/,
    remote: /remotos/,
  })) {
    await assert.rejects(
      alertStep(stage, async () => {
        throw Error('native failure');
      }),
      (e) => {
        assert.ok(e instanceof AlertSetupError);
        assert.match(e.message, match);
        assert.doesNotMatch(e.message, /native failure/);
        if (stage !== 'remote')
          assert.doesNotMatch(e.message, /remoto|servidor|conexão|EAS/);
        return true;
      },
    );
  }
});

test('QA02-03 · prévia acompanha seleção, validade e correção imediata do desconto', () => {
  for (const value of ['201', '-1', 'abc', '1,111']) {
    const { cash, credit } = advancePreview(20000, value);
    assert.equal(cash, null);
    assert.match(paymentError('Antecipar', 20000, cash, credit), /desconto/);
  }
  assert.equal(advancePreview(0, '').cash, null);
  assert.equal(advancePreview(10000, '101').cash, null);
  assert.equal(advancePreview(20000, '200').cash, 0);
  assert.equal(advancePreview(20000, '').cash, 20000);
  const { cash, credit } = advancePreview(20000, '10');
  assert.equal(cash, 19000);
  assert.equal(paymentError('Antecipar', 20000, cash, credit), '');
});
