export const categoryNames = [
  'Alimentação',
  'Transporte',
  'Compras',
  'Moradia',
  'Lazer',
  'Outros',
] as const;
export type Category = string;
export function normalize(text: string) {
  return text
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}
export function withCategory(
  d: Data,
  previous: string | undefined,
  name: string,
): Data {
  return {
    ...d,
    custom: previous
      ? d.custom.map((c) => (c === previous ? name : c))
      : [...d.custom, name],
    entries: previous
      ? d.entries.map((e) =>
          e.category === previous ? { ...e, category: name } : e,
        )
      : d.entries,
    budgets: previous
      ? d.budgets.map((b) =>
          b.category === previous ? { ...b, category: name } : b,
        )
      : d.budgets,
  };
}
export type Kind = 'Despesa' | 'Receita' | 'Transferência';
export type Entry = {
  id: string;
  title: string;
  cents: number;
  at: number;
  kind: Kind;
  category: Category;
  account: string;
  to?: string;
};
export type Account = {
  name: string;
  id: string;
  opening: number;
  opened?: string | null;
};
export type Goal = {
  name: string;
  id: string;
  target: number;
  saved: number;
  archived?: boolean;
};
export type Budget = { category: Category; limit: number; month: number };
export type Data = {
  custom: string[];
  accounts: Account[];
  entries: Entry[];
  budgets: Budget[];
  goals: Goal[];
};
export function parseCents(input: string, allowZero = false): number | null {
  const raw = input.trim();
  const clean = /^\d{1,3}(?:\.\d{3})+,\d{1,2}$/.test(raw)
    ? raw.replaceAll('.', '')
    : raw;
  const match = /^(\d{1,8})(?:[,.](\d{1,2}))?$/.exec(clean);
  if (!match) return null;
  const cents =
    Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0'));
  return cents > 0 || allowZero ? cents : null;
}
export function parseOpening(value: string) {
  const raw = value.trim();
  const cents = parseCents(raw.replace(/^-/, ''), true);
  return cents === null ? null : raw.startsWith('-') ? -cents : cents;
}
export function budgetPercent(used: number, limit: number) {
  if (!limit) return '—';
  if (used > limit && used * 100 < 101 * limit) return '>100%';
  return Math.floor((used * 100) / limit) + '%';
}
export function calendarDay(at: number) {
  const d = new Date(at);
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, '0'),
    String(d.getDate()).padStart(2, '0'),
  ].join('-');
}
export function beforeOpening(
  accounts: Account[],
  at: number,
  from: string,
  to?: string,
) {
  const day = calendarDay(at);
  return accounts.find(
    (a) => (a.id === from || a.id === to) && a.opened && a.opened > day,
  );
}
export const formatDateInput = (text: string) =>
  text
    .replace(/\D/g, '')
    .slice(0, 8)
    .replace(/^(\d{2})(\d)/, '$1/$2')
    .replace(/^(\d{2}\/\d{2})(\d)/, '$1/$2');
const brl = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
});
export const money = (cents: number) => brl.format(cents / 100);
export const decimal = (cents: number) =>
  (cents / 100).toFixed(2).replace('.', ',');
export const dateText = (at: number) =>
  new Date(at).toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
export function parseDate(value: string) {
  const m = /^(\d\d)\/(\d\d)\/(\d{4})$/.exec(value);
  if (!m) return null;
  const day = new Date(+m[3], +m[2] - 1, +m[1]);
  return day.getTime() <= Date.now() && dateText(day.getTime()) === value
    ? day.getTime()
    : null;
}
export function monthOf(time: number) {
  const d = new Date(time);
  return d.getFullYear() * 12 + d.getMonth();
}
export const current = () => monthOf(Date.now());
export const monthDate = (month: number, day = 1) =>
  new Date(Math.floor(month / 12), month % 12, day);
export function monthName(month: number) {
  const label = monthDate(month).toLocaleString('pt-BR', { month: 'long' });
  return label.charAt(0).toUpperCase() + label.slice(1);
}
export function select(entries: Entry[], month: number, account = '') {
  return entries.filter(
    (e) =>
      monthOf(e.at) === month &&
      (!account || e.account === account || e.to === account),
  );
}
export function totals(entries: Entry[]) {
  let spent = 0,
    income = 0,
    count = 0;
  for (const e of entries) {
    if (e.kind === 'Receita') income += e.cents;
    if (e.kind === 'Despesa') {
      spent += e.cents;
      count++;
    }
  }
  return { income, spent, result: income - spent, count };
}
export function balance(a: Account, entries: Entry[]) {
  return entries.reduce(
    (v, e) =>
      v +
      (e.account === a.id
        ? e.kind === 'Receita'
          ? e.cents
          : -e.cents
        : e.to === a.id
          ? e.cents
          : 0),
    a.opening,
  );
}
export function byCategory(entries: Entry[]) {
  return Array.from(
    new Set<string>([
      ...categoryNames,
      ...entries.filter((e) => e.kind === 'Despesa').map((e) => e.category),
    ]),
  )
    .map((category) => ({
      category,
      value: totals(entries.filter((e) => e.category === category)).spent,
    }))
    .sort((a, b) => b.value - a.value);
}
export function sample(empty = false): Data {
  if (empty)
    return {
      custom: [],
      accounts: [{ id: '1', name: 'Conta pessoal', opening: 100000 }],
      entries: [],
      goals: [],
      budgets: [],
    };
  const month = current();
  const entries: Entry[] = [];
  function add(
    n: number,
    day: number,
    title: string,
    cents: number,
    category: Category,
    kind: Kind = 'Despesa',
    account = '1',
  ) {
    const at = monthDate(
      month - n,
      Math.min(day, n ? 28 : new Date().getDate()),
    ).getTime();
    entries.unshift({
      id: 'demo' + entries.length,
      title,
      cents,
      kind,
      account,
      category,
      at,
      to: kind === 'Transferência' ? '2' : undefined,
    });
  }
  for (let n = 5; n >= 0; n--) {
    add(
      n,
      1,
      'Salário',
      [520000, 490000, 510000, 440000, 470000, 410000][n],
      'Outros',
      'Receita',
    );
    add(n, 2, 'Aluguel', 165000, 'Moradia');
    add(n, 5, 'Supermercado', 47800 + n * 700, 'Alimentação');
    add(n, 7, 'Metrô', 18400, 'Transporte');
    add(n, 9, 'Cinema', 12400, 'Lazer');
    add(
      n,
      11,
      'Loja de roupas',
      [24600, 79200, 33200, 99200, 55200, 32000][n],
      'Compras',
    );
    add(n, 13, 'Reserva mensal', 40000, 'Outros', 'Transferência');
    add(n, 15, 'Projeto freelance', 65000, 'Outros', 'Receita');
    add(n, 17, 'Café da tarde', 2450, 'Alimentação');
    add(n, 18, 'Aplicativo de transporte', 3280, 'Transporte');
    add(n, 20, 'Almoço', 4500, 'Alimentação');
  }
  return {
    custom: [],
    accounts: [
      { id: '1', name: 'Conta pessoal', opening: 100000 },
      { id: '2', name: 'Poupança', opening: 50000 },
    ],
    entries,
    budgets: [
      { category: 'Alimentação', limit: 80000, month },
      { category: 'Transporte', limit: 35000, month },
      { category: 'Lazer', limit: 40000, month },
    ],
    goals: [
      {
        id: 'reserva',
        name: 'Reserva de emergência',
        target: 1000000,
        saved: 360000,
      },
    ],
  };
}

export function periodInsights(
  accounts: Account[],
  entries: Entry[],
  month: number,
  account = '',
  today = new Date(),
) {
  const active = month === monthOf(today.getTime());
  const days = monthDate(month + 1, 0).getDate();
  const elapsed = active ? today.getDate() : days;
  const previousDays = Math.min(
    active ? elapsed : 31,
    monthDate(month, 0).getDate(),
  );
  const cutoff = monthDate(month, elapsed + 1).getTime();
  const scoped = entries.filter(
    (e) =>
      e.at < cutoff && (!account || e.account === account || e.to === account),
  );
  const previous = totals(
    select(scoped, month - 1).filter(
      (e) => new Date(e.at).getDate() <= previousDays,
    ),
  );
  const now = totals(select(scoped, month));
  const changes = Array<number>(6).fill(0);
  const included = accounts.filter((a) => !account || a.id === account);
  const estimated = included.some((a) => !a.opened && a.opening !== 0);
  let first = 6;
  for (const a of included) {
    const start = a.opened
      ? monthOf(new Date(a.opened + 'T00:00:00').getTime())
      : month - 5;
    const bucket = Math.max(0, start - month + 5);
    if (bucket < 6) {
      changes[bucket] += a.opening;
      first = Math.min(first, bucket);
    }
  }
  for (const e of scoped) {
    const bucket = Math.max(0, monthOf(e.at) - month + 5);
    if (e.kind === 'Transferência' && !account) continue;
    changes[bucket] +=
      e.kind === 'Receita' || e.to === account ? e.cents : -e.cents;
  }
  let closing = 0;
  const history = changes.map((delta, i) => ({
    month: month - 5 + i,
    balance: (closing += delta),
    available: i >= first,
  }));
  const expenseDays = new Set(
    select(scoped, month)
      .filter((e) => e.kind === 'Despesa')
      .map((e) => calendarDay(e.at)),
  ).size;
  const projection =
    active && elapsed >= 7 && elapsed < days && now.spent > 0
      ? closing - Math.round((now.spent * (days - elapsed)) / elapsed)
      : null;
  return {
    expenseDays,
    estimated,
    history,
    projection,
    previous,
    previousDays,
    elapsed,
    now,
    active,
  };
}

export function budgetSummary(
  items: Budget[],
  expenses: ReturnType<typeof byCategory>,
) {
  const limits = new Map(items.map((b) => [b.category, b.limit]));
  let covered = 0,
    outside = 0,
    exceeded = 0;
  for (const { category, value } of expenses) {
    const limit = limits.get(category);
    if (limit === undefined) outside += value;
    else {
      covered += value;
      if (value > limit) exceeded++;
    }
  }
  return {
    limit: items.reduce((sum, b) => sum + b.limit, 0),
    covered,
    outside,
    exceeded,
  };
}
