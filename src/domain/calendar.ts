import {
  balance,
  calendarDay,
  cashEntries,
  clampedDay,
  localTime,
  monthDate,
  monthOf,
  outstanding,
  type Data,
} from './ledger.ts';

export type CalendarEvent = {
  id: string;
  kind: 'in' | 'out' | 'move' | 'close' | 'goal';
  title: string;
  // Valor com sinal. Fechamentos e metas não movimentam o saldo.
  cents: number;
  pending: boolean;
  late?: boolean;
  entry?: string;
};
export type CalendarDay = { day: string; events: CalendarEvent[]; closing: number };

// Compras no cartão entram pelo vencimento e pelos pagamentos da fatura, como no saldo das contas.
export function financialCalendar(
  { accounts, entries, cards = [], goals }: Pick<Data, 'accounts' | 'entries' | 'cards' | 'goals'>,
  month: number,
  now = Date.now(),
) {
  const today = calendarDay(now);
  const events = new Map<string, Map<string, CalendarEvent>>();
  const cardName = (id: string) => cards.find((c) => c.id === id)?.name ?? 'cartão';
  // O realizado segue o cálculo do saldo. O previsto soma o que ainda falta pagar ou receber.
  const settled = new Map<string, number>();
  const expected = new Map<string, number>();
  function add(rows: Map<string, number>, day: string, cents: number) {
    rows.set(day, (rows.get(day) ?? 0) + cents);
  }
  // Parcelas da mesma fatura somam em um único evento.
  function put(day: string, event: CalendarEvent) {
    const list = events.get(day) ?? new Map<string, CalendarEvent>();
    const same = list.get(event.id);
    list.set(event.id, same ? { ...same, cents: same.cents + event.cents } : event);
    events.set(day, list);
  }
  for (const e of cashEntries(entries)) {
    if (e.pending) continue;
    const day = e.paid ?? calendarDay(e.at);
    const cents = e.kind === 'Receita' ? e.cents : -e.cents;
    if (e.kind !== 'Transferência') add(settled, day, cents);
    if (e.card)
      put(day, {
        id: 'paid:' + e.card, kind: 'out', cents, pending: false,
        title: 'Pagamento de fatura · ' + cardName(e.card),
      });
  }
  for (const e of entries) {
    if (!e.card) {
      const day = calendarDay(e.at);
      const cents = e.kind === 'Receita' ? e.cents : e.pending ? -outstanding(e) : -e.cents;
      const pending = !!e.pending;
      const late = pending && day < today;
      put(day, {
        id: e.id, entry: e.id, title: e.title + (e.series === 'Parcelado' && e.part ? ' ' + e.part : ''), pending, late,
        kind: e.kind === 'Receita' ? 'in' : e.kind === 'Despesa' ? 'out' : 'move',
        cents: e.kind === 'Transferência' ? e.cents : cents,
      });
      // O que está em atraso ainda sairá do saldo a partir de hoje.
      if (pending && e.kind !== 'Transferência') add(expected, late ? today : day, cents);
      continue;
    }
    const card = cards.find((c) => c.id === e.card);
    const open = outstanding(e);
    if (!open || !e.bill) continue;
    const late = e.bill < today;
    put(e.bill, { id: 'due:' + e.card, kind: 'out', title: 'Vencimento da fatura · ' + cardName(e.card), cents: -open, pending: true, late });
    add(expected, late ? today : e.bill, -open);
    if (card && !e.closed) {
      const due = monthOf(localTime(e.bill));
      const close = calendarDay(clampedDay(due - Number(card.due <= card.closing), card.closing));
      if (close >= today)
        put(close, { id: 'close:' + e.card, kind: 'close', title: 'Fechamento da fatura · ' + cardName(e.card), cents: 0, pending: true });
    }
  }
  for (const g of goals)
    if (g.deadline && !g.archived)
      put(g.deadline, {
        id: 'goal:' + g.id, kind: 'goal', title: 'Prazo da meta · ' + g.name,
        cents: Math.max(0, g.target - g.saved), pending: g.saved < g.target,
      });

  const last = monthDate(month + 1, 0).getDate();
  const first = calendarDay(monthDate(month).getTime());
  // Parte do saldo atual e desfaz o que ocorre depois do dia, ou soma o que ainda está previsto.
  const total = accounts.reduce((sum, a) => sum + balance(a, entries), 0);
  const sum = (rows: Iterable<[string, number]>, keep: (day: string) => boolean) => {
    let value = 0;
    for (const [day, cents] of rows) if (keep(day)) value += cents;
    return value;
  };
  const opened = accounts.flatMap((a): [string, number][] => (a.opened ? [[a.opened, a.opening]] : []));
  let closing =
    total - sum(settled, (d) => d >= first) - sum(opened, (d) => d >= first) + sum(expected, (d) => d < first);
  const days: CalendarDay[] = [];
  for (let i = 1; i <= last; i++) {
    const day = calendarDay(monthDate(month, i).getTime());
    closing += (settled.get(day) ?? 0) + (expected.get(day) ?? 0) + sum(opened, (d) => d === day);
    const list = [...(events.get(day)?.values() ?? [])];
    days.push({ day, closing, events: list.sort((a, b) => b.cents - a.cents || a.title.localeCompare(b.title)) });
  }
  const ahead = days.filter((d) => d.day >= today);
  const lowest = ahead.reduce<CalendarDay | null>((min, d) => (!min || d.closing < min.closing ? d : min), null);
  let late = 0;
  let lateCount = 0;
  for (const list of events.values())
    for (const e of list.values())
      if (e.late) {
        lateCount++;
        if (e.kind !== 'move') late += e.cents;
      }
  return { today, days, lowest, late, lateCount, offset: monthDate(month).getDay() };
}
