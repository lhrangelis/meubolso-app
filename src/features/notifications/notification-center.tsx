import { useEffect, useMemo, useState } from 'react';
import { AppState, Modal, Platform, Pressable, ScrollView, Switch, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { Alerts, enableDeviceNotices, notifyDevice } from './alerts';
import { bankLabels, financeLabels, financialEvents, type EventItem, type Topic } from '@/domain/notifications';
import { parseCents } from '@/domain/ledger';
import { useNoticeSettings } from './notice-settings';
import { describe, useBankNotices } from '@/features/open-finance/pluggy-alerts';
import { useLedger } from '@/state/ledger';
import { Card, ErrorText, Input, LinkText } from '@/components/shared';
import { useTheme } from '@/state/theme';
import { Icon } from '@/components/ui';

const labels = { ...financeLabels, ...bankLabels };
const decimal = (value: number | null) => value === null ? '' : (value / 100).toFixed(2).replace('.', ',');

export function NotificationCenter() {
  const { owner, hidden, locked, name, total, entries, goals, budgets, privateMode,
    refresh, refreshing, queued, status } = useLedger();
  const { s, color } = useTheme();
  const { settings, save, ready, error } = useNoticeSettings(owner);
  const bank = useBankNotices(settings.muted);
  const [open, show] = useState(false);
  const [config, configure] = useState(false);
  const { notices } = useLocalSearchParams<{ notices?: string }>();
  const fromBank = notices === 'bank' && privateMode;
  const [filtered, filter] = useState(false);
  const bankOnly = bank.linked && (filtered || fromBank);
  function close() {
    show(false);
    if (fromBank) router.setParams({ notices: undefined });
  }
  const [limit, more] = useState(12);
  const [minimum, edit] = useState('');
  const [warning, warn] = useState('');
  const [now, tick] = useState(Date.now);
  useEffect(() => {
    const listener = AppState.addEventListener('change', state => {
      if (state === 'active') tick(Date.now());
    });
    const timer = setInterval(() => tick(Date.now()), 60000);
    return () => { listener.remove(); clearInterval(timer); };
  }, []);
  const events = useMemo(() => financialEvents({ entries, goals, budgets }, total, settings.minimum,
    now), [entries, goals, budgets, total, settings.minimum, now]);
  const visible = events.filter(e => !settings.muted.includes(e.kind));
  const unread = new Set(visible.filter(e => !settings.read.includes(e.id)).map(e => e.id));
  const items: EventItem[] = [...visible];
  for (const n of bank.notices) {
    const id = 'bank:' + n.id;
    if (bank.unread.includes(n)) unread.add(id);
    items.push({ id, kind: n.kind, at: Date.parse(n.created_at),
      detail: (name(n.account) || 'Conta vinculada') + ' · ' +
        (bank.superseded(n) ? 'Resolvido em uma sincronização posterior.' : describe(n)) });
  }
  items.sort((a,b) => Number(unread.has(b.id)) - Number(unread.has(a.id)) || b.at-a.at);
  const count = ready && !hidden && !locked ? unread.size : 0;
  const feed = bankOnly ? items.filter(item => item.id.startsWith('bank:')) : items;
  const pending = feed.filter(item => unread.has(item.id));
  useEffect(() => {
    if (!ready || locked || hidden || !settings.device || !privateMode) return;
    const known = new Set(settings.known);
    const fresh = events.filter(e => !known.has(e.id) && !settings.muted.includes(e.kind));
    if (events.length === known.size && events.every(e => known.has(e.id))) return;
    save({ known: events.map(e => e.id) });
    if (fresh.length) void notifyDevice(owner, fresh.length === 1 ? labels[fresh[0].kind] :
      fresh.length + ' novos avisos financeiros').catch(() => warn('Confira a permissão de notificações do celular.'));
  }, [events, ready, locked, hidden, settings, privateMode, owner, save]);

  function mark(ids: string[]) {
    const selected = new Set(ids);
    const bankIds = bank.unread.filter(n => selected.has('bank:' + n.id)).map(n => n.id);
    if (bankIds.length) void bank.load(bankIds, true);
    save({ read: events.filter(e => selected.has(e.id) || settings.read.includes(e.id)).map(e => e.id) });
  }
  function topics(group: Partial<Record<Topic, string>>) {
    return (Object.keys(group) as Topic[]).map(kind => {
      const on = !settings.muted.includes(kind);
      return <View key={kind} style={{ gap: 8 }}>
        <View style={s.row}>
          <Text style={[s.body, { flex: 1 }]}>{labels[kind]}</Text>
          <Switch accessibilityLabel={labels[kind]} value={on} trackColor={{ true: color.brand }}
            onValueChange={value => save({ muted: value ? settings.muted.filter(k => k !== kind) : [...settings.muted, kind] })} />
        </View>
        {kind === 'low' && on && <View style={{ gap: 6 }}>
          <Input label="Avisar se o saldo total ficar abaixo de (R$)" number value={minimum} change={edit} />
          <Text style={s.muted}>{settings.minimum === null ? 'Defina um valor para receber o aviso.' :
            'Limite salvo de R$ ' + decimal(settings.minimum)}</Text>
          {!!minimum && parseCents(minimum, true) === null && <ErrorText text="Informe um valor válido, como 100,00." />}
          <LinkText label="Salvar limite" disabled={parseCents(minimum, true) === null || decimal(settings.minimum) === minimum}
            press={() => { const value = parseCents(minimum,true); save({ minimum: value }); edit(decimal(value)); }} />
        </View>}
      </View>;
    });
  }
  return <>
    <Pressable accessibilityRole="button" accessibilityLabel={'Notificações, ' + count + ' não lidas'}
      style={[s.square,{ width:44, height:44, borderRadius:22, backgroundColor:color.paper, borderWidth:1, borderColor:color.line }]}
      onPress={() => { configure(false); filter(false); more(12); tick(Date.now()); show(true); void bank.load(); }}>
      <Icon name="bell" tint={color.dark} size={22} />
      {count > 0 && <Text style={{ position:'absolute', top:-4, right:-5, overflow:'hidden', borderRadius:10,
        paddingHorizontal:5, minWidth:19, textAlign:'center', lineHeight:19, fontSize:11, fontWeight:'700',
        color:color.onBrand, backgroundColor:color.brand }}>{count > 99 ? '99+' : count}</Text>}
    </Pressable>
    <Modal visible={(open || fromBank) && !locked} animationType="slide" onRequestClose={close}>
      <SafeAreaView style={s.page}>
        <View style={[s.wrap, { paddingBottom: 12, paddingTop: 14, gap: 12 }]}>
          <View style={s.spread}>
            <Text style={s.title}>Notificações</Text>
            <LinkText label="Fechar" press={close} />
          </View>
          <View style={[s.row, { gap:4, backgroundColor:color.paper, padding:4, borderRadius:14 }]}>
            {['Avisos' + (count ? ' (' + count + ')' : ''), 'Preferências'].map((label,i) =>
              <Pressable key={i} accessibilityRole="tab" accessibilityState={{ selected: config === !!i }}
                onPress={() => { edit(decimal(settings.minimum)); configure(!!i); }}
                style={{ flex:1, alignItems:'center', paddingVertical:12, borderRadius:11,
                  backgroundColor:config === !!i ? color.mint : color.paper }}>
                <Text style={[s.label, { color:config === !!i ? color.dark : color.soft }]}>{label}</Text>
              </Pressable>)}
          </View>
          <ErrorText text={error || warning} />
        </View>
        <ScrollView key={String(config)} contentContainerStyle={s.wrap} keyboardShouldPersistTaps="handled">
          {hidden ? <Text style={s.muted}>Mostre os valores na tela inicial para consultar seus avisos.</Text>
          : !ready ? <Text style={s.muted}>Carregando preferências…</Text>
          : config ? <>
            <Text style={s.muted}>Suas escolhas ficam salvas neste dispositivo. Os avisos são atualizados quando o MeuBolso recebe os dados.</Text>
            <Card><Text style={s.title}>Finanças</Text>{topics(financeLabels)}
              {Platform.OS !== 'web' && privateMode && <View style={s.row}>
                <Text style={[s.body,{flex:1}]}>Mostrar novos avisos financeiros também no celular</Text>
                <Switch accessibilityLabel="Avisos financeiros no celular" value={settings.device}
                  onValueChange={async value => {
                    warn('');
                    if (value && !await enableDeviceNotices().catch(() => false)) {
                      warn('Use o app instalado e permita notificações nas configurações do celular.'); return;
                    }
                    save({ device: value, known: events.map(e => e.id) });
                  }} />
              </View>}
            </Card>
            {privateMode && <Card><Text style={s.title}>Open Finance</Text>
              <Text style={s.muted}>Escolha os avisos exibidos na central. Desativar avisos não interrompe a sincronização.</Text>
              {topics(bankLabels)}</Card>}
            {Platform.OS !== 'web' && privateMode && <>
              <Text style={s.title}>Lembretes agendados</Text>
              <Alerts />
            </>}
          </> : <>
            {bank.linked && <View style={s.spread}>
              <Pressable accessibilityRole="button" accessibilityState={{ selected: bankOnly }}
                style={[s.row, { padding: 12, borderRadius: 22, backgroundColor: bankOnly ? color.mint : color.paper }]}
                onPress={() => {
                  if (fromBank) { show(true); router.setParams({ notices: undefined }); }
                  filter(!bankOnly); more(12);
                }}>
                <Icon name={bankOnly ? 'left' : 'bank'} tint={color.dark} size={18} />
                <Text style={s.label}>{bankOnly ? 'Todos os avisos' : 'Open Finance' +
                  (bank.unread.length ? ' (' + bank.unread.length + ')' : '')}</Text>
              </Pressable>
              {bankOnly && <LinkText label={bank.busy ? 'Atualizando…' : 'Atualizar avisos'}
                disabled={bank.busy} press={() => void bank.load([],true)} />}
            </View>}
            {bankOnly && <View style={s.spread}>
              <Text style={s.body}>Open Finance</Text>
              <LinkText label={refreshing ? 'Atualizando…' : 'Atualizar saldos e extrato'}
                disabled={refreshing || !!queued || status !== 'ready'} press={() => void refresh()} />
            </View>}
            {bank.failed && <LinkText label="Tentar atualizar avisos bancários" press={() => void bank.load([],true)} />}
            {pending.length > 0 && <LinkText label={bankOnly ? 'Marcar avisos bancários como lidos' : 'Marcar todos como lidos'}
              disabled={bank.busy} press={() => mark(pending.map(item => item.id))} />}
            {!feed.length && <Card><Text style={s.body}>Nenhum aviso por enquanto</Text>
              <Text style={s.muted}>Escolha o que acompanhar em Preferências.</Text></Card>}
            {feed.slice(0,limit).map(item => <Card key={item.id}>
              {item.id.startsWith('bank:') && <Text style={s.muted}>Open Finance</Text>}
              <View style={s.row}>
                <Icon name={item.id.startsWith('bank:') ? 'bank' : item.kind === 'goal' ? 'target' : item.kind === 'pix' ? 'in' : item.kind === 'expense' ? 'out' : 'chart'} tint={color.dark} />
                <Text style={[s.body,{flex:1}]}>{labels[item.kind]}</Text>
                {unread.has(item.id) && <Text style={s.badge}>Novo</Text>}
              </View>
              <Text style={s.muted}>{item.detail}</Text>
              <View style={s.spread}>
                <Text style={s.muted}>{['near','full','goal','low'].includes(item.kind) ? 'Situação atual' :
                  new Date(item.at).toLocaleDateString('pt-BR')}</Text>
                {unread.has(item.id) && <LinkText label="Marcar como lido" disabled={bank.busy} press={() => mark([item.id])} />}
              </View>
            </Card>)}
            {feed.length > limit && <LinkText label="Ver mais avisos" press={() => more(limit + 12)} />}
          </>}
        </ScrollView>
      </SafeAreaView>
    </Modal>
  </>;
}
