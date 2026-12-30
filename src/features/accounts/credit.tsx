import { useState } from 'react';
import { Text, View } from 'react-native';
import { useTheme } from '@/state/theme';
import { Action } from '@/components/ui';
import {
  Choices,
  Card,
  AccountPicker,
  LinkText,
  Input,
  ErrorText,
} from '@/components/shared';
import {
  advancePreview,
  paymentError,
  settle,
  seriesId,
  outstanding,
  type Entry,
  available,
  calendarDay,
  parseCents,
  dateText,
  localTime,
} from '@/domain/ledger';
import { useLedger } from '@/state/ledger';
export function CreditPanel() {
  const { s } = useTheme();

  const { cards = [], accounts, entries, set, amount } = useLedger();
  const [open, show] = useState(false),
    [name, label] = useState(''),
    [brand, network] = useState(''),
    [limit, change] = useState(''),
    [end, close] = useState(''),
    [day, dueDay] = useState(''),
    [account, pick] = useState(''),
    [error, warn] = useState('');

  const source =
    accounts.find((a) => !a.archived && a.id === account)?.id ||
    accounts.find((a) => !a.archived)!.id;
  async function save() {
    const ceiling = parseCents(limit),
      closing = Number(end),
      due = Number(day);
    if (
      !name.trim() ||
      !brand.trim() ||
      !ceiling ||
      cards.some((c) => c.name === name.trim()) ||
      ![closing, due].every((d) => Number.isInteger(d) && d >= 1 && d <= 31)
    )
      return warn('Confira o nome único, bandeira, limite e dias de 1 a 31.');
    if (
      await set((d) => ({
        ...d,
        cards: [
          ...cards,
          {
            id: String(Date.now()),
            account: source,
            name: name.trim(),
            brand: brand.trim(),
            ceiling,
            closing,
            due,
          },
        ],
      }))
    ) {
      show(false);
      label('');
      network('');
      change('');
      close('');
      dueDay('');
      warn('');
    }
  }
  return (
    <>
      <LinkText
        label={open ? 'Cancelar cartão' : 'Novo cartão de crédito'}
        press={() => show(!open)}
      />
      {open && (
        <Card>
          <Input label="Nome do cartão" value={name} change={label} />
          <Input label="Bandeira" value={brand} change={network} />
          <Input label="Limite (R$)" number value={limit} change={change} />
          <Input label="Dia de fechamento" number value={end} change={close} />
          <Input label="Dia de vencimento" number value={day} change={dueDay} />
          <Text style={s.label}>Conta de pagamento</Text>
          <AccountPicker id={source} change={pick} />
          <ErrorText text={error} />
          <Action label="Salvar cartão" press={save} />
        </Card>
      )}
      {cards.map((c) => {
        const purchases = entries.filter((e) => e.card === c.id);
        return (
          <Card key={c.id}>
            <Text style={s.title}>
              {c.name} · {c.brand}
            </Text>
            <Text style={s.body}>
              {amount(available(c, entries))} disponíveis de {amount(c.ceiling)}
            </Text>
            <Text style={s.muted}>
              {accounts.find((a) => a.id === c.account)?.name} · Fecha dia{' '}
              {c.closing} · Vence dia {c.due}
            </Text>
            {[...new Set(purchases.map((e) => e.bill!))].sort().map((bill) => {
              return (
                <Invoice
                  key={bill}
                  group={purchases.filter((e) => e.bill === bill)}
                />
              );
            })}
          </Card>
        );
      })}
    </>
  );
}

function Invoice({ group }: { group: Entry[] }) {
  const { entries, set, amount, privateMode, labels } = useLedger(),
    { s } = useTheme();
  const [mode, choose] = useState(''),
    [value, type] = useState(''),
    [discount, reduce] = useState(''),
    [error, warn] = useState(''),
    [selected, select] = useState<string[]>([]);
  const [today] = useState(() => calendarDay(Date.now()));
  const first = group[0],
    due = group.reduce((n, e) => n + outstanding(e), 0);
  const closed = group.some((e) => e.closed);
  const advanced = !privateMode || !!labels;
  const future = entries.filter(
    (e) =>
      e.card === first.card &&
      e.series === 'Parcelado' &&
      e.pending &&
      e.bill! > today &&
      group.some((g) => seriesId(g) === seriesId(e)),
  );
  const targets =
    mode === 'Antecipar'
      ? future.filter((e) => selected.includes(e.id))
      : group;
  const total = targets.reduce((n, e) => n + outstanding(e), 0);
  const advance = advancePreview(total, discount);
  function reset() {
    choose('');
    warn('');
    type('');
    reduce('');
    select([]);
  }
  async function apply() {
    const day = calendarDay(new Date().getTime());
    const credit =
      mode === 'Antecipar'
        ? advance.credit
        : mode === 'Estorno'
          ? parseCents(value)
          : 0;
    const cash =
      mode === 'Estorno'
        ? 0
        : mode === 'Pagar'
          ? parseCents(value)
          : mode === 'Antecipar'
            ? advance.cash
            : total;
    const validation = paymentError(mode, total, cash, credit, amount);
    if (validation || cash === null || credit === null) return warn(validation);
    const next = advanced
      ? settle(entries, targets, cash, credit, day)
      : entries.map((e) =>
          group.includes(e) ? { ...e, pending: false, paid: day } : e,
        );
    if (await set((d) => ({ ...d, entries: next }))) reset();
  }
  return (
    <View style={[s.line, { gap: 10, paddingTop: 14 }]}>
      <Text style={s.body}>
        {dateText(localTime(first.bill!))} ·{' '}
        {due ? (closed ? 'Fechada' : 'Aberta') : 'Quitada'}
      </Text>
      <Text style={s.amount}>{amount(due)} em aberto</Text>
      {group.map((e) => (
        <View key={e.id}>
          <Text style={s.muted}>
            {e.title} {e.part} · {amount(e.cents)}
          </Text>
          {e.payments?.map((p, i) => (
            <Text key={i} style={s.muted}>
              {dateText(localTime(p.day))} · Pago {amount(p.cash)} · Crédito{' '}
              {amount(p.credit)}
            </Text>
          ))}
          {e.paid && !e.payments?.length && (
            <Text style={s.muted}>Paga em {dateText(localTime(e.paid))}</Text>
          )}
        </View>
      ))}
      {!!due && (!closed || !group.some((e) => e.payments?.length)) && (
        <LinkText
          label={closed ? 'Reabrir fatura' : 'Fechar fatura'}
          press={() =>
            set((d) => ({
              ...d,
              entries: d.entries.map((e) =>
                group.includes(e) && e.pending ? { ...e, closed: !closed } : e,
              ),
            }))
          }
        />
      )}
      {advanced && (
        <Choices
          items={[
            ...(due ? ['Pagar', 'Estorno'] : []),
            ...(future.length ? ['Antecipar'] : []),
          ]}
          value={mode}
          change={(v) => {
            reset();
            choose(v);
          }}
        />
      )}
      {!mode && closed && !!due && (
        <LinkText
          label="Registrar pagamento hoje"
          press={() => choose('Integral')}
        />
      )}
      {!!mode && (
        <>
          {mode === 'Antecipar' ? (
            <>
              <Text style={s.label}>Parcelas para quitar hoje</Text>
              {future.map((e) => (
                <LinkText
                  key={e.id}
                  label={
                    (selected.includes(e.id) ? '✓ ' : '○ ') +
                    e.title +
                    ' ' +
                    e.part +
                    ' · ' +
                    amount(outstanding(e))
                  }
                  press={() => {
                    warn('');
                    select(
                      selected.includes(e.id)
                        ? selected.filter((i) => i !== e.id)
                        : [...selected, e.id],
                    );
                  }}
                />
              ))}
              <Input
                number
                label="Desconto obtido (R$)"
                value={discount}
                change={(v) => {
                  warn('');
                  reduce(v);
                }}
              />
              <Text style={s.muted}>Em branco, o desconto é R$ 0,00.</Text>
              <Text style={s.body}>
                Débito hoje ·{' '}
                {advance.cash === null ? '—' : amount(advance.cash)}
              </Text>
            </>
          ) : (
            mode !== 'Integral' && (
              <Input
                number
                label={
                  mode === 'Estorno'
                    ? 'Crédito na fatura (R$)'
                    : 'Pagamento parcial ou total (R$)'
                }
                value={value}
                change={(v) => {
                  warn('');
                  type(v);
                }}
              />
            )
          )}
          {mode !== 'Integral' && (
            <Text style={s.muted}>
              {mode === 'Antecipar' ? 'Desconto máximo' : 'Valor máximo'} ·{' '}
              {amount(total)}
            </Text>
          )}
          <ErrorText text={error} />
          <Action label={'Confirmar · ' + mode} press={apply} />
          <LinkText label="Cancelar" press={reset} />
        </>
      )}
    </View>
  );
}
