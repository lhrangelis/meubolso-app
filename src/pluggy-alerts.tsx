import { useCallback, useRef, useState } from 'react';
import { AppState, Pressable, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { client } from './backend/client';
import { Card, LinkText } from './shared';
import { useLedger } from './state/ledger';
import { useTheme } from './theme';
import { Icon } from './ui';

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

function describe(n: Notice) {
  if (n.kind === 'manual' || n.kind === 'imported') {
    const origin = n.kind === 'manual' ? 'Importação confirmada' : 'Sincronização automática';
    return origin + ' · ' + (n.quantity === 1 ? '1 lançamento' : n.quantity + ' lançamentos');
  }
  return guidance[n.kind];
}

export function BankAlerts({ summary = false }: { summary?: boolean }) {
  const { owner, locked, accounts, name, revision, refresh, refreshing, queued, status } = useLedger();
  const { s, color } = useTheme();
  const [notices, setNotices] = useState<Notice[]>([]);
  const [expanded, toggle] = useState(false);
  const [limit, show] = useState(5);
  const [failed, setFailed] = useState(false);
  const [busy, wait] = useState(false);
  const request = useRef(0);
  const loading = useRef(false);
  const linked = accounts.some(a => a.synced);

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
    if (locked || !linked) return;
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

  if (!linked || locked) return null;
  const unread = notices.filter(n => !n.seen);
  if (summary && !unread.length) return null;
  const count = unread.length === 1 ? '1 novo' : unread.length + ' novos';
  return (
    <Card>
      <Pressable accessibilityRole="button" accessibilityState={summary ? {} : { expanded }}
        style={({ pressed }) => [s.row, { minHeight: 44, opacity: pressed ? 0.7 : 1 }]}
        onPress={() => {
          if (summary) return router.push('/contas');
          if (!expanded) void load();
          show(5);
          toggle(!expanded);
        }}>
        <View style={s.square}><Icon name="bell" tint={color.dark} /></View>
        <View style={{ flex: 1, gap: 3 }}>
          <Text style={s.body}>Avisos do Open Finance</Text>
          <Text style={[s.muted, unread.length > 0 && { color: color.dark }]}>
            {failed ? 'Atualização indisponível' : unread.length ? count : 'Nenhum aviso novo'}
          </Text>
        </View>
        <View style={{ transform: [{ rotate: expanded ? '90deg' : '0deg' }] }}><Icon name="right" size={17} /></View>
      </Pressable>
      {expanded && (
        <>
          <View style={s.spread}>
            <LinkText label={busy ? 'Atualizando…' : 'Atualizar avisos'} disabled={busy} press={() => void load([], true)} />
            {!!unread.length && <LinkText label="Marcar todos como lidos" disabled={busy}
              press={() => void load(unread.map(n => n.id), true)} />}
          </View>
          {failed && <Text style={s.muted}>Não foi possível confirmar os avisos. Confira a conexão.</Text>}
          {!notices.length && !failed && <Text style={s.muted}>
            Aqui aparecem importações, revisões, falhas e avisos de autorização. Consultas sem novidades ficam no histórico de sincronização.
          </Text>}
          {notices.slice(0, limit).map(n => (
            <View key={n.id} style={[s.line, { gap: 6, paddingTop: 12 }]}>
              <View style={s.spread}>
                <Text style={s.label}>{name(n.account) || 'Conta vinculada'}</Text>
                {!n.seen && <Text style={s.badge}>Novo</Text>}
              </View>
              <Text style={s.body}>{describe(n)}</Text>
              <Text style={s.muted}>{new Date(n.created_at).toLocaleString('pt-BR')}</Text>
              {!n.seen && <LinkText label="Marcar como lido" disabled={busy} press={() => void load([n.id], true)} />}
            </View>
          ))}
          {notices.length > limit && <LinkText label="Ver mais avisos" press={() => show(limit + 5)} />}
          {!!notices.length && <Text style={s.muted}>Até 30 avisos recentes. Marcar como lido não altera lançamentos.</Text>}
          {notices.some(n => n.kind === 'imported') && (
            <LinkText label={refreshing ? 'Atualizando…' : 'Atualizar saldos e extrato'}
              disabled={refreshing || !!queued || status !== 'ready'} press={() => void refresh()} />
          )}
        </>
      )}
    </Card>
  );
}
