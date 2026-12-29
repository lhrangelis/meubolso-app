import test from 'node:test';
import assert from 'node:assert/strict';
import {
  emailPath,
  emailRedirect,
  readEmailReturn,
  readWebReturn,
  redeemRecovery,
  requestRecovery,
} from '../src/domain/email-link.ts';

function memory(value = null) {
  return {
    get: async () => value,
    set: async (next) => { value = next; },
    clear: async () => { value = null; },
  };
}
const proof = { verifier: 'segredo', challenge: 'desafio' };

test('retorno do e-mail aceita apenas os fluxos do app e reconhece link expirado', () => {
  for (const flow of ['recovery', 'signup']) {
    assert.deepEqual(readEmailReturn(emailRedirect(flow) + '&code=abc'), { flow, code: 'abc' });
    assert.deepEqual(
      readEmailReturn(emailRedirect(flow) + '&error=access_denied&error_code=otp_expired#error=access_denied'),
      { flow, code: null },
    );
    assert.deepEqual(readEmailReturn(emailRedirect(flow) + '#error=access_denied'), { flow, code: null });
  }
  for (const url of [
    null, 'financasdemo:///', 'financasdemo:///?code=google', 'financasdemo:///?flow=outro&code=a',
    'https://exemplo.test/?flow=recovery&code=a', 'financasdemo:///extrato?flow=recovery&code=a',
    // Uma sessão pronta no link nunca é aceita.
    'financasdemo:///#access_token=a&refresh_token=b&type=recovery',
  ]) assert.equal(readEmailReturn(url), null, String(url));
});

test('retorno web independe da origem e distingue recuperação, confirmação e falha', () => {
  assert.deepEqual(readWebReturn('#access_token=a&type=recovery'), { flow: 'recovery', failed: false });
  assert.deepEqual(readWebReturn('#access_token=a&type=signup'), { flow: 'signup', failed: false });
  assert.deepEqual(readWebReturn('#error=access_denied&error_code=otp_expired'), { flow: null, failed: true });
  assert.deepEqual(readWebReturn(''), { flow: null, failed: false });
});

test('recuperação envia só o desafio e troca o código uma única vez no mesmo aparelho', async () => {
  const store = memory(), calls = [];
  const post = async (path, body) => {
    calls.push([path, body]);
    return path.startsWith('/token') ? { access_token: 'a', refresh_token: 'r' } : {};
  };
  await requestRecovery('a@test.dev', proof, post, store);
  assert.equal(calls[0][0], '/recover?redirect_to=financasdemo%3A%2F%2F%2F%3Fflow%3Drecovery');
  assert.equal(calls[0][0], emailPath('/recover', 'recovery'));
  assert.equal(JSON.stringify(calls[0]).includes('segredo'), false);
  assert.deepEqual(await redeemRecovery('codigo', post, store), { access_token: 'a', refresh_token: 'r' });
  assert.deepEqual(calls[1], ['/token?grant_type=pkce', { auth_code: 'codigo', code_verifier: 'segredo' }]);
  assert.equal(await redeemRecovery('codigo', post, store), null);
  assert.equal(await redeemRecovery('codigo', post, memory()), null);
  assert.equal(calls.length, 2);
});

test('código inválido não descarta o pedido de recuperação em andamento', async () => {
  const store = memory('segredo');
  await assert.rejects(redeemRecovery('falso', async () => { throw Error('auth'); }, store), /auth/);
  assert.equal(await store.get(), 'segredo');
});
