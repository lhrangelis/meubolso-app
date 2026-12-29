import { bankSignals } from '../../supabase/functions/_shared/rules.ts';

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
export type Credit = {
  id: string;
  name: string;
  brand: string;
  ceiling: number;
  account: string;
  closing: number;
  due: number;
};
export type Payment = { day: string; cash: number; credit: number };
export type Label = { id: string; name: string };
export type Entry = {
  pair?: { incoming: string; receivedTitle: string };
  labels?: string[];
  payments?: Payment[];
  applied?: number;
  rebate?: number;
  pending?: boolean;
  series?: string;
  part?: string;
  card?: string;
  bill?: string;
  closed?: boolean;
  paid?: string;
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
  institution?: string;
  modality?: string;
  icon?: string;
  tint?: string;
  archived?: boolean;
  synced?: boolean;
  history?: { at: string; status: string }[];
  name: string;
  id: string;
  opening: number;
  opened?: string | null;
};
export type Goal = {
  deadline?: string;
  account?: string;
  history?: { day: string; delta: number }[];
  outcome?: string;
  name: string;
  id: string;
  target: number;
  saved: number;
  archived?: boolean;
};
export type Budget = { category: Category; limit: number; month: number };
export type Tag = {
  name: string;
  kind: Kind;
  parent?: string;
  keyword?: string;
  icon?: string;
  tint?: string;
  archived?: boolean;
};
export function automatic(tags: Tag[], kind: Kind, title: string) {
  const text = normalize(title);
  return (
    tags
      .filter(
        (t) =>
          t.kind === kind &&
          !t.archived &&
          t.keyword?.trim() &&
          text.includes(normalize(t.keyword)),
      )
      .sort(
        (a, b) =>
          b.keyword!.length - a.keyword!.length || a.name.localeCompare(b.name),
      )[0]?.name ?? 'Outros'
  );
}
export type Data = {
  labels?: Label[];
  cards?: Credit[];
  tags?: Tag[];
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
// Use the same local calendar as balances, even when Android Intl uses a
// different offset near midnight.
export const dateText = (at: number) =>
  calendarDay(at).split('-').reverse().join('/');
export function parseDate(value: string, future = false) {
  const m = /^(\d\d)\/(\d\d)\/(\d{4})$/.exec(value);
  if (!m) return null;
  const day = new Date(+m[3], +m[2] - 1, +m[1]);
  return (future || day.getTime() <= Date.now()) &&
    dateText(day.getTime()) === value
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
  const label = monthDate(month, 15).toLocaleString('pt-BR', { month: 'long' });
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
      spent += net(e);
      count++;
    }
  }
  return { income, spent, result: income - spent, count };
}
export function balance(a: Account, entries: Entry[]) {
  return cashEntries(entries).reduce(
    (v, e) =>
      e.pending
        ? v
        : v +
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
  const card: Credit = {
    id: 'cartao', name: 'Cartão exemplo', brand: 'Visa', account: '1',
    ceiling: 300000, closing: 20, due: 28,
  };
  // Previsões e parcelas mostram os próximos meses no calendário.
  function plan(id: string, day: number, title: string, cents: number, category: Category,
    kind: Kind = 'Despesa', series = 'Mensal', credit?: Credit, start = month + 1) {
    const at = monthDate(start, credit ? Math.min(day, new Date().getDate()) : day).getTime();
    entries.push(...schedule(
      { id, title, cents, kind, category, account: '1', at }, series, 3, credit,
    ));
  }
  plan('salario', 1, 'Salário', 410000, 'Outros', 'Receita');
  plan('aluguel', 2, 'Aluguel', 165000, 'Moradia');
  plan('internet', 8, 'Internet', 11990, 'Moradia');
  plan('academia', 12, 'Academia', 8990, 'Lazer');
  plan('fone', 10, 'Fone de ouvido', 45000, 'Compras', 'Despesa', 'Parcelado', card, month);
  const today = calendarDay(Date.now());
  for (const e of entries)
    if (e.bill && e.bill < today) Object.assign(e, { pending: false, closed: true, paid: e.bill });
  entries.sort((a, b) => b.at - a.at);
  return {
    custom: [],
    cards: [card],
    accounts: [
      { id: '1', name: 'Conta pessoal', opening: 100000 },
      {
        id: '2',
        name: 'Poupança',
        opening: 50000,
        modality: 'Poupança',
        synced: true,
        history: [{ at: new Date().toISOString(), status: 'Exemplo fictício' }],
      },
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
        deadline: calendarDay(monthDate(month + 7, 0).getTime()),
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
      (!e.pending || e.card) &&
      e.at < cutoff &&
      (!account || e.account === account || e.to === account),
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
  for (const e of cashEntries(entries)) {
    const cash = e.paid ? localTime(e.paid) : e.at;
    if (
      e.pending ||
      cash >= cutoff ||
      (account && e.account !== account && e.to !== account)
    )
      continue;
    const bucket = Math.max(0, monthOf(cash) - month + 5);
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

export const localTime = (iso: string) => new Date(iso + 'T00:00:00').getTime();
export const dueTime = (e: Entry) => (e.bill ? localTime(e.bill) : e.at);
export const overdue = (e: Entry) =>
  !!e.pending && calendarDay(dueTime(e)) < calendarDay(Date.now());
export const clampedDay = (month: number, day: number) =>
  monthDate(month, Math.min(day, monthDate(month + 1, 0).getDate())).getTime();
export function invoiceDate(at: number, card: Credit) {
  const month =
    monthOf(at) +
    (new Date(at).getDate() > card.closing ? 1 : 0) +
    (card.due <= card.closing ? 1 : 0);
  return calendarDay(clampedDay(month, card.due));
}
export function closedInvoiceMessage(
  items: Entry[],
  entries: Entry[],
  card: Credit,
) {
  const closed = new Set(
    entries
      .filter((e) => e.card === card.id && e.closed && e.bill)
      .map((e) => e.bill),
  );
  const blocked = items.find((i) => closed.has(i.bill));
  if (!blocked?.bill) return '';
  const message =
    'A fatura com vencimento em ' +
    dateText(localTime(blocked.bill)) +
    ' já foi fechada.';
  if (items.length > 1)
    return message + ' Confira as datas de todas as parcelas ou repetições.';
  const next = new Date(blocked.at);
  while (closed.has(invoiceDate(next.getTime(), card)))
    next.setDate(next.getDate() + 1);
  return (
    message +
    ' O próximo ciclo aceita compras a partir de ' +
    dateText(next.getTime()) +
    '.'
  );
}
export function schedule(
  base: Entry,
  mode: string,
  count: number,
  card?: Credit,
): Entry[] {
  const split = mode === 'Parcelado';
  if (
    !Number.isInteger(count) ||
    count < 1 ||
    count > 120 ||
    (split && count > base.cents)
  )
    throw Error('Quantidade inválida');
  return Array.from({ length: count }, (_, i) => {
    const start = new Date(base.at);
    const at =
      mode === 'Semanal'
        ? start.setDate(start.getDate() + 7 * i)
        : clampedDay(
            monthOf(base.at) + i * (mode === 'Anual' ? 12 : 1),
            start.getDate(),
          );
    return {
      ...base,
      at,
      id: i ? base.id + '-' + i : base.id,
      cents: split
        ? Math.floor(base.cents / count) + Number(i < base.cents % count)
        : base.cents,
      series: count > 1 ? mode : base.series,
      part: count > 1 ? i + 1 + '/' + count : base.part,
      pending: !!card || !!base.pending || at > Date.now(),
      card: card?.id,
      bill: card ? invoiceDate(at, card) : undefined,
    };
  });
}
export function available(card: Credit, entries: Entry[]) {
  return (
    card.ceiling -
    entries.reduce(
      (sum, e) => sum + (e.card === card.id && e.pending ? outstanding(e) : 0),
      0,
    )
  );
}
function statementKey(e: Entry) {
  return [
    e.account,
    calendarDay(e.at),
    normalize(e.title),
    e.kind,
    e.cents,
  ].join('|');
}
export function hasDuplicates(rows: Entry[], entries: Entry[]) {
  const seen = new Set(entries.map(statementKey));
  return rows.some((row) => seen.has(statementKey(row)));
}
export function parseStatement(
  raw: string,
  account: string,
  entries: Entry[],
  tags: Tag[],
) {
  const ofx = raw.split(/<STMTTRN\s*>/i).slice(1);
  const separator = raw.trim().split(/\r?\n/, 1)[0].includes(';') ? ';' : ',';
  const records = ofx.length
    ? ofx.map((block) => {
        const field = (name: string) =>
          new RegExp('<' + name + '>([^<\\r\\n]*)', 'i')
            .exec(block.split(/<\/STMTTRN>/i)[0])?.[1]
            .trim() || '';
        const d = field('DTPOSTED');
        return [
          d.slice(6, 8) + '/' + d.slice(4, 6) + '/' + d.slice(0, 4),
          field('MEMO') || field('NAME'),
          field('TRNAMT'),
        ];
      })
    : raw
        .trim()
        .split(/\r?\n/)
        .filter(Boolean)
        .map((line) => {
          const sep = separator;
          const cells = [''];
          let quoted = false;
          for (let i = 0; i < line.length; i++) {
            const c = line[i];
            if (c === '"') {
              if (quoted && line[i + 1] === '"') {
                cells[cells.length - 1] += '"';
                i++;
              } else quoted = !quoted;
            } else if (c === sep && !quoted) cells.push('');
            else cells[cells.length - 1] += c;
          }
          if (
            quoted ||
            !(cells.length === 3 || cells.length === 8) ||
            cells[7] === 'Transferência'
          )
            throw Error(
              'Use CSV com três colunas. Separe valores decimais com vírgula usando ponto e vírgula entre colunas. Transferências devem ser registradas à parte.',
            );
          return cells.map((s) => s.trim());
        })
        .filter((r, i) => i || !/^data$|^date$/i.test(r[0]));
  if (!records.length || records.length > 500)
    throw Error('Use de 1 a 500 lançamentos.');
  const seen = new Set(entries.map(statementKey)),
    stamp = Date.now();
  const rows: Entry[] = [];
  for (const [date, title, value] of records) {
    const at = parseDate(date.split('-').reverse().join('/'), true),
      amount = parseOpening(value || '');
    if (at === null || !title || title.length > 60 || !amount)
      throw Error(
        'Confira data, descrição (até 60 caracteres) e valor de cada linha.',
      );
    const kind = amount < 0 ? 'Despesa' : 'Receita';
    const row: Entry = {
      id: stamp + '-' + rows.length,
      account,
      title,
      at,
      cents: Math.abs(amount),
      kind,
      pending: at > Date.now(),
      category: automatic(tags, kind, title),
    };
    if (seen.has(statementKey(row))) continue;
    seen.add(statementKey(row));
    rows.push(row);
  }
  return { rows, duplicates: records.length - rows.length };
}
export function report(rows: Entry[]) {
  const quote = (v: string) =>
    '"' + (/^[=+@-]/.test(v.trim()) ? "'" : '') + v.replaceAll('"', '""') + '"';
  return [
    'Data;Descrição;Valor;Categoria;Estado;Conta;Destino;Tipo',
    ...rows.map((e) =>
      [
        dateText(e.at),
        quote(e.title),
        decimal(e.kind === 'Despesa' ? -net(e) : e.cents),
        quote(e.category),
        e.pending ? 'Pendente' : 'Efetivado',
        quote(e.account),
        quote(e.to || ''),
        e.kind,
      ].join(';'),
    ),
  ].join('\r\n');
}

export function suggested(g: Goal, month = current()) {
  return Math.ceil(
    Math.max(0, g.target - g.saved) /
      Math.max(1, g.deadline ? monthOf(localTime(g.deadline)) - month + 1 : 1),
  );
}
export function threshold(used: number, limit: number) {
  return [100, 90, 80].find((p) => used * 100 >= limit * p);
}
export function replicate(budgets: Budget[], month: number) {
  return budgets
    .filter(
      (b) =>
        b.month === month &&
        !budgets.some(
          (x) => x.category === b.category && x.month === month + 1,
        ),
    )
    .map((b) => ({ ...b, month: month + 1 }));
}

export function overview(
  accounts: Account[],
  entries: Entry[],
  start: number,
  end: number,
  account = '',
  now = Date.now(),
) {
  const scoped = entries.filter(
    (e) => !account || e.account === account || e.to === account,
  );
  const rows = scoped.filter((e) => e.at >= start && e.at <= end);
  const expenses = rows.filter((e) => e.kind === 'Despesa');
  const previous = monthOf(end) - 1;
  const history = scoped.filter(
    (e) =>
      e.kind === 'Despesa' &&
      monthOf(e.at) <= previous &&
      monthOf(e.at) > previous - 6,
  );
  const amounts = new Map<string, number[]>();
  const months = new Map<string, Set<number>>();
  for (const e of history) {
    const name = normalize(e.title);
    const dates = months.get(name) ?? new Set<number>();
    const samples = amounts.get(name) ?? [];
    samples.push(e.cents);
    amounts.set(name, samples);
    dates.add(monthOf(e.at));
    months.set(name, dates);
  }
  const regular = (e: Entry) =>
    e.series
      ? e.series !== 'Parcelado'
      : (months.get(normalize(e.title))?.size ?? 0) >= 2;
  const fixed = (e: Entry) => {
    if (e.series) return e.series !== 'Parcelado';
    const samples = amounts.get(normalize(e.title)) || [];
    return (
      regular(e) && samples.every((v) => Math.abs(v - e.cents) * 10 <= e.cents)
    );
  };
  const sorted = history.map((e) => e.cents).sort((a, b) => a - b);
  const median =
    (sorted[Math.floor(sorted.length / 2)] +
      sorted[Math.floor((sorted.length - 1) / 2)]) /
    2;
  const extraordinary = expenses.filter(
    (e) => sorted.length >= 3 && !fixed(e) && e.cents > 3 * median,
  );
  const recurring = expenses.filter(regular);
  const committed = totals(
    scoped.filter((e) => {
      const day = dueTime(e);
      return day >= start && day <= end && (e.card || e.series || fixed(e));
    }),
  ).spent;
  const selected = accounts.filter((a) => !account || a.id === account);
  const wealth = Array.from({ length: 6 }, (_, i) => {
    const month = monthOf(end) - 5 + i,
      cutoff = Math.min(monthDate(month + 1).getTime() - 1, end, now);
    const settled = cashEntries(scoped).filter(
      (e) => !e.pending && (e.paid ? localTime(e.paid) : e.at) <= cutoff,
    );
    const balances = selected
      .filter((a) => !a.opened || localTime(a.opened) <= cutoff)
      .map((a) => balance(a, settled));
    const assets = balances.reduce((n, v) => n + Math.max(v, 0), 0);
    const debt =
      balances.reduce((n, v) => n + Math.max(-v, 0), 0) +
      totals(
        scoped
          .filter((e) => {
            if (e.kind !== 'Despesa' || (!e.card && e.series !== 'Parcelado'))
              return false;
            const first =
              e.series === 'Parcelado'
                ? monthOf(e.at) - Number(e.part?.split('/')[0] || 1) + 1
                : monthOf(e.at);
            return (
              first <= monthOf(cutoff) &&
              (e.pending || (e.paid ? localTime(e.paid) : e.at) > cutoff)
            );
          })
          .map((e) => ({
            ...e,
            cents:
              e.cents -
              (e.payments ?? [])
                .filter((p) => localTime(p.day) <= cutoff)
                .reduce((n, p) => n + p.cash + p.credit, 0),
            rebate: 0,
          })),
      ).spent;
    return { month, assets, debt, net: assets - debt };
  }).filter((p) => p.month <= monthOf(now));
  const forecast = projectCash(selected, scoped, account, now);
  return {
    rows,
    recurring,
    extraordinary,
    committed,
    wealth,
    forecast,
    ...totals(rows),
  };
}

export const net = (e: Entry) => e.cents - (e.rebate || 0);
export const outstanding = (e: Entry) =>
  e.pending ? net(e) - (e.applied || 0) : 0;
export function cashEntries(entries: Entry[]): Entry[] {
  return entries.flatMap((e) =>
    e.payments?.length
      ? e.payments
          .filter((p) => p.cash)
          .map((p) => ({
            ...e,
            at: localTime(p.day),
            paid: p.day,
            pending: false,
            cents: p.cash,
            payments: undefined,
            rebate: 0,
            applied: 0,
          }))
      : [e],
  );
}
export type BankRow = {
  rule?: { term: string; category: string };
  key: string;
  title: string;
  group: string;
  categoryId?: string;
  operation?: string;
  merchant?: string;
  day: string;
  cents: number;
};

export const bankCategories = {
  Receita: ['Salário', 'Rendimentos', 'Cashback', 'Estornos', 'Vendas', 'Benefícios', 'Resgates', 'Pix recebidos', 'Transferências recebidas', 'Depósitos'],
  Despesa: ['Saúde', 'Educação', 'Assinaturas', 'Telefonia e internet', 'Tarifas e juros', 'Impostos', 'Investimentos', 'Fatura de cartão', 'Viagens', 'Pets', 'Serviços', 'Doações', 'Pix enviados', 'Transferências enviadas', 'Saques', 'Seguros'],
};

export function bankOptions(tags: Tag[], kind: 'Receita' | 'Despesa') {
  const existing = new Set(tags.map(t => normalize(t.name)));
  return [
    'Outros',
    ...tags.filter(t => t.kind === kind && !t.archived && t.name !== 'Outros').map(t => t.name),
    ...bankCategories[kind].filter(name => !existing.has(normalize(name))),
  ];
}

export function reviewBankRows(rows: BankRow[], account: string, entries: Entry[], tags: Tag[]) {
  const similar = new Map<string, string[]>();
  const learned = new Map<string, string>();
  for (const e of cashEntries(entries)) {
    if (e.account !== account && e.to !== account) continue;
    const cents = e.to === account || e.kind === 'Receita' ? e.cents : -e.cents;
    if (e.id.startsWith('of:')) {
      const key = e.kind + normalize(e.title);
      if (!learned.has(key)) learned.set(key, e.category);
    }
    if (!e.pending) {
      const key = calendarDay(e.at) + ':' + cents;
      const titles = similar.get(key) ?? [];
      titles.push(e.pair && e.to === account ? e.pair.receivedTitle : e.title);
      similar.set(key, titles);
    }
  }
  const options = {
    Receita: bankOptions(tags, 'Receita'),
    Despesa: bankOptions(tags, 'Despesa'),
  };
  return rows.map(row => {
    const kind: 'Receita' | 'Despesa' = row.cents > 0 ? 'Receita' : 'Despesa';
    const { suggestions, merchant, own, generic } = bankSignals(row);
    const candidates = [
      [row.rule?.category, 'Regra pessoal · ' + row.rule?.term],
      [automatic(tags, kind, row.title + ' ' + merchant), 'Regra pessoal'],
      [generic ? undefined : learned.get(kind + normalize(row.title)), 'Histórico'],
      [row.group, 'Pluggy'],
      ...suggestions,
    ];
    let category = 'Outros', source = 'Sem correspondência';
    for (const [candidate, reason] of candidates) {
      if (!candidate || candidate === 'Outros') continue;
      const found = options[kind].find(name => normalize(name) === normalize(candidate));
      if (found) {
        category = found;
        source = reason!;
        break;
      }
    }
    const matches = similar.get(row.day + ':' + row.cents) ?? [];
    return { ...row, kind, category, source, match: matches[0], matches, own, generic };
  });
}

export function bankSummary(rows: ReturnType<typeof reviewBankRows>, decisions: Record<string, string>) {
  const groups = new Map<string, { count: number; others: number }>();
  const created = new Set<string>();
  let count = 0, others = 0, neutral = 0;
  for (const row of rows) {
    const category = decisions[row.key] ?? row.category;
    if (!category) continue;
    count++;
    if (category === 'Outros') others++;
    if (/^(Pix |Transferências )/.test(category)) neutral++;
    const label = row.group || (row.categoryId ? 'ID ' + row.categoryId : 'Sem categoria na Pluggy');
    const item = groups.get(label) ?? { count: 0, others: 0 };
    item.count++;
    if (category === 'Outros') item.others++;
    groups.set(label, item);
    created.add(category);
  }
  return {
    count, others, neutral, categories: [...created],
    percent: count ? (100 * others / count).toFixed(1).replace('.', ',') : '0,0',
    groups: [...groups].sort((a,b) => b[1].others - a[1].others || b[1].count - a[1].count),
  };
}

export function advancePreview(total: number, discount: string) {
  const credit = parseCents(discount || '0', true);
  const cash =
    credit !== null && credit <= total && total > 0 ? total - credit : null;
  return { credit, cash };
}

export function paymentError(
  mode: string,
  total: number,
  cash: number | null,
  credit: number | null,
  format = money,
) {
  if (mode === 'Antecipar') {
    if (!total) return 'Selecione as parcelas que deseja antecipar.';
    if (credit === null)
      return 'Informe um desconto válido, igual ou maior que zero.';
    if (credit > total)
      return 'O desconto não pode ultrapassar o total das parcelas selecionadas.';
  }
  if (cash === null || credit === null || cash + credit <= 0)
    return 'Informe um valor maior que zero.';
  if (cash + credit > total)
    return mode === 'Estorno'
      ? 'O estorno não pode ultrapassar o valor disponível de ' +
          format(total) +
          '.'
      : 'O pagamento não pode ultrapassar o saldo em aberto de ' +
          format(total) +
          '.';
  return '';
}
export function settle(
  entries: Entry[],
  targets: Entry[],
  cash: number,
  credit: number,
  day: string,
) {
  const rows = targets
    .filter((e) => e.card && e.pending)
    .sort((a, b) => a.at - b.at || a.id.localeCompare(b.id));
  if (
    ![cash, credit].every((v) => Number.isSafeInteger(v) && v >= 0) ||
    cash + credit <= 0 ||
    cash + credit > rows.reduce((n, e) => n + outstanding(e), 0)
  )
    throw Error('Confira o valor em aberto.');
  const changes = new Map<Entry, Entry>();
  for (const e of rows) {
    if (!cash && !credit) break;
    const discount = Math.min(credit, outstanding(e)),
      paid = Math.min(cash, outstanding(e) - discount);
    const pending = paid + discount < outstanding(e);
    changes.set(e, {
      ...e,
      pending,
      paid: pending ? undefined : day,
      applied: (e.applied || 0) + paid,
      rebate: (e.rebate || 0) + discount,
      payments: [...(e.payments || []), { day, cash: paid, credit: discount }],
    });
    credit -= discount;
    cash -= paid;
  }
  return entries.map((e) => changes.get(e) ?? e);
}
export function pendingRows(rows: Entry[]) {
  return rows
    .filter((e) => e.pending)
    .map((e) => ({ ...e, cents: outstanding(e), rebate: 0 }));
}
export function seriesId(e: Entry) {
  const i = Number(e.part?.split('/')[0]);
  return i > 1 ? e.id.replace(/-\d+$/, '') : e.id;
}

export function dailyRoom(
  total: number,
  entries: Entry[],
  goals: Goal[],
  now = Date.now(),
) {
  const today = localTime(calendarDay(now));
  let bills = 0,
    cards = 0,
    next = Infinity;
  for (const e of entries) {
    if (!e.pending) continue;
    if (
      e.kind === 'Receita' &&
      e.series &&
      e.series !== 'Parcelado' &&
      localTime(calendarDay(e.at)) > today
    )
      next = Math.min(next, e.at);
    if (e.kind === 'Despesa') {
      if (e.card) cards += outstanding(e);
      else bills += outstanding(e);
    }
  }
  const reserved = goals.reduce(
    (sum, g) => sum + (!g.archived && g.account ? g.saved : 0),
    0,
  );
  if (!Number.isFinite(next)) next = monthDate(monthOf(now) + 1).getTime();
  const days = Math.max(
    1,
    Math.round((localTime(calendarDay(next)) - today) / 86400000),
  );
  const free = total - reserved - bills - cards;
  return {
    days,
    next,
    reserved,
    bills,
    cards,
    free,
    daily: Math.max(0, Math.floor(free / days)),
  };
}
export function roomText(
  free: number,
  days: number,
  next: number,
  format = money,
) {
  if (free < 0)
    return 'Você possui um déficit previsto de ' + format(-free) + '.';
  if (!free) return 'Seu saldo está todo comprometido.';
  return format(free) + ' livres ÷ ' + days + ' dias até ' + dateText(next);
}
export function consumption(
  category: string,
  used: number,
  limit: number,
  format = money,
) {
  if (used > limit)
    return (
      'Limite ultrapassado · ' +
      category +
      ' excedeu o orçamento em ' +
      format(used - limit) +
      '.'
    );
  return (
    'Consumo · Você já utilizou ' +
    budgetPercent(used, limit) +
    ' do orçamento de ' +
    category +
    '.'
  );
}
export function pace(
  used: number,
  limit: number,
  margin: number,
  now = Date.now(),
) {
  const elapsed = new Date(now).getDate(),
    days = monthDate(monthOf(now) + 1, 0).getDate();
  const expected = (elapsed * 100) / days,
    actual = (used * 100) / limit;
  const end = used ? Math.ceil((elapsed * limit) / used) : Infinity;
  return {
    expected,
    actual,
    fast: actual > expected + margin,
    end: end <= days ? end : null,
  };
}
export function radar(entries: Entry[], now = Date.now()) {
  const month = monthOf(now),
    groups = new Map<string, Map<number, Entry>>();
  for (const e of entries) {
    const m = monthOf(e.at);
    if (
      e.kind !== 'Despesa' ||
      e.series === 'Parcelado' ||
      m < month - 6 ||
      e.at > now
    )
      continue;
    const key = normalize(e.title),
      rows = groups.get(key) ?? new Map<number, Entry>();
    if ((rows.get(m)?.at ?? -Infinity) < e.at) rows.set(m, e);
    groups.set(key, rows);
  }
  return Array.from(groups.values()).flatMap((rows) => {
    const last = rows.get(month);
    if (!last || rows.size < 4) return [];
    const avg =
      ([...rows.values()].reduce((v, e) => v + net(e), 0) - net(last)) /
      (rows.size - 1);
    return avg > 0 && net(last) > avg * 1.05
      ? [
          {
            last,
            avg: Math.round(avg),
            increase: Math.round((net(last) / avg - 1) * 100),
          },
        ]
      : [];
  });
}
export function simulate(
  accounts: Account[],
  entries: Entry[],
  draft: Entry[],
  now = Date.now(),
) {
  const combined = entries.concat(draft);
  const projection = (rows: Entry[]) => projectCash(accounts, rows, '', now);
  const before = projection(entries);
  return projection(combined).map(({ month, cash }, i) => {
    const { income, spent } = totals(
      combined.filter((e) => monthOf(dueTime(e)) === month),
    );
    return {
      month,
      cash,
      before: before[i].cash,
      high: spent > income * 0.8,
      income,
      spent,
    };
  });
}

export function annualReport(
  accounts: Account[],
  entries: Entry[],
  year: number,
  now = Date.now(),
) {
  const first = year * 12,
    start = monthDate(first).getTime(),
    end = monthDate(first + 12).getTime() - 1,
    cutoff = Math.min(now, end);
  const rows = entries.filter((e) => e.at >= start && e.at <= cutoff);
  const cash = cashEntries(entries).filter(
    (e) => !e.pending && (e.paid ? localTime(e.paid) : e.at) <= cutoff,
  );
  const banks = new Map<string, number>();
  for (const a of accounts) {
    if (a.opened && localTime(a.opened) > cutoff) continue;
    const name = a.institution?.trim() || 'Sem instituição';
    banks.set(name, (banks.get(name) || 0) + balance(a, cash));
  }
  const wealth = [6, 12].flatMap(
    (i) =>
      overview(
        accounts,
        entries,
        start,
        monthDate(first + i).getTime() - 1,
        '',
        cutoff,
      ).wealth,
  );
  return { rows, banks: [...banks], wealth, cutoff, complete: now >= end };
}
export function reportHtml(
  title: string,
  rows: Entry[],
  details: [string, number][] = [],
) {
  const escape = (v: string) =>
    v
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;');
  const { income, spent, result } = totals(rows);
  const table = (name: string, values: [string, number][]) =>
    !values.length
      ? ''
      : '<h2>' +
        escape(name) +
        '</h2><table>' +
        values
          .map(
            ([k, v]) =>
              '<tr><td>' + escape(k) + '</td><td>' + money(v) + '</td></tr>',
          )
          .join('') +
        '</table>';
  return (
    '<!doctype html><html lang="pt-BR"><meta charset="utf-8"><style>@page{margin:18mm}body{font:14px Arial;color:#162d36;margin:28px}h1,h2{color:#08705d}h2{font-size:16px;break-after:avoid}table{width:100%;border-collapse:collapse}td{padding:7px;border-bottom:1px solid #dde7e6;overflow-wrap:anywhere}td+td{text-align:right;white-space:nowrap}tr{page-break-inside:avoid;break-inside:avoid}td:first-child,h2{word-break:break-word}</style><body><h1>MeuBolso</h1>' +
    table(title, [
      ['Receitas', income],
      ['Despesas', spent],
      ['Resultado', result],
    ]) +
    '<p>Por data de lançamento, incluindo pendências. Transferências internas excluídas dos totais.</p>' +
    table(
      'Despesas por categoria',
      byCategory(rows)
        .filter((c) => c.value)
        .map((c) => [c.category, c.value]),
    ) +
    (details.length ? table('Fechamento · todas as contas', details) : '') +
    (!rows.length ? '<p>Sem lançamentos no período.</p>' : '') +
    table(
      'Lançamentos',
      rows.map((e) => [
        dateText(e.at) + ' · ' + e.kind + ' · ' + e.title + ' · ' + e.category,
        net(e),
      ]),
    ) +
    '</body></html>'
  );
}

export type AlertKind = 'week' | 'close' | 'due' | 'bill';
export function calendarAlerts(
  entries: Entry[],
  cards: Credit[],
  enabled: AlertKind[],
  now = Date.now(),
) {
  const events = new Map<
    string,
    { kind: AlertKind; entry: string; at: string }
  >();
  function plan(kind: AlertKind, time: number, entry = '', offset = 0) {
    const date = new Date(time);
    date.setDate(date.getDate() + offset);
    date.setHours(9, 0, 0, 0);
    if (enabled.includes(kind) && date.getTime() > now)
      events.set(kind + date.toISOString() + entry, {
        kind,
        entry,
        at: date.toISOString(),
      });
  }
  for (const e of entries) {
    if (e.kind !== 'Despesa' || !e.pending) continue;
    if (!e.card) {
      plan('bill', e.at, e.id, -1);
      continue;
    }
    const card = cards.find((c) => c.id === e.card);
    if (!card || !e.bill) continue;
    const due = dueTime(e);
    plan('due', due, card.id);
    if (!e.closed)
      plan(
        'close',
        clampedDay(
          monthOf(due) - Number(card.due <= card.closing),
          card.closing,
        ),
        card.id,
      );
  }
  const today = new Date(now);
  const mon = (8 - today.getDay()) % 7 || (today.getHours() >= 9 ? 7 : 0);
  for (let i = 0; i < 12; i++) plan('week', now, '', mon + 7 * i);
  return [...events.values()]
    .sort((a, b) => a.at.localeCompare(b.at))
    .slice(0, 60);
}

export type Mutation = {
  token: string;
  ops: { row: object; remove?: boolean }[];
};
type LocalSnapshot = {
  revision: number;
  data: Data;
  queue?: Mutation[];
  legacy?: boolean;
};
// Only consume a receipt after confirmation. On a lost response the caller
// retries the original snapshot with the same token and expected revision.
export async function flushQueue(
  snapshot: LocalSnapshot,
  send: (batch: Mutation, revision: number) => Promise<number | null>,
) {
  let revision = snapshot.revision;
  for (const batch of snapshot.queue ?? []) {
    const confirmed = await send(batch, revision);
    if (confirmed !== revision + batch.ops.length) throw Error('offline');
    revision = confirmed;
  }
  return { ...snapshot, revision, queue: [] };
}

export function queueEntries(
  snapshot: LocalSnapshot,
  next: Data,
  makeId: () => string,
): LocalSnapshot | null {
  const old = snapshot.data;
  if (
    old.entries === next.entries ||
    old.tags !== next.tags ||
    old.labels !== next.labels ||
    !old.labels
  )
    return null;
  const before = new Map(old.entries.map((e) => [e.id, e])),
    ids = new Set(next.entries.map((e) => e.id));
  const changed = next.entries.filter((e) => before.get(e.id) !== e);
  if (
    changed.some(
      (e) =>
        !!e.closed !== !!before.get(e.id)?.closed ||
        (e.payments?.length || 0) !== (before.get(e.id)?.payments?.length || 0),
    )
  )
    return null;
  const ops: Mutation['ops'] = changed.map(({ at, to, ...row }) => ({
    row: { ...row, booked: calendarDay(at), destination: to ?? null },
  }));
  for (const e of old.entries)
    if (!ids.has(e.id)) ops.push({ row: { id: e.id }, remove: true });
  if (!ops.length) return null;
  return {
    ...snapshot,
    data: next,
    queue: [...(snapshot.queue || []), { token: makeId(), ops }],
  };
}

function projectCash(
  selected: Account[],
  scoped: Entry[],
  account: string,
  now: number,
) {
  let cash = selected.reduce((n, a) => n + balance(a, scoped), 0);
  const forecast = Array.from({ length: 6 }, (_, i) => {
    const month = monthOf(now) + i;
    for (const e of scoped)
      if (e.pending && Math.max(monthOf(now), monthOf(dueTime(e))) === month) {
        if (e.kind === 'Transferência' && !account) continue;
        cash +=
          e.kind === 'Receita' || e.to === account ? e.cents : -outstanding(e);
      }
    return { month, cash };
  });
  return forecast;
}
