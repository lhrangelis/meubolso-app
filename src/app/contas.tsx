import { useState } from 'react';
import { Text, View } from 'react-native';
import { Page, Card, Input, LinkText, ErrorText, goStatement } from '../shared';
import { Action, Icon, s, color } from '../ui';
import {
  balance,
  decimal,
  parseOpening,
  calendarDay,
  dateText,
  formatDateInput,
  parseDate,
  current,
  type Account,
} from '../domain/ledger';
import { useLedger } from '../state/ledger';
export default function Accounts() {
  const { entries, accounts, amount, total, hidden, set } = useLedger();
  const [id, edit] = useState<string | null>(null);
  const [date, day] = useState(''),
    [confirm, ask] = useState(false);
  const [name, label] = useState(''),
    [value, change] = useState(''),
    [error, warn] = useState('');
  function start(a?: Account) {
    edit(a?.id ?? '');
    ask(false);
    day(
      a
        ? a.opened
          ? dateText(new Date(a.opened + 'T00:00:00').getTime())
          : ''
        : dateText(Date.now()),
    );
    label(a?.name ?? '');
    change(a ? decimal(a.opening) : '0,00');
    warn('');
  }
  async function save() {
    const opening = parseOpening(value);
    if (opening === null) return warn('Confira o saldo inicial. Ex. -125,90.');
    const at = parseDate(date);
    if (at === null) return warn('Informe uma data válida até hoje.');
    if (
      id &&
      entries.some((e) => (e.account === id || e.to === id) && e.at < at)
    )
      return warn(
        'A referência deve ser anterior ou igual ao primeiro lançamento da conta.',
      );
    const key = name.trim().toLowerCase();
    if (
      !key ||
      key === 'todas as contas' ||
      accounts.some((a) => a.name.toLowerCase() === key && a.id !== id)
    )
      return warn('Escolha um nome único para a conta.');
    const item = {
      id: id || String(Date.now()),
      name: name.trim(),
      opening,
      opened: calendarDay(at),
    };
    if (
      !(await set((d) => ({
        ...d,
        accounts: id
          ? d.accounts.map((a) => (a.id === id ? item : a))
          : [...d.accounts, item],
      })))
    )
      return;
    edit(null);
  }
  return (
    <Page title="Contas" allowRefresh={id === null}>
      {id !== null ? (
        <Card>
          <Text style={s.title}>{id ? 'Editar conta' : 'Nova conta'}</Text>
          <Input
            label="Nome da conta"
            value={name}
            change={label}
            placeholder="Ex. Carteira"
          />
          <Input label="Saldo inicial (R$)" value={value} change={change} />
          <Input
            label="Data de referência (DD/MM/AAAA)"
            value={date}
            change={(v) => day(formatDateInput(v))}
            placeholder="DD/MM/AAAA"
          />
          <Text style={s.muted}>
            Use o saldo no início desse dia, antes dos lançamentos. Para saldo
            negativo, digite o sinal de menos.
          </Text>
          <ErrorText text={error} />
          <Action label="Salvar conta" press={save} />
          <LinkText label="Cancelar" press={() => edit(null)} />
          {!!id &&
            accounts.length > 1 &&
            accounts.find((a) => a.id === id)?.opening === 0 &&
            !entries.some((e) => e.account === id || e.to === id) && (
              <LinkText
                danger
                label={
                  confirm
                    ? 'Confirmar exclusão da conta vazia'
                    : 'Excluir conta vazia'
                }
                press={async () => {
                  if (!confirm) return ask(true);
                  if (
                    await set((d) => ({
                      ...d,
                      accounts: d.accounts.filter((a) => a.id !== id),
                    }))
                  )
                    edit(null);
                }}
              />
            )}
        </Card>
      ) : (
        <>
          <Card>
            <Text style={s.muted}>Saldo consolidado</Text>
            <Text style={[s.amount, { fontSize: 30 }]}>{amount(total)}</Text>
          </Card>
          {hidden && (
            <Text style={s.muted}>
              Mostre os valores no Início para editar uma conta.
            </Text>
          )}
          <Action plus label="Nova conta" press={() => start()} />
          {accounts.map((a) => (
            <Card key={a.id}>
              <View style={s.spread}>
                <View style={[s.row, { flexShrink: 1 }]}>
                  <View style={s.square}>
                    <Icon name="bank" tint={color.dark} />
                  </View>
                  <Text style={[s.body, { flexShrink: 1 }]}>{a.name}</Text>
                </View>
                <Text style={s.amount}>{amount(balance(a, entries))}</Text>
              </View>
              <View style={[s.spread, s.line, { paddingTop: 10 }]}>
                <LinkText
                  label="Ver extrato"
                  press={() => goStatement(current(), a.id)}
                />
                {!hidden && (
                  <LinkText
                    label={a.opened ? 'Editar conta' : 'Definir referência'}
                    press={() => start(a)}
                  />
                )}
              </View>
            </Card>
          ))}
          <Text style={s.muted}>
            Contas manuais. Os saldos incluem as transferências entre elas.
          </Text>
        </>
      )}
    </Page>
  );
}
