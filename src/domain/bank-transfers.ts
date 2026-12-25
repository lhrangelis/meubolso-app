import { calendarDay, type Entry } from './ledger.ts';

export function combineTransfers(entries: Entry[], pairs?: Record<string, string>): Entry[] {
  if (!pairs || !Object.keys(pairs).length) return entries;
  const byId = new Map(entries.map(e => [e.id, e]));
  const receipts = new Set(Object.values(pairs));
  return entries.filter(e => !receipts.has(e.id)).map(e => {
    if (!Object.hasOwn(pairs, e.id)) return e;
    const other = byId.get(pairs[e.id]);
    if (!other || e.kind !== 'Despesa' || other.kind !== 'Receita' || e.cents !== other.cents ||
        e.account === other.account || calendarDay(e.at) !== calendarDay(other.at)) throw Error('invalid_transfer');
    return {
      ...e, kind: 'Transferência', category: 'Outros', to: other.account,
      labels: [...new Set([...(e.labels ?? []), ...(other.labels ?? [])])],
      pair: { incoming: other.id, receivedTitle: other.title },
    };
  });
}

export function importedFor(entries: Entry[], account: string) {
  return entries.filter(e => (e.account === account && e.id.startsWith('of:')) ||
    (e.to === account && e.pair?.incoming.startsWith('of:')));
}

export type TransferGroup = { debit: Entry; credits: Entry[] };

export function transferGroups(entries: Entry[], active: Set<string>): TransferGroup[] {
  const credits = new Map<string, Entry[]>();
  const debits: Entry[] = [];
  const key = (e: Entry) => calendarDay(e.at) + ':' + e.cents;
  for (const e of entries) {
    if (!active.has(e.account) || e.pending || e.card || e.closed || e.series || e.part ||
        e.payments?.length || e.applied || e.rebate || e.paid || e.kind === 'Transferência') continue;
    if (e.kind === 'Despesa') debits.push(e);
    else {
      const id = key(e);
      const group = credits.get(id) ?? [];
      group.push(e);
      credits.set(id, group);
    }
  }
  const groups: TransferGroup[] = [];
  for (const debit of debits) {
    const matches = credits.get(key(debit))?.filter(c => c.account !== debit.account &&
      (debit.id.startsWith('of:') || c.id.startsWith('of:')));
    if (matches?.length) groups.push({ debit, credits: matches });
  }
  return groups;
}
