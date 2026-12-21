import test from 'node:test';
import assert from 'node:assert/strict';
import {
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
    totals(entries).result,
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
    '1.000,00',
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
