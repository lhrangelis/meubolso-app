import { useEffect, useState } from 'react';
import { AppState, Platform, Switch, Text, View } from 'react-native';
import { router } from 'expo-router';
import { isRunningInExpoGo } from 'expo';
import Constants from 'expo-constants';
import {
  AlertSetupError,
  alertStep,
  financeChannel,
  needsAlertPreview,
  whenActive,
  belongsToOtherAccount,
  preserveAlerts,
  type ExitReason,
} from '@/domain/notificationSetup';
import { AndroidImportance } from 'expo-notifications';
import * as N from 'expo-notifications';
import { randomUUID } from 'expo-crypto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Card, Choices, LinkText } from '@/components/shared';
import { useLedger } from '@/state/ledger';
import { useTheme } from '@/state/theme';
import { client } from '@/backend/client';
import {
  calendarAlerts,
  dateText,
  type AlertKind,
  type Entry,
  type Credit,
} from '@/domain/ledger';
const previewOnly = needsAlertPreview(
  Platform.OS === 'android', isRunningInExpoGo(), Constants.expoVersion, Number(Platform.Version),
);
const projectId = Constants.easConfig?.projectId ?? Constants.expoConfig?.extra?.eas?.projectId ?? process.env.EXPO_PUBLIC_EAS_PROJECT_ID;
const titles = {
  bill: 'Conta vence amanhã',
  due: 'Fatura vence hoje',
  close: 'Fechamento de fatura hoje',
  week: 'Confira seus gastos dos últimos sete dias',
};
type Prefs = { enabled: AlertKind[]; remote: boolean; device: string; bank?: boolean };
const key = (owner: string) => 'alerts.v1.' + owner;
async function read(owner: string): Promise<Prefs | null> {
  const raw = await AsyncStorage.getItem(key(owner));
  return raw ? JSON.parse(raw) : null;
}
let work = Promise.resolve();
function run(task: () => Promise<void>) {
  const result = work.then(task);
  work = result.catch(() => {});
  return result;
}
async function cancel(owner: string) {
  for (const n of await N.getAllScheduledNotificationsAsync())
    if (n.content.data?.owner === owner)
      await N.cancelScheduledNotificationAsync(n.identifier);
}
async function remote(
  device: string,
  items: ReturnType<typeof calendarAlerts>,
  token = '',
  bank = false,
) {
  if (!client) throw Error();
  const { error } = await client.rpc('financas_alert_settings', {
    device_id: device,
    items,
    push_token: token,
    bank_enabled: bank,
  });
  if (error) throw error;
}
async function removeOtherAlerts(owner: string) {
  for (const n of await N.getAllScheduledNotificationsAsync())
    if (belongsToOtherAccount(n.content.data, owner))
      await N.cancelScheduledNotificationAsync(n.identifier);
  for (const n of await N.getPresentedNotificationsAsync())
    if (belongsToOtherAccount(n.request.content.data, owner))
      await N.dismissNotificationAsync(n.request.identifier);
}
export async function stopAlerts(owner: string, reason: ExitReason) {
  await run(async () => {
    const prefs = await read(owner);
    if (preserveAlerts(reason)) return;
    if (prefs) {
      await cancel(owner);
      // Com a conta excluída, o servidor já removeu o cadastro do aparelho.
      if (prefs.remote && reason !== 'deleted') await remote(prefs.device, []);
      await AsyncStorage.removeItem(key(owner));
    }
    for (const n of await N.getPresentedNotificationsAsync())
      if (n.request.content.data?.owner === owner)
        await N.dismissNotificationAsync(n.request.identifier);
  });
  return true;
}
async function update(
  owner: string,
  entries: Entry[],
  cards: Credit[],
  choice?: Prefs,
) {
  const old = await alertStep('preferences', () => read(owner));
  const prefs = choice ?? old;
  if (previewOnly) {
    await cancel(owner);
    for (const n of await N.getPresentedNotificationsAsync())
      if (n.request.content.data?.owner === owner)
        await N.dismissNotificationAsync(n.request.identifier);
    return;
  }
  if (!prefs) return;
  const channelId = financeChannel(
    Platform.OS === 'android',
    Number(Platform.Version),
    isRunningInExpoGo(),
  );
  const enabled = prefs.enabled.length > 0 || (prefs.remote && prefs.bank);
  if (enabled) {
    if (channelId) {
      await alertStep('channel', async () => {
        const channel = await N.setNotificationChannelAsync(channelId, {
          name: 'Finanças',
          importance: AndroidImportance.DEFAULT,
        });
        if (!channel || channel.importance === AndroidImportance.NONE)
          throw Error();
      });
    }
    await alertStep('permission', async () => {
      const permission = choice
        ? await N.requestPermissionsAsync()
        : await N.getPermissionsAsync();
      if (!permission.granted) throw Error();
    });
  }
  const items = calendarAlerts(entries, cards, prefs.enabled);
  if (prefs.remote && enabled) {
    await alertStep('remote', async () => {
      if (!projectId) throw Error();
      const token = (await N.getExpoPushTokenAsync({ projectId })).data;
      await remote(prefs.device, items, token, prefs.bank);
    });
  } else if (old?.remote)
    await alertStep('remote', () => remote(old.device, []));
  await alertStep('schedule', async () => {
    await cancel(owner);
    if (!prefs.remote)
      for (const item of items)
        await N.scheduleNotificationAsync({
          content: {
            title: 'MeuBolso',
            body: titles[item.kind],
            data: { owner, kind: item.kind, entry: item.entry },
          },
          trigger: {
            type: N.SchedulableTriggerInputTypes.DATE,
            date: new Date(item.at),
            ...(channelId ? { channelId } : {}),
          },
        });
  });
  if (choice)
    await alertStep('preferences', () =>
      AsyncStorage.setItem(key(owner), JSON.stringify(prefs)),
    );
}
export async function enableDeviceNotices() {
  if (previewOnly) return false;
  const channelId = financeChannel(Platform.OS === 'android', Number(Platform.Version), isRunningInExpoGo());
  if (channelId) {
    const channel = await N.setNotificationChannelAsync(channelId, {
      name: 'Finanças', importance: AndroidImportance.DEFAULT,
    });
    if (!channel || channel.importance === AndroidImportance.NONE) return false;
  }
  return (await N.requestPermissionsAsync()).granted;
}

export async function notifyDevice(owner: string, title: string) {
  if (previewOnly || !(await N.getPermissionsAsync()).granted) throw Error();
  const channelId = financeChannel(Platform.OS === 'android', Number(Platform.Version), isRunningInExpoGo());
  await N.scheduleNotificationAsync({
    content: { title: 'MeuBolso', body: title, data: { owner, kind: 'center' } },
    trigger: channelId ? { channelId } : null,
  });
}

N.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});
export function Listener() {
  const { owner, locked, entries, cards } = useLedger();
  const response = N.useLastNotificationResponse();
  useEffect(() => {
    if (owner)
      void run(() => removeOtherAlerts(owner)).catch(() => {});
  }, [owner]);
  useEffect(() => {
    if (owner && !locked)
      void run(() => update(owner, entries, cards ?? [])).catch(() => {});
  }, [owner, locked, entries, cards]);
  useEffect(() => {
    if (!owner || locked || !response) return;
    const request = response.notification.request;
    const pending = whenActive(
      () => AppState.currentState === 'active',
      () => {
        const latest = N.getLastNotificationResponse();
        if (latest?.notification.request.identifier !== request.identifier) return;
        const data = request.content.data;
        N.clearLastNotificationResponse();
        if (data?.owner !== owner) return;
        if (data.kind === 'center' || data.kind === 'test') router.dismissTo('/');
        else if (
          data.kind === 'bill' &&
          typeof data.entry === 'string' &&
          entries.some((e) => e.id === data.entry)
        ) {
          router.dismissTo('/');
          router.push({ pathname: '/despesa', params: { id: data.entry } });
        } else if (data.kind === 'week')
          router.push({ pathname: '/dashboard', params: { week: '1' } });
        else if (data.kind === 'bank')
          router.navigate({ pathname: '/', params: { notices: 'bank' } });
        else if (data.kind === 'due' || data.kind === 'close')
          router.push('/contas');
      },
    );
    const sub = AppState.addEventListener('change', pending.change);
    pending.change(AppState.currentState);
    return () => {
      sub.remove();
      pending.cancel();
    };
  }, [response, owner, locked, entries]);
  return null;
}
export function Alerts() {
  const { owner, entries, cards } = useLedger(),
    { s } = useTheme();
  const [prefs, set] = useState<Prefs>(),
    [info, notify] = useState('');
  const [testing, test] = useState(false);
  if (!owner) return null;
  async function sendTest() {
    test(true);
    try {
      const saved = await read(owner);
      if (!saved?.remote || !client) {
        notify('Selecione Remoto, escolha os avisos e salve antes de testar.');
        return;
      }
      const { error } = await client.rpc('financas_push_test', { device_id: saved.device });
      if (error) throw error;
      notify('Teste agendado. Volte à tela inicial do celular e aguarde até dois minutos sem sair da conta.');
    } catch {
      notify('Não foi possível agendar o teste. Salve os alertas e tente novamente.');
    } finally {
      test(false);
    }
  }
  async function configure() {
    try {
      set(
        (previewOnly ? null : await read(owner)) ?? {
          enabled: [],
          remote: false,
          device: randomUUID(),
        },
      );
      notify('');
    } catch {
      notify('Preferências indisponíveis.');
    }
  }
  async function save(choice: Prefs) {
    notify('Agendando…');
    try {
      const next = {
        ...choice,
        remote: choice.remote && (!!choice.enabled.length || !!choice.bank),
        bank: choice.remote && !!choice.bank,
      };
      await run(() => update(owner, entries, cards ?? [], next));
      set(next.remote ? next : undefined);
      notify(
        next.enabled.length || next.bank ? 'Alertas configurados.' : 'Alertas desativados.',
      );
    } catch (error) {
      notify(
        error instanceof AlertSetupError
          ? error.message
          : 'Não foi possível salvar os alertas. Tente novamente.',
      );
    }
  }
  return (
    <Card>
      <LinkText
        label={prefs ? 'Fechar alertas' : 'Configurar alertas'}
        press={() => (prefs ? set(undefined) : configure())}
      />
      {prefs && (
        <>
          {previewOnly && (
            <Text style={s.muted}>
              Prévia no Expo Go. Esta versão pode fechar ao tocar em um aviso.
              Use o APK do MeuBolso para receber notificações.
            </Text>
          )}
          <Text style={s.muted}>
            Às 9h · até 60 próximos avisos, renovados ao abrir o aplicativo.
            Desative todos para desligar.
          </Text>
          {(Object.keys(titles) as AlertKind[]).map((kind) => {
            const on = prefs.enabled.includes(kind);
            return (
              <Toggle
                key={kind}
                label={titles[kind]}
                value={on}
                change={(value) =>
                  set({
                    ...prefs,
                    enabled: value
                      ? [...prefs.enabled, kind]
                      : prefs.enabled.filter((k) => k !== kind),
                  })
                }
              />
            );
          })}
          {!isRunningInExpoGo() && !!projectId && (
            <>
              <Choices
                items={['Local', 'Remoto']}
                value={prefs.remote ? 'Remoto' : 'Local'}
                change={(v) => set({ ...prefs, remote: v === 'Remoto' })}
              />
              {prefs.remote && (
                <>
                  <Toggle label="Avisos do Open Finance" value={!!prefs.bank}
                    change={(bank) => set({ ...prefs, bank })} />
                  <Text style={s.muted}>Receba lembretes e avisos bancários mesmo com o app fechado. O aviso não mostra valores nem instituições. Para interromper, desative e salve ou saia da conta com internet.</Text>
                  <LinkText label={testing ? 'Agendando…' : 'Testar push após salvar'} disabled={testing} press={sendTest} />
                </>
              )}
            </>
          )}
          {previewOnly ? (
            <AlertPreview items={calendarAlerts(entries, cards ?? [], prefs.enabled)} />
          ) : (
            <LinkText label="Salvar alertas" press={() => save(prefs)} />
          )}
        </>
      )}
      {!!info && <Text style={s.muted}>{info}</Text>}
    </Card>
  );
}

function Toggle({ label, value, change }: { label: string; value: boolean; change: (value: boolean) => void }) {
  const { color, s } = useTheme();
  return (
    <View style={s.row}>
      <Text style={[s.body, { flex: 1 }]}>{label}</Text>
      <Switch accessibilityLabel={label} value={value} trackColor={{ true: color.brand }} onValueChange={change} />
    </View>
  );
}

function AlertPreview({ items }: { items: ReturnType<typeof calendarAlerts> }) {
  const { s } = useTheme();
  return (
    <View style={{ gap: 6 }}>
      <Text style={s.body}>Prévia · {items.length} avisos · sem agendamento</Text>
      {items.slice(0, 5).map((item) => (
        <Text key={item.kind + item.at + item.entry} style={s.muted}>
          {dateText(Date.parse(item.at))} · 9h · {titles[item.kind]}
        </Text>
      ))}
    </View>
  );
}
