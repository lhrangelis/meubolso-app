export const categoryNames = [
  'Alimentação',
  'Transporte',
  'Compras',
  'Outros',
] as const;
export type Category = (typeof categoryNames)[number];
export type Entry = {
  category: Category;
  id: string;
  title: string;
  cents: number;
  at: number;
};

export const opening = 100_000;

export function parseCents(input: string): number | null {
  const match = /^(\d{1,8})(?:[,.](\d{1,2}))?$/.exec(input.trim());
  if (!match) return null;
  const cents =
    Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0'));
  return cents > 0 ? cents : null;
}

export function totals(entries: readonly Entry[]) {
  const spent = entries.reduce((sum, entry) => sum + entry.cents, 0);
  return { spent, balance: opening - spent };
}

const brl = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
});
export const money = (cents: number) => brl.format(cents / 100);
