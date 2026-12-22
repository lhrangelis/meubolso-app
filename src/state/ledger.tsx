import {
  createContext,
  useContext,
  useState,
  useRef,
  useEffect,
  type ReactNode,
  type SetStateAction,
} from 'react';
import { Text, Pressable, View, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  categoryNames,
  sample,
  money,
  balance,
  type Data,
} from '../domain/ledger';
import { loadData, persist, type Snapshot } from '../backend/storage';
import { useTheme } from '../theme';

function useStore(privateMode: boolean, leave: () => void) {
  const [snapshot, update] = useState<Snapshot>(() => ({
    data: privateMode
      ? { custom: [], accounts: [], goals: [], entries: [], budgets: [] }
      : sample(),
    revision: 0,
  }));
  const [hidden, hide] = useState(false);
  const [status, setStatus] = useState(privateMode ? 'loading' : 'ready');
  const [refreshing, setRefreshing] = useState(false);
  const [refreshFailed, setRefreshFailed] = useState(false);
  const lock = useRef(false);
  const data = snapshot.data;
  async function refresh() {
    if (!privateMode || lock.current) return;
    lock.current = true;
    const background = status === 'ready';
    setRefreshFailed(false);
    if (background) setRefreshing(true);
    else setStatus('loading');
    try {
      update(await loadData());
      setStatus('ready');
    } catch {
      if (background) setRefreshFailed(true);
      else setStatus('read');
    } finally {
      setRefreshing(false);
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
    if (lock.current) return false;
    const next = typeof action === 'function' ? action(data) : action;
    if (!privateMode) {
      update({ data: next, revision: 0 });
      return true;
    }
    lock.current = true;
    setStatus('saving');
    try {
      const revision = await persist(snapshot, next);
      update({ ...snapshot, revision, data: next });
      setStatus('ready');
      return true;
    } catch (e) {
      setStatus(
        e instanceof Error && e.message === 'migration'
          ? 'migration'
          : e instanceof Error && e.message === 'conflict'
            ? 'conflict'
            : 'failed',
      );
      return false;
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
    legacy: snapshot.legacy,
    revision: snapshot.revision,
    tags:
      data.tags ??
      [...categoryNames, ...data.custom].map(
        (name): import('../domain/ledger').Tag => ({ name, kind: 'Despesa' }),
      ),
    categoryNames: data.tags
      ?.filter((t) => t.kind === 'Despesa' && !t.archived)
      .map((t) => t.name) ?? [...categoryNames, ...data.custom],
    retryForm: () => setStatus('ready'),
    set,
    hidden,
    hide,
    amount,
    total,
    name,
    privateMode,
    leave,
    refresh,
    refreshing,
    refreshFailed,
    status,
  };
}
const Context = createContext<
  (ReturnType<typeof useStore> & { locked: boolean }) | null
>(null);
export function LedgerProvider({
  children,
  locked,
  privateMode,
  leave,
}: {
  children: ReactNode;
  locked: boolean;
  privateMode: boolean;
  leave: () => void;
}) {
  const { s, color } = useTheme();

  const store = useStore(privateMode, leave);
  const { status } = store;
  const busy = status === 'loading' || status === 'saving';
  if (
    status !== 'ready' &&
    status !== 'saving' &&
    status !== 'migration' &&
    status !== 'failed' &&
    status !== 'conflict'
  )
    return (
      <SafeAreaView style={s.page}>
        <View style={s.wrap}>
          {busy && (
            <ActivityIndicator
              color={color.brand}
              accessibilityLabel="Carregando dados"
            />
          )}
          <Text style={s.title}>
            {busy
              ? 'Carregando seus dados…'
              : 'Não foi possível carregar os dados'}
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
                <Text style={{ color: color.onBrand }}>Recarregar</Text>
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
    <Context.Provider value={{ ...store, locked }}>
      {children}
      {(status === 'migration' ||
        status === 'failed' ||
        status === 'conflict') && (
        <View
          style={{
            position: 'absolute',
            inset: 0,
            backgroundColor: color.overlay,
            justifyContent: 'center',
            alignItems: 'center',
            padding: 18,
          }}
        >
          <View style={[s.card, { padding: 20, gap: 15, maxWidth: 440 }]}>
            {status === 'migration' ? (
              <>
                <Text style={s.title}>Atualização do banco necessária</Text>
                <Text style={s.muted}>
                  Essa alteração precisa da quarta migração do Supabase. Nada
                  foi enviado. Você pode testar o recurso na demonstração.
                </Text>
              </>
            ) : status === 'conflict' ? (
              <>
                <Text style={s.title}>
                  Dados alterados em outro dispositivo
                </Text>
                <Text style={s.muted}>
                  O rascunho não foi salvo. Volte para conferir os dados antes
                  de descartá-lo. Para salvar novamente, recarregue a versão
                  atual.
                </Text>
              </>
            ) : (
              <>
                <Text style={s.title}>Gravação não confirmada</Text>
                <Text style={s.muted}>
                  Seu formulário foi preservado. Verifique a conexão. Se o envio
                  anterior tiver sido salvo, a versão do servidor impedirá uma
                  segunda gravação.
                </Text>
              </>
            )}
            <Pressable
              accessibilityRole="button"
              style={s.action}
              onPress={store.retryForm}
            >
              <Text style={{ color: color.onBrand }}>Voltar ao formulário</Text>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={store.refresh}>
              <Text style={s.body}>Descartar e recarregar</Text>
            </Pressable>
          </View>
        </View>
      )}
      {status === 'saving' && (
        <View
          style={{
            position: 'absolute',
            inset: 0,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: color.veil,
          }}
        >
          <Text style={[s.badge, { color: color.dark }]}>Salvando…</Text>
        </View>
      )}
    </Context.Provider>
  );
}
export function useOptionalLedger() {
  return useContext(Context);
}
export function useLedger() {
  const ledger = useContext(Context);
  if (!ledger) throw new Error('LedgerProvider ausente');
  return ledger;
}
