import { normalize } from './ledger.ts';

export function ruleWords(value: string) {
  return normalize(value).replace(/[^a-z0-9]+/g, ' ').trim();
}

export function validRule(value: string) {
  const term = ruleWords(value);
  return term.length >= 3 && term.length <= 60 && /[a-z]/.test(term) &&
    !/^(pix|transferencia|pagamento|compra|deposito|movimento bancario|ted|doc|cartao|debito|credito)( enviado| recebido| via pix)?$/.test(term);
}

export function ruleMatches(term: string, ...fields: string[]) {
  return validRule(term) && fields.some(field => (' ' + ruleWords(field) + ' ').includes(' ' + ruleWords(term) + ' '));
}
