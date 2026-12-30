import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { legalDoc, legalReady, legalSections } from '../src/domain/legal.ts';

const all = (doc, operator) => legalSections(doc, operator).flatMap((s) => s.text).join('\n');

test('nome e contato aparecem nos dois textos', () => {
  const operator = { name: ' Fulana ', contact: 'contato@example.com' };
  for (const doc of ['privacidade', 'termos']) {
    const text = all(doc, operator);
    assert.match(text, /Fulana/);
    assert.match(text, /Fale com Fulana por contato@example\.com\./);
    assert.doesNotMatch(text, /ainda não foi informado|undefined/);
  }
  assert.equal(legalReady(operator), true);
});
test('sem responsável, o texto avisa em vez de inventar um contato', () => {
  for (const operator of [{}, { name: '', contact: ' ' }, { name: 'Fulana' }]) {
    assert.equal(legalReady(operator), false);
    for (const doc of ['privacidade', 'termos']) {
      assert.match(all(doc, operator), /ainda não foi informado/);
      assert.doesNotMatch(all(doc, operator), /undefined/);
    }
  }
});
test('endereços públicos abrem o documento certo', () => {
  assert.equal(legalDoc('/privacidade'), 'privacidade');
  assert.equal(legalDoc('/termos'), 'termos');
  assert.equal(legalDoc('/'), null);
  assert.equal(legalDoc('/extrato'), null);
});
test('a política cita os serviços que recebem dados', () => {
  const text = all('privacidade', {});
  for (const service of ['Supabase', 'Pluggy', 'Google', 'Expo', 'GitHub']) assert.ok(text.includes(service + ':'));
  // Uma dependência de análise ou anúncios exige rever a política.
  const { dependencies } = JSON.parse(readFileSync('package.json', 'utf8'));
  assert.deepEqual(Object.keys(dependencies).filter((d) => /analytics|sentry|segment|amplitude|mixpanel|admob|ads\b|firebase/.test(d)), []);
});
