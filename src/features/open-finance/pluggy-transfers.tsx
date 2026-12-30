import { useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import { client } from '@/backend/client';
import { dateText, type Entry } from '@/domain/ledger';
import { scopedTransfers, type TransferScope } from '@/domain/reconciliation';
import { Card, Choices, LinkText } from '@/components/shared';
import { useLedger } from '@/state/ledger';
import { useTheme } from '@/state/theme';
import { Action } from '@/components/ui';

type Selection = { outgoing: string; incoming: string; revision: number };

export function PluggyTransfers({ close, scope }: { close: () => void; scope?: TransferScope }) {
  const { s, color } = useTheme();
  const { accounts, entries, revision, amount, refresh, refreshing, refreshFailed, queued, status } = useLedger();
  const [tab, select] = useState('Sugestões');
  const [page, turn] = useState(0);
  const [choice, choose] = useState<Selection>();
  const [busy, wait] = useState(false);
  const [message, notify] = useState('');
  const undo = tab === 'Unidas';
  const groups = useMemo(() => scopedTransfers(entries, accounts, scope), [entries, accounts, scope]);
  const joined = useMemo(() => entries.filter(e => e.pair), [entries]);
  const total = undo ? joined.length : groups.length;
  const index = Math.max(0, Math.min(page, total - 1));
  const debit = undo ? joined[index] : groups[index]?.debit;
  const credits = undo ? [] : groups[index]?.credits ?? [];
  const name = (id?: string) => accounts.find(a => a.id === id)?.name;
  const blocked = busy || refreshing || !!queued || status !== 'ready' || refreshFailed;
  const stale = choice && (choice.revision !== revision || choice.outgoing !== debit?.id);
  function reset(next: number) {
    turn(next);
    choose(undefined);
    notify('');
  }

  async function save() {
    if (!client || !choice || stale || blocked) return;
    wait(true);
    notify('');
    try {
      const { data, error } = await client.functions.invoke('pluggy-check', {
        body: { action: undo ? 'unpair' : 'pair', ...choice },
      });
      if (error) throw Error();
      if (data?.code !== 'ok') {
        notify(data?.code === 'conflict' ? 'Os dados mudaram. Atualize o MeuBolso antes de continuar.'
          : 'Confira se os lançamentos pertencem a contas pessoais, ativas e sem compartilhamento.');
        return;
      }
      choose(undefined);
      await refresh();
      notify(undo ? 'União desfeita. Os lançamentos originais voltaram ao extrato.'
        : 'Transferência registrada. Os saldos das duas contas foram mantidos.');
    } catch {
      notify('Não foi possível confirmar a operação. Atualize o MeuBolso antes de repetir.');
    } finally {
      wait(false);
    }
  }

  function leg(entry: Entry, incoming: boolean) {
    const paired = incoming && !!entry.pair;
    const id = paired ? entry.pair!.incoming : entry.id;
    return (
      <View style={{ gap: 3 }}>
        <Text style={s.muted}>{incoming ? 'Entrada' : 'Saída'} · {id.startsWith('of:') ? 'Open Finance' : 'Manual'}</Text>
        <Text style={s.body}>{name(paired ? entry.to : entry.account)}</Text>
        <Text style={s.muted}>{paired ? entry.pair!.receivedTitle : entry.title}</Text>
      </View>
    );
  }

  return (
    <Card>
      <Text style={s.title}>Transferências próprias</Text>
      {!busy && !scope && <Choices items={['Sugestões', 'Unidas']} value={tab}
        change={value => { select(value); reset(0); }} />}
      {!undo && <Text style={s.muted}>
        Confira se a saída e a entrada são da mesma transferência. Valor e data iguais também podem ser coincidência.
      </Text>}
      {!!message && <Text accessibilityLiveRegion="polite" style={s.body}>{message}</Text>}
      {(refreshFailed || !!queued || stale) && <Text style={s.muted}>Sincronize os dados do MeuBolso antes de confirmar.</Text>}
      {!debit ? (
        <Text style={s.muted}>{undo ? 'Nenhuma transferência unida.' :
          'Nenhum par encontrado. As duas movimentações precisam estar no extrato de contas diferentes, na mesma data e com o mesmo valor. Uma delas deve vir do Open Finance.'}</Text>
      ) : (
        <>
          <View style={[s.spread, s.line, { paddingTop: 12 }]}>
            <Text style={s.amount}>{amount(debit.cents)}</Text>
            <Text style={s.muted}>{dateText(debit.at)}</Text>
          </View>
          {leg(debit, false)}
          {credits.length > 1 && <Text style={s.badge}>Há {credits.length} entradas possíveis. Confira a descrição de cada uma.</Text>}
          {(undo ? [debit] : credits).map(entry => {
            const incoming = entry.pair?.incoming ?? entry.id;
            const selected = !stale && choice?.incoming === incoming;
            return (
              <View key={incoming} style={{ backgroundColor: selected ? color.mint : color.canvas, gap: 8, borderRadius: 12, padding: 14 }}>
                {leg(entry, true)}
                {selected ? (
                  <>
                    <Text style={s.body}>{undo
                      ? 'A receita e a despesa voltarão aos relatórios com suas categorias originais.'
                      : 'Os dois lançamentos aparecerão como uma transferência. As receitas e despesas diminuirão em ' + amount(debit.cents) + ' cada. Os saldos não mudam.'}</Text>
                    <Action disabled={blocked} label={busy ? 'Salvando…' : undo ? 'Confirmar separação' : 'Confirmar união'} press={save} />
                    {!busy && <LinkText label="Cancelar" press={() => reset(index)} />}
                  </>
                ) : (
                  <LinkText label={undo ? 'Desfazer união' : 'Unir lançamentos'} disabled={blocked}
                    press={() => { notify(''); choose({ outgoing: debit.id, incoming, revision }); }} />
                )}
              </View>
            );
          })}
          {total > 1 && (
            <View style={s.spread}>
              <LinkText label="Anterior" disabled={busy || index === 0} press={() => reset(index - 1)} />
              <Text style={s.muted}>{index + 1} de {total}</Text>
              <LinkText label="Próxima" disabled={busy || index + 1 >= total} press={() => reset(index + 1)} />
            </View>
          )}
        </>
      )}
      <LinkText label={scope ? 'Voltar à conciliação' : 'Voltar ao Open Finance'} disabled={busy} press={close} />
    </Card>
  );
}
