import { client } from './client';
import { calendarDay } from '../domain/ledger';
import { combineTransfers } from '../domain/bank-transfers';
import type { Account, Budget, Data, Entry, Goal } from '../domain/ledger';

type Remote = {
  pairs?: Record<string, string>;
  labels: Data['labels'];
  links?: Record<string, string[]>;
  cards: Data['cards'];
  tags: Data['tags'];
  custom: string[];
  revision: number;
  accounts: Account[];
  goals: Goal[];
  entries: (Omit<Entry, 'at' | 'to'> & {
    booked: string;
    destination: string | null;
  })[];
  budgets: (Omit<Budget, 'limit'> & { ceiling: number })[];
};
export type Snapshot = {
  queue?: import('./offline').Mutation[];
  legacy?: boolean;
  data: Data;
  revision: number;
};
function database() {
  if (!client) throw Error('missing_client');
  return client;
}
export async function loadData(): Promise<Snapshot> {
  const { data, error } = await database().rpc('financas_snapshot');
  if (error || !data) throw Error('read');
  const legacy = !Array.isArray(data.tags) || !Array.isArray(data.cards);
  const { revision, accounts, goals, entries, budgets, custom, pairs } =
    data as Remote;
  if (!accounts.length) {
    if (revision !== 0) throw Error('inconsistent');
    const initial: Account = { id: '1', name: 'Conta pessoal', opening: 0 };
    const next = await write(0, 'accounts', initial);
    return {
      legacy,
      revision: next,
      data: {
        labels: data.labels,
        cards: data.cards,
        tags: data.tags,
        custom: custom ?? [],
        accounts: [initial],
        entries: [],
        goals: [],
        budgets: [],
      },
    };
  }
  return {
    legacy,
    revision,
    data: {
      labels: data.labels,
      cards: data.cards,
      tags: data.tags,
      custom,
      accounts,
      goals,
      entries: combineTransfers(entries.map(({ booked, destination, ...e }) => ({
        ...e,
        labels: data.links?.[e.id] ?? [],
        to: destination ?? undefined,
        at: new Date(booked + 'T00:00:00').getTime(),
      })), pairs),
      budgets: budgets.map(({ ceiling, ...b }) => ({ ...b, limit: ceiling })),
    },
  };
}
async function write(
  expected: number,
  resource: keyof Data | 'batch' | 'invoice' | 'settle',
  payload: object,
  removing = false,
) {
  const { data, error } = await database().rpc('financas_write', {
    expected,
    resource,
    payload,
    removing,
  });
  if (
    error ||
    data !== expected + (Array.isArray(payload) ? payload.length : 1)
  )
    throw Error(error?.message === 'revision_conflict' ? 'conflict' : 'save');
  return data as number;
}
// Ações compostas são enviadas em uma única transação com controle de revisão.
export async function persist(
  { revision, data, legacy }: Snapshot,
  next: Data,
) {
  if (next.labels !== data.labels) {
    if (!data.labels) throw Error('migration');
    const tag = next.labels?.find((t) => !data.labels?.includes(t));
    const removed = data.labels.find((t) => !next.labels?.includes(t));
    if (tag || removed) return write(revision, 'labels', tag || removed!, !tag);
  }
  if (next.entries !== data.entries) {
    const existing = new Map(data.entries.map((e) => [e.id, e]));
    const settlements = next.entries.filter(
      (e) =>
        (e.payments?.length || 0) > (existing.get(e.id)?.payments?.length || 0),
    );
    if (settlements.length) {
      if (!data.labels) throw Error('migration');
      return write(revision, 'settle', {
        card: settlements[0].card,
        items: settlements.map((e) => ({ id: e.id, ...e.payments!.at(-1) })),
      });
    }
    if (!data.labels && next.entries.some((e) => e.labels?.length))
      throw Error('migration');
  }
  // A Fase 4.1 aceita campos desconhecidos e os descarta silenciosamente.
  if (legacy) {
    const changedEntries = next.entries.filter(
      (e) => !data.entries.includes(e),
    );
    if (
      next.cards !== data.cards ||
      next.tags !== data.tags ||
      changedEntries.length > 1 ||
      changedEntries.some((e) => e.pending || e.card || e.series) ||
      next.accounts.some(
        (a) =>
          !data.accounts.includes(a) &&
          (a.archived || a.icon || a.tint || a.institution || a.modality),
      ) ||
      next.goals.some(
        (g) =>
          !data.goals.includes(g) &&
          (g.account || g.deadline || g.history?.length || g.outcome),
      ) ||
      next.budgets.filter((b) => !data.budgets.includes(b)).length > 1
    )
      throw Error('migration');
  }
  if (next.cards !== data.cards && next.cards)
    return write(revision, 'cards', next.cards.at(-1)!);
  if (next.entries !== data.entries) {
    const original = new Map(data.entries.map((e) => [e.id, e]));
    const changed = next.entries.find((e) => {
      const old = original.get(e.id);
      return (
        e.card && old && (!!old.closed !== !!e.closed || old.paid !== e.paid)
      );
    });
    if (changed)
      return write(revision, 'invoice', {
        card: changed.card,
        bill: changed.bill,
        action: changed.paid ? 'pay' : changed.closed ? 'close' : 'open',
        date: changed.paid,
      });
  }
  if (next.tags !== data.tags && next.tags) {
    const previous = data.custom.find((c) => !next.custom.includes(c));
    const tag = !data.tags
      ? next.tags.at(-1)
      : next.tags.find(
          (t) =>
            !data.tags?.includes(t) &&
            (!previous ||
              t.name === previous ||
              (!data.custom.includes(t.name) && next.custom.includes(t.name))),
        );
    if (previous && !next.custom.some((n) => !data.custom.includes(n)))
      return write(revision, 'tags', { name: previous }, true);
    if (!tag) throw Error('invalid_tag');
    return write(revision, 'tags', {
      ...tag,
      previous:
        previous ??
        (data.tags?.some((t) => t.name === tag.name) ||
        !next.custom.includes(tag.name)
          ? tag.name
          : null),
    });
  }
  if (data.custom !== next.custom) {
    const previous = data.custom.find((c) => !next.custom.includes(c)) ?? null;
    const name = next.custom.find((c) => !data.custom.includes(c));
    if (!name) throw Error('invalid_category');
    const response = await database().rpc('financas_category', {
      expected: revision,
      previous_name: previous,
      new_name: name,
    });
    if (response.error || response.data !== revision + 1)
      throw Error(
        response.error?.message === 'revision_conflict' ? 'conflict' : 'save',
      );
    return response.data as number;
  }
  const changes = (['accounts', 'goals', 'entries', 'budgets'] as const).filter(
    (k) => data[k] !== next[k],
  );
  if (changes.length !== 1) throw Error('invalid_change');
  const resource = changes[0];
  const before = new Set<object>(data[resource]);
  const added = next[resource].filter((x) => !before.has(x));
  if (
    added.length === 0 &&
    data[resource].length === next[resource].length + 1
  ) {
    const remaining = new Set<object>(next[resource]);
    const row = data[resource].find((r) => !remaining.has(r));
    if (row)
      return write(
        revision,
        resource,
        'limit' in row
          ? { month: row.month, category: row.category }
          : { id: row.id },
        true,
      );
  }
  if (added.length > 1)
    return write(
      revision,
      'batch',
      added.map((row) => ({
        resource,
        row:
          'at' in row
            ? {
                ...row,
                booked: calendarDay(row.at),
                destination: row.to ?? null,
              }
            : 'limit' in row
              ? { ...row, ceiling: row.limit }
              : row,
      })),
    );
  if (added.length !== 1) throw Error('invalid_change');
  const row = added[0];
  if ('at' in row) {
    const { at, to, ...entry } = row;
    const booked = calendarDay(at);
    return write(revision, resource, {
      ...entry,
      booked,
      destination: to ?? null,
    });
  }
  if ('limit' in row) {
    const { limit, ...b } = row;
    return write(revision, resource, { ...b, ceiling: limit });
  }
  if ('target' in row)
    return write(revision, resource, {
      ...row,
      deadline: row.deadline || null,
      account: row.account || null,
    });
  return write(revision, resource, row);
}

export type Monthly = { month: number; income: number; spent: number };
export async function monthly(start: number, end: number, account: string) {
  const { data, error } = await database().rpc('financas_months', {
    start_day: calendarDay(start),
    end_day: calendarDay(end),
    source_id: account || null,
  });
  if (error) throw error;
  return data as { revision: number; months: Monthly[] };
}
