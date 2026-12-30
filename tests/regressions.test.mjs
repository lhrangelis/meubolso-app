import test from 'node:test';
import assert from 'node:assert/strict';
import {
  advancePreview, balance, calendarAlerts, dateText, flushQueue,
  parseDate, paymentError, sample, schedule,
} from '../src/domain/ledger.ts';
import { needsAlertPreview, whenActive } from '../src/domain/notificationSetup.ts';
import { exclusive, processing, waitForCsvTap } from '../src/domain/transfers.ts';

test('QA03-01 · inclusão e edição usam o dia civil mesmo se Intl divergir', (t) => {
  t.mock.method(Date.prototype, 'toLocaleDateString', () => '01/01/2099');
  const clock = t.mock.method(Date, 'now', () => 0);
  const account = sample(true).accounts[0];
  for (const [instant, expected] of [
    [new Date(2026, 11, 23, 23, 50), '23/12/2026'],
    [new Date(2026, 10, 30, 22, 0), '30/11/2026'],
    [new Date(2026, 11, 31, 23, 59), '31/12/2026'],
    [new Date(2027, 0, 1, 0, 0), '01/01/2027'],
    [new Date(2028, 1, 29, 23, 59), '29/02/2028'],
  ]) {
    clock.mock.mockImplementation(() => +instant);
    assert.equal(dateText(Date.now()), expected);
    const at = parseDate(expected);
    assert.notEqual(at, null);
    const [entry] = schedule(
      { id: 'x', account: account.id, kind: 'Despesa', cents: 1000, at },
      'Único', 1,
    );
    assert.equal(entry.pending, false);
    assert.equal(dateText(entry.at), expected);
    assert.equal(balance(account, [entry]), 99000);
    assert.equal(balance(account, [{ ...entry, cents: 1500 }]), 98500);
  }
  assert.equal(parseDate('29/02/2027', true), null);
});

test('QA03-01 · agenda mantém 9h locais e doze segundas futuras', () => {
  const [bill] = calendarAlerts(
    [{ id: 'x', kind: 'Despesa', pending: true, at: +new Date(2027, 0, 1) }],
    [], ['bill'], +new Date(2026, 11, 30, 23, 50),
  );
  assert.equal(Date.parse(bill.at), +new Date(2026, 11, 31, 9));
  for (const hour of [8, 9, 23]) {
    const now = +new Date(2026, 11, 28, hour);
    const weeks = calendarAlerts([], [], ['week'], now);
    assert.equal(weeks.length, 12);
    assert.equal(new Set(weeks.map(w => w.at)).size, 12);
    for (const w of weeks) {
      const date = new Date(w.at);
      assert.ok(+date > now);
      assert.equal(date.getHours(), 9);
      assert.equal(date.getDay(), 1);
    }
  }
});

test('QA03-02 · limitar a prévia ao host afetado, preservar APKs e iOS', () => {
  assert.ok(needsAlertPreview(true, true, null, 28));
  assert.ok(needsAlertPreview(true, true, '58.0.7', 28));
  assert.equal(needsAlertPreview(true, true, '58.0.8', 28), false);
  assert.equal(needsAlertPreview(true, false, null, 28), false);
  assert.equal(needsAlertPreview(false, true, '58.0.7', 28), false);
});

test('QA03-02 · não consumir o toque na sessão que está sendo bloqueada', async () => {
  let opens = 0;
  const create = () => whenActive(() => true, () => opens++);
  const previous = create();
  previous.change('active');
  previous.change('background');
  previous.change('active');
  previous.cancel();
  const next = create();
  next.change('active');
  next.change('active');
  assert.equal(opens, 0);
  await new Promise(resolve => setTimeout(resolve, 400));
  assert.equal(opens, 1);
  next.cancel();
});

test('QA03-03 · o segundo toque não alcança o seletor durante a exportação', async () => {
  const events = [];
  const start = Date.now();
  const first = exclusive(async () => {
    await waitForCsvTap(start);
    events.push('seletor');
  });
  assert.ok(processing());
  await exclusive(async () => events.push('duplicado'));
  assert.deepEqual(events, []);
  await first;
  assert.deepEqual(events, ['seletor']);
  assert.equal(processing(), false);
});

test('C06 · desconto acima do limite, corrigido e depois apagado', () => {
  for (const [input, expected] of [['201', null], ['10', 19000], ['', 20000]]) {
    const { credit, cash } = advancePreview(20000, input);
    assert.equal(cash, expected);
    assert.equal(!!paymentError('Antecipar', 20000, cash, credit), cash === null);
  }
});

test('O04 · resposta perdida após gravação repete o recibo e não duplica o débito', async () => {
  const snapshot = {
    revision: 7, data: sample(true),
    queue: [{ token: 'mesmo-recibo', ops: [{ row: { cents: 800 } }] }],
  };
  const receipts = new Map();
  const requests = [];
  let cash = 100000;
  async function send(batch, expected) {
    requests.push([batch.token, expected]);
    if (receipts.has(batch.token)) return receipts.get(batch.token);
    cash -= batch.ops[0].row.cents;
    receipts.set(batch.token, expected + 1);
    throw Error('resposta perdida');
  }
  await assert.rejects(flushQueue(snapshot, send), /resposta perdida/);
  assert.equal(snapshot.queue.length, 1);
  const result = await flushQueue(JSON.parse(JSON.stringify(snapshot)), send);
  assert.deepEqual(requests, [['mesmo-recibo', 7], ['mesmo-recibo', 7]]);
  assert.equal(cash, 99200);
  assert.equal(result.revision, 8);
  assert.deepEqual(result.queue, []);
  await assert.rejects(flushQueue(snapshot, async () => 9), /offline/);
});
