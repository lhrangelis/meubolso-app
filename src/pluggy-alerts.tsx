import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { client } from './backend/client';
import { useLedger } from './state/ledger';

const guidance = {
  review: 'Movimentos para revisar. Confira a conciliação bancária.',
  connection: 'A conexão precisa de atenção. Verifique a autorização em Gerenciar conexão.',
  failed: 'A consulta falhou. O servidor tentará novamente.',
  consent: 'A autorização do Meu Pluggy vence em até 7 dias. Confira como renovar em Gerenciar conexão.',
};
type Notice = {
  id: string;
  account: string;
  created_at: string;
  kind: 'manual' | 'imported' | keyof typeof guidance;
  quantity: number;
  seen: boolean;
};

export function describe(n: Notice) {
  if (n.kind === 'manual' || n.kind === 'imported') {
    const origin = n.kind === 'manual' ? 'Importação confirmada' : 'Sincronização automática';
    return origin + ' · ' + (n.quantity === 1 ? '1 lançamento' : n.quantity + ' lançamentos');
  }
  return guidance[n.kind];
}

export function useBankSync() {
  const { owner, locked, accounts, revision, refreshBankImport, privateMode, hidden } = useLedger();
  const [all, setNotices] = useState<Notice[]>([]);
  const [failed, setFailed] = useState(false);
  const [busy, wait] = useState(false);
  const request = useRef(0);
  const loading = useRef(false);
  const linked = privateMode && !hidden && accounts.some(a => a.synced);
  const refreshImport = useRef(refreshBankImport);
  useEffect(() => {
    refreshImport.current = refreshBankImport;
  }, [refreshBankImport]);

  const load = useCallback(async (ids: string[] = [], manual = false) => {
    if (!client || !owner || locked || !linked || (loading.current && !manual)) return;
    const seq = ++request.current;
    loading.current = true;
    if (manual) wait(true);
    try {
      const { data, error } = await client.rpc('financas_bank_notices', { mark_ids: ids });
      if (error || !Array.isArray(data)) throw Error();
      if (request.current === seq) {
        setNotices(data);
        setFailed(false);
        const latest = data.find((notice: Notice) => notice.kind === 'imported');
        if (latest) void refreshImport.current(latest.id);
      }
    } catch {
      if (request.current === seq) setFailed(true);
    } finally {
      if (request.current === seq) {
        loading.current = false;
        wait(false);
      }
    }
  }, [owner, locked, linked]);

  useFocusEffect(useCallback(() => {
    if (locked || !linked || revision == null) return;
    const update = () => { if (AppState.currentState === 'active') void load(); };
    void load();
    const timer = setInterval(update, 60000);
    const listener = AppState.addEventListener('change', update);
    return () => {
      request.current++;
      loading.current = false;
      clearInterval(timer);
      listener.remove();
    };
  }, [load, locked, linked, revision]));

  return { all: linked && !locked ? all : [], load, busy, failed, linked };
}

export function useBankNotices(muted: string[]) {
  const { all, ...sync } = useBankSync();
  const notices = all.filter(n => !muted.includes(n.kind));
  const superseded = (n: Notice) => n.kind === 'review' && all.some(
    newer => newer.account === n.account && newer.kind === 'imported' &&
      Date.parse(newer.created_at) > Date.parse(n.created_at),
  );
  const unread = notices.filter(n => !n.seen && !superseded(n));
  return { notices, unread, superseded, ...sync };
}
