import { monthOf, monthDate, monthName, money, select, totals, type Data, type Entry } from './ledger.ts';

export const financeLabels = {
  pix: 'Pix recebido',
  expense: 'Nova despesa',
  near: 'Orçamento em 80%',
  full: 'Orçamento em 100%',
  low: 'Saldo abaixo do limite',
  month: 'Resumo mensal',
  goal: 'Meta atingida',
  increase: 'Aumento de cobrança recorrente',
};
export const bankLabels = {
  imported: 'Importação automática',
  manual: 'Importação manual',
  review: 'Movimentos para revisar',
  connection: 'Problema de conexão',
  failed: 'Falha na consulta',
  consent: 'Autorização perto de vencer',
};
export type Topic = keyof typeof financeLabels | keyof typeof bankLabels;
export type EventItem = { id: string; kind: Topic; detail: string; at: number };

export function financialEvents(
  { entries, budgets, goals }: Pick<Data,'entries'|'budgets'|'goals'>,
  total: number, minimum: number | null, now: number,
) {
  const items: EventItem[] = [];
  const month = monthOf(now);
  const start = monthDate(month).getTime();
  const add = (kind: keyof typeof financeLabels, id: string, detail: string, at = now) =>
    items.push({ kind, id: kind + ':' + id, detail, at });
  const rows = select(entries, month);
  for (const b of budgets) {
    if (b.month !== month || b.limit <= 0) continue;
    const used = totals(rows.filter(e => e.category === b.category)).spent;
    if (used * 5 >= b.limit * 4)
      add(used >= b.limit ? 'full' : 'near', month + ':' + b.category,
        b.category + ' · ' + money(used) + ' de ' + money(b.limit));
  }
  if (minimum !== null && total < minimum)
    add('low', String(minimum), 'Saldo total de ' + money(total) + ' · limite de ' + money(minimum));
  for (const g of goals)
    if (!g.archived && g.target > 0 && g.saved >= g.target)
      add('goal', g.id + ':' + g.target, g.name + ' · ' + money(g.saved));
  const previous = select(entries, month - 1).filter(e => !e.pending || e.card);
  if (previous.some(e => e.kind !== 'Transferência')) {
    const { income, spent } = totals(previous);
    add('month', String(month - 1), monthName(month - 1) + ' · Receitas ' + money(income) +
      ' · Despesas ' + money(spent), start);
  }
  const since = new Date(now);
  since.setDate(since.getDate() - 30);
  const recurring = new Map<string, Entry>();
  for (const e of entries.filter(e => e.at <= now && (!e.pending || e.card)).sort((a,b) => a.at-b.at)) {
    const recent = e.at >= since.getTime();
    if (recent && e.kind === 'Receita' && (e.category === 'Pix recebidos' || /\bpix\b/i.test(e.title)))
      add('pix', e.id, e.title + ' · ' + money(e.cents), e.at);
    if (e.kind !== 'Despesa') continue;
    if (recent) add('expense', e.id, e.title + ' · ' + money(e.cents), e.at);
    if (e.series === 'Parcelado' || (!e.series && e.category !== 'Assinaturas')) continue;
    const key = JSON.stringify([e.account,e.card,e.series,e.title.trim().toLowerCase()]);
    const old = recurring.get(key);
    recurring.set(key,e);
    if (recent && old && e.at > old.at && e.cents > old.cents &&
        (e.series || monthOf(e.at) - monthOf(old.at) === 1))
      add('increase', e.id, e.title + ' · de ' + money(old.cents) + ' para ' + money(e.cents), e.at);
  }
  return items.sort((a,b) => b.at-a.at);
}
