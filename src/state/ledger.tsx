import {
  createContext,
  useContext,
  useState,
  useRef,
  useEffect,
  type ReactNode,
  type SetStateAction,
} from 'react';
import { Text, Pressable, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { sample, money, balance, type Data } from '../domain/ledger';
import { loadData, persist, type Snapshot } from '../backend/storage';
import { s, color } from '../ui';

function useStore(privateMode: boolean, leave: () => void) {
  const [snapshot, update] = useState<Snapshot>(() => ({
    data: privateMode
      ? { accounts: [], goals: [], entries: [], budgets: [] }
      : sample(),
    revision: 0,
  }));
  const [hidden, hide] = useState(false);
  const [status, setStatus] = useState(privateMode ? 'loading' : 'ready');
  const lock = useRef(false);
  const data = snapshot.data;
  async function refresh() {
    if (!privateMode || lock.current) return;
    lock.current = true;
    setStatus('loading');
    try {
      update(await loadData());
      setStatus('ready');
    } catch {
      setStatus('read');
    } finally {
      lock.current = false;
    }
  }
  useEffect(() => {
    if (privateMode) {
      let active = true;
      loadData()
        .then((value) => {
          if (active) {
            update(value);
            setStatus('ready');
          }
        })
        .catch(() => {
          if (active) setStatus('read');
        });
      return () => {
        active = false;
      };
    }
  }, [privateMode]);
  async function set(action: SetStateAction<Data>) {
    if (lock.current) return;
    const next = typeof action === 'function' ? action(data) : action;
    if (!privateMode) {
      update({ data: next, revision: 0 });
      return;
    }
    lock.current = true;
    setStatus('saving');
    try {
      const revision = await persist(snapshot, next);
      update({ revision, data: next });
      setStatus('ready');
    } catch (e) {
      setStatus(
        e instanceof Error && e.message === 'conflict' ? 'conflict' : 'failed',
      );
    } finally {
      lock.current = false;
    }
  }
  const amount = (v: number) => (hidden ? '••••' : money(v));
  const total = data.accounts.reduce((v, a) => v + balance(a, data.entries), 0);
  const name = (id?: string) =>
    data.accounts.find((a) => a.id === id)?.name ?? '';
  return {
    ...data,
    set,
    hidden,
    hide,
    amount,
    total,
    name,
    privateMode,
    leave,
    refresh,
    status,
  };
}
const Context = createContext<ReturnType<typeof useStore> | null>(null);
export function LedgerProvider({
  children,
  privateMode,
  leave,
}: {
  children: ReactNode;
  privateMode: boolean;
  leave: () => void;
}) {
  const store = useStore(privateMode, leave);
  const { status } = store;
  const busy = status === 'loading' || status === 'saving';
  if (status !== 'ready' && status !== 'saving')
    return (
      <SafeAreaView style={s.page}>
        <View style={s.wrap}>
          <Text style={s.title}>
            {busy
              ? 'Carregando seus dados…'
              : status === 'conflict'
                ? 'Dados atualizados em outro dispositivo'
                : status === 'read'
                  ? 'Não foi possível carregar os dados'
                  : 'Gravação não confirmada'}
          </Text>
          {!busy && (
            <>
              <Text style={s.muted}>
                Confira a conexão e recarregue a versão do servidor. Verifique
                os lançamentos antes de repetir uma alteração.
              </Text>
              <Pressable
                accessibilityRole="button"
                style={s.action}
                onPress={store.refresh}
              >
                <Text style={{ color: 'white' }}>Recarregar</Text>
              </Pressable>
              <Pressable accessibilityRole="button" onPress={leave}>
                <Text style={s.body}>Sair da conta</Text>
              </Pressable>
            </>
          )}
        </View>
      </SafeAreaView>
    );
  return (
    <Context.Provider value={store}>
      {children}
      {status === 'saving' && (
        <View
          style={{
            position: 'absolute',
            inset: 0,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: '#FFFFFFBA',
          }}
        >
          <Text style={[s.badge, { color: color.dark }]}>Salvando…</Text>
        </View>
      )}
    </Context.Provider>
  );
}
export function useLedger() {
  const ledger = useContext(Context);
  if (!ledger) throw new Error('LedgerProvider ausente');
  return ledger;
}
