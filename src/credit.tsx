import { useState } from 'react';
import { Text, View } from 'react-native';
import { useTheme } from './theme';
import { Action } from './ui';
import { Card, AccountPicker, LinkText, Input, ErrorText } from './shared';
import {
  available,
  calendarDay,
  parseCents,
  dateText,
  localTime,
} from './domain/ledger';
import { useLedger } from './state/ledger';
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
  const [confirmation, confirm] = useState('');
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
              const group = purchases.filter((e) => e.bill === bill),
                first = group[0];
              const update = (closed: boolean, pay = false) =>
                set((d) => ({
                  ...d,
                  entries: d.entries.map((e) =>
                    group.includes(e)
                      ? {
                          ...e,
                          closed,
                          paid: pay ? calendarDay(Date.now()) : undefined,
                          pending: !pay,
                        }
                      : e,
                  ),
                }));
              return (
                <View key={bill} style={[s.line, { gap: 8, paddingTop: 12 }]}>
                  <Text style={s.body}>
                    {dateText(localTime(bill))} ·{' '}
                    {amount(group.reduce((n, e) => n + e.cents, 0))}
                  </Text>
                  <Text style={s.muted}>
                    {group
                      .map((e) => e.title + ' ' + (e.part || ''))
                      .join(' · ')}
                  </Text>
                  {first.paid ? (
                    <Text style={s.muted}>
                      Paga em {dateText(localTime(first.paid))}
                    </Text>
                  ) : (
                    <>
                      <LinkText
                        label={
                          first.closed ? 'Reabrir fatura' : 'Fechar fatura'
                        }
                        press={() => update(!first.closed)}
                      />
                      {first.closed && (
                        <Action
                          label={
                            confirmation === c.id + bill
                              ? 'Confirmar pagamento integral'
                              : 'Registrar pagamento hoje'
                          }
                          press={() => {
                            if (confirmation !== c.id + bill)
                              return confirm(c.id + bill);
                            confirm('');
                            return update(true, true);
                          }}
                        />
                      )}
                    </>
                  )}
                </View>
              );
            })}
          </Card>
        );
      })}
    </>
  );
}
