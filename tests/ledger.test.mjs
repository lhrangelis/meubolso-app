import test from 'node:test';
import assert from 'node:assert/strict';
import { totals, parseCents, money } from '../src/domain/ledger.ts';

test('saldo inicial e despesa de R$ 45', () => {
  assert.equal(totals([]).balance, 100000);
  const { balance, spent } = totals([{ cents: parseCents('45,00') }]);
  assert.equal(spent, 4500);
  assert.equal(balance, 95500);
  assert.match(money(balance), /955,00/);
});
test('centavos e teclados com vírgula ou ponto', () => {
  assert.equal(parseCents('0,1'), 10);
  assert.equal(parseCents('0.01'), 1);
  assert.equal(totals([{ cents: 10 }, { cents: 20 }]).balance, 99970);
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
