import { createContext, useContext, useState, type ReactNode } from 'react';
import type { Entry } from '../domain/ledger';

type Ledger = {
  entries: Entry[];
  add: (entry: Entry) => void;
  reset: () => void;
};
const Context = createContext<Ledger | null>(null);

export function LedgerProvider({ children }: { children: ReactNode }) {
  const [entries, setEntries] = useState<Entry[]>([]);
  function add(entry: Entry) {
    setEntries((previous) => [entry, ...previous]);
  }
  return (
    <Context.Provider value={{ entries, add, reset: () => setEntries([]) }}>
      {children}
    </Context.Provider>
  );
}

export function useLedger() {
  const ledger = useContext(Context);
  if (!ledger) throw new Error('LedgerProvider ausente');
  return ledger;
}
