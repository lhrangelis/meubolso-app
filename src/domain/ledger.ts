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
export type Entry = {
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
export const dateText = (at: number) =>
  new Date(at).toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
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
  return {
    custom: [],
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
  for (const e of entries) {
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
const clampedDay = (month: number, day: number) =>
  monthDate(month, Math.min(day, monthDate(month + 1, 0).getDate())).getTime();
export function invoiceDate(at: number, card: Credit) {
  const month =
    monthOf(at) +
    (new Date(at).getDate() > card.closing ? 1 : 0) +
    (card.due <= card.closing ? 1 : 0);
  return calendarDay(clampedDay(month, card.due));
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
      (sum, e) => sum + (e.card === card.id && e.pending ? e.cents : 0),
      0,
    )
  );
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
  const key = (e: Entry) =>
    [e.account, calendarDay(e.at), normalize(e.title), e.kind, e.cents].join(
      '|',
    );
  const seen = new Set(entries.map(key)),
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
    if (seen.has(key(row))) continue;
    seen.add(key(row));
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
        decimal(e.kind === 'Despesa' ? -e.cents : e.cents),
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
    const settled = scoped.filter(
      (e) => !e.pending && (e.paid ? localTime(e.paid) : e.at) <= cutoff,
    );
    const balances = selected
      .filter((a) => !a.opened || localTime(a.opened) <= cutoff)
      .map((a) => balance(a, settled));
    const assets = balances.reduce((n, v) => n + Math.max(v, 0), 0);
    const debt =
      balances.reduce((n, v) => n + Math.max(-v, 0), 0) +
      totals(
        scoped.filter((e) => {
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
        }),
      ).spent;
    return { month, assets, debt, net: assets - debt };
  }).filter((p) => p.month <= monthOf(now));
  let cash = selected.reduce((n, a) => n + balance(a, scoped), 0);
  const forecast = Array.from({ length: 6 }, (_, i) => {
    const month = monthOf(now) + i;
    for (const e of scoped)
      if (e.pending && Math.max(monthOf(now), monthOf(dueTime(e))) === month) {
        if (e.kind === 'Transferência' && !account) continue;
        cash += e.kind === 'Receita' || e.to === account ? e.cents : -e.cents;
      }
    return { month, cash };
  });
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
