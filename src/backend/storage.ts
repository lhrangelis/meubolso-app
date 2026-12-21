import { client } from './client';
import type { Account, Budget, Data, Entry, Goal } from '../domain/ledger';

type Remote = {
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
export type Snapshot = { data: Data; revision: number };
function database() {
  if (!client) throw Error('missing_client');
  return client;
}
export async function loadData(): Promise<Snapshot> {
  const { data, error } = await database().rpc('financas_snapshot');
  if (error || !data) throw Error('read');
  const { revision, accounts, goals, entries, budgets, custom } =
    data as Remote;
  if (!accounts.length) {
    if (revision !== 0) throw Error('inconsistent');
    const initial: Account = { id: '1', name: 'Conta pessoal', opening: 0 };
    const next = await write(0, 'accounts', initial);
    return {
      revision: next,
      data: {
        custom: [],
        accounts: [initial],
        entries: [],
        goals: [],
        budgets: [],
      },
    };
  }
  return {
    revision,
    data: {
      custom,
      accounts,
      goals,
      entries: entries.map(({ booked, destination, ...e }) => ({
        ...e,
        to: destination ?? undefined,
        at: new Date(booked + 'T00:00:00').getTime(),
      })),
      budgets: budgets.map(({ ceiling, ...b }) => ({ ...b, limit: ceiling })),
    },
  };
}
async function write(
  expected: number,
  resource: keyof Data,
  payload: object,
  removing = false,
) {
  const { data, error } = await database().rpc('financas_write', {
    expected,
    resource,
    payload,
    removing,
  });
  if (error || data !== expected + 1)
    throw Error(error?.message === 'revision_conflict' ? 'conflict' : 'save');
  return data as number;
}
// Os formulários substituem um registro por vez e preservam as referências dos demais.
export async function persist({ revision, data }: Snapshot, next: Data) {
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
    resource === 'entries' &&
    added.length === 0 &&
    data.entries.length === next.entries.length + 1
  ) {
    const ids = new Set(next.entries.map((x) => x.id));
    const deleted = data.entries.find((x) => !ids.has(x.id));
    if (deleted) return write(revision, resource, { id: deleted.id }, true);
  }
  if (added.length !== 1) throw Error('invalid_change');
  const row = added[0];
  if ('at' in row) {
    const { at, to, ...entry } = row;
    const d = new Date(at);
    const booked = [
      d.getFullYear(),
      String(d.getMonth() + 1).padStart(2, '0'),
      String(d.getDate()).padStart(2, '0'),
    ].join('-');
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
  return write(revision, resource, row);
}
