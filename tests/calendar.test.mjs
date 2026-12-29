import test from 'node:test';
import assert from 'node:assert/strict';
import { financialCalendar } from '../src/domain/calendar.ts';
import { balance, current, monthOf, sample, schedule, settle, simulate } from '../src/domain/ledger.ts';

const at = (y, m, d) => new Date(y, m - 1, d).getTime();
const now = new Date(2026, 9, 15, 22, 30).getTime();
const month = monthOf(now);
const card = { id: 'k', name: 'Visa', account: 'a', closing: 5, due: 12, ceiling: 100000 };
const row = (id, kind, cents, day, extra = {}) =>
  ({ id, title: id, kind, cents, at: day, account: 'a', category: 'Outros', ...extra });
const base = { accounts: [{ id: 'a', opening: 1000 }], entries: [], goals: [] };
const on = (view, day) => view.days.find((d) => d.day === day);

test('Calendário: saldo diário parte do realizado e soma as previsões, com atraso a partir de hoje', () => {
  const data = { ...base, entries: [
    row('salário', 'Receita', 500, at(2026, 10, 1)),
    row('mercado', 'Despesa', 200, at(2026, 10, 10)),
    row('atrasada', 'Despesa', 300, at(2026, 10, 3), { pending: true }),
    row('luz', 'Despesa', 1100, at(2026, 10, 20), { pending: true }),
    row('extra', 'Receita', 400, at(2026, 10, 25), { pending: true }),
  ] };
  const view = financialCalendar(data, month, now);
  assert.equal(view.days.length, 31);
  assert.equal(view.offset, 4);
  assert.deepEqual(['01', '03', '10', '14', '15', '20', '25', '31'].map((d) => on(view, '2026-10-' + d).closing),
    [1500, 1500, 1300, 1300, 1000, -100, 300, 300]);
  assert.deepEqual([view.lowest.day, view.lowest.closing], ['2026-10-20', -100]);
  assert.deepEqual([view.lateCount, view.late], [1, -300]);
  assert.equal(on(view, '2026-10-03').events[0].late, true);
  const next = financialCalendar(data, month + 1, now);
  assert.equal(next.days[0].closing, 300);
  const before = financialCalendar(data, month - 1, now);
  assert.equal(before.days.at(-1).closing, 1000);
  assert.equal(before.lowest, null);
});

test('Calendário: fatura soma no vencimento, pagamento parcial sai no dia pago e compra não mexe no saldo', () => {
  const buy = (id, cents) => row(id, 'Despesa', cents, at(2026, 10, 2), { card: 'k', pending: true, bill: '2026-10-28' });
  const late = { ...card, closing: 20, due: 28 };
  const open = [buy('x', 300), buy('y', 100)];
  let view = financialCalendar({ ...base, cards: [late], entries: open }, month, now);
  assert.deepEqual(on(view, '2026-10-02').events, []);
  assert.deepEqual(on(view, '2026-10-28').events.map((e) => [e.title, e.cents]), [['Vencimento da fatura · Visa', -400]]);
  assert.deepEqual(on(view, '2026-10-20').events.map((e) => e.kind), ['close']);
  assert.equal(on(view, '2026-10-27').closing, 1000);
  assert.equal(on(view, '2026-10-31').closing, 600);

  const partial = settle(open, open, 150, 50, '2026-10-14').map((e) => ({ ...e, closed: true }));
  view = financialCalendar({ ...base, cards: [late], entries: partial }, month, now);
  assert.deepEqual(on(view, '2026-10-14').events.map((e) => [e.cents, e.pending]), [[-150, false]]);
  assert.equal(on(view, '2026-10-14').closing, 850);
  assert.deepEqual(on(view, '2026-10-20').events, []);
  assert.equal(on(view, '2026-10-28').events[0].cents, -200);
  assert.equal(on(view, '2026-10-31').closing, 650);
});

test('Calendário: transferência, abertura de conta e meta não distorcem o saldo', () => {
  const view = financialCalendar({
    accounts: [{ id: 'a', opening: 1000 }, { id: 'b', opening: 500, opened: '2026-10-10' }],
    entries: [
      row('feita', 'Transferência', 100, at(2026, 10, 12), { to: 'b' }),
      row('futura', 'Transferência', 200, at(2026, 10, 18), { to: 'b', pending: true }),
    ],
    goals: [
      { id: 'g', name: 'Viagem', target: 900, saved: 400, deadline: '2026-10-30' },
      { id: 'h', name: 'Antiga', target: 900, saved: 400, deadline: '2026-10-30', archived: true },
    ],
  }, month, now);
  assert.deepEqual(['09', '10', '12', '18', '31'].map((d) => on(view, '2026-10-' + d).closing), [1000, 1500, 1500, 1500, 1500]);
  assert.deepEqual(on(view, '2026-10-30').events.map((e) => [e.kind, e.cents]), [['goal', 500]]);
});

test('Calendário: fim de cada mês confere com a projeção e hoje confere com o saldo', () => {
  const data = sample();
  const extra = schedule(row('curso', 'Despesa', 90001, Date.now(), { account: '1' }), 'Parcelado', 5, data.cards[0]);
  const entries = [...data.entries, ...extra,
    row('velha', 'Despesa', 777, Date.now() - 40 * 86400000, { account: '1', pending: true })];
  const forecast = simulate(data.accounts, entries, []);
  for (const { month: m, cash } of forecast)
    assert.equal(financialCalendar({ ...data, entries }, m).days.at(-1).closing, cash);
  const view = financialCalendar({ ...data, entries }, current());
  const total = data.accounts.reduce((n, a) => n + balance(a, entries), 0);
  const today = on(view, view.today);
  const due = today.events.filter((e) => e.pending && e.kind === 'out').reduce((n, e) => n + e.cents, 0);
  assert.equal(today.closing, total + due - 777);
});
