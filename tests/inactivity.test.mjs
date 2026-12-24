import test from 'node:test';
import assert from 'node:assert/strict';
import { startInactivityTimer } from '../src/backend/inactivity.ts';

test('toque no limite não renova a sessão se o disparo estiver atrasado', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'] });
  let count = 0;
  const session = startInactivityTimer(() => count++);
  t.mock.timers.setTime(300000);
  session.renew();
  assert.equal(count, 1);
  t.mock.timers.tick(30000);
  assert.equal(count, 1);
});

test('verificação periódica bloqueia mesmo sem o disparo principal', (t) => {
  t.mock.timers.enable({ apis: ['setInterval', 'Date'] });
  t.mock.method(globalThis, 'setTimeout', () => undefined);
  let count = 0;
  startInactivityTimer(() => count++);
  t.mock.timers.tick(299999);
  assert.equal(count, 0);
  t.mock.timers.tick(1);
  assert.equal(count, 1);
  t.mock.timers.tick(30000);
  assert.equal(count, 1);
});

test('retomar o app confere o prazo sem renovar a sessão', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'] });
  let count = 0;
  const session = startInactivityTimer(() => count++);
  t.mock.timers.setTime(299999);
  session.check();
  assert.equal(count, 0);
  t.mock.timers.setTime(330000);
  session.check();
  assert.equal(count, 1);
});

test('sair da conta e tocar na demonstração não reativa o bloqueio anterior', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'] });
  let count = 0;
  const session = startInactivityTimer(() => count++);
  const previousTouch = session.renew;
  session.stop();
  previousTouch();
  t.mock.timers.tick(301000);
  assert.equal(count, 0);
});

test('inatividade conta cinco minutos desde o último toque e bloqueia apenas uma vez', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'] });
  let count = 0;
  const session = startInactivityTimer(() => count++);
  t.mock.timers.tick(290000);
  session.renew();
  t.mock.timers.tick(299999);
  assert.equal(count, 0);
  t.mock.timers.tick(1);
  session.renew();
  t.mock.timers.tick(300000);
  assert.equal(count, 1);
});

test('segundo plano bloqueia imediatamente e cancela a contagem anterior', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'] });
  let count = 0;
  const session = startInactivityTimer(() => count++);
  session.lock();
  assert.equal(count, 1);
  session.lock();
  t.mock.timers.tick(300000);
  assert.equal(count, 1);
});
