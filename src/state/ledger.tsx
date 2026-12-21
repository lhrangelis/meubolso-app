import { createContext, useContext, useState, type ReactNode } from 'react';
import { sample, money, balance, type Data } from '../domain/ledger';

function useStore() {
  const [data, set] = useState<Data>(() => sample());
  const [hidden, hide] = useState(false);
  const amount = (v: number) => (hidden ? '••••' : money(v));
  const total = data.accounts.reduce((v, a) => v + balance(a, data.entries), 0);
  const name = (id?: string) =>
    data.accounts.find((a) => a.id === id)?.name ?? '';
  return { ...data, set, hidden, hide, amount, total, name };
}
const Context = createContext<ReturnType<typeof useStore> | null>(null);
export function LedgerProvider({ children }: { children: ReactNode }) {
  const store = useStore();
  return <Context.Provider value={store}>{children}</Context.Provider>;
}
export function useLedger() {
  const ledger = useContext(Context);
  if (!ledger) throw new Error('LedgerProvider ausente');
  return ledger;
}
