import { balance, calendarDay, cashEntries, normalize, reviewBankRows, type Account, type BankRow, type Entry, type Tag } from './ledger.ts';
import { transferGroups } from './bank-transfers.ts';

export type Discrepancy = {
  type: 'missing' | 'changed';
  day: string;
  cents: number;
  title: string;
  skipped: boolean;
  bankDay: string | null;
  bankCents: number | null;
};

export function possibleRefund(row: BankRow) {
  return /\b(estorno|estornos|reembolso|devolucao|refund|reversal|reimbursement)\b/.test(
    normalize([row.title, row.group, row.operation].join(' ')));
}

export function needsReview(row: ReturnType<typeof reviewBankRows>[number]) {
  return !!row.match || row.own || row.category === 'Fatura de cartão' || possibleRefund(row);
}

export type TransferScope = { account: string; from: string; to: string };

export function scopedTransfers(entries: Entry[], accounts: Account[], scope?: TransferScope) {
  const active = new Set(accounts.filter(a => !a.archived).map(a => a.id));
  if (!scope) return transferGroups(entries, active);
  const groups = transferGroups(entries.filter(e => {
    const day = calendarDay(e.at);
    return day >= scope.from && day <= scope.to;
  }), active);
  return groups.map(group => group.debit.account === scope.account ? group : {
    debit: group.debit, credits: group.credits.filter(e => e.account === scope.account),
  }).filter(group => group.credits.length);
}

export function reconciliationSummary(
  report: { from: string; to: string; balance: number; packet: { rows: BankRow[] } | null },
  account: Account, accounts: Account[], entries: Entry[], tags: Tag[],
) {
  const current = balance(account, entries);
  const rows = reviewBankRows(report.packet?.rows ?? [], account.id, entries, tags);
  const inRange = (e: Entry) => {
    const day = calendarDay(e.at);
    return day >= report.from && day <= report.to;
  };
  const transfers = scopedTransfers(entries, accounts, { account: account.id, from: report.from, to: report.to });
  const local = cashEntries(entries).filter(e =>
    !e.pending && !e.pair && !e.id.startsWith('of:') && (e.account === account.id || e.to === account.id) && inRange(e));
  return {
    current, difference: report.balance - current,
    projected: current + rows.reduce((sum, row) => sum + row.cents, 0),
    duplicates: rows.filter(row => row.match).length,
    refunds: rows.filter(possibleRefund).length,
    own: rows.filter(row => row.own).length,
    invoices: rows.filter(row => row.category === 'Fatura de cartão').length,
    transfers: transfers.length, local,
  };
}
