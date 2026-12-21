import { useState } from 'react';
import { Text, View } from 'react-native';
import { Page, Card, Input, LinkText, ErrorText, goStatement } from '../shared';
import { Action, Icon, s, color } from '../ui';
import {
  balance,
  decimal,
  parseCents,
  current,
  type Account,
} from '../domain/ledger';
import { useLedger } from '../state/ledger';
export default function Accounts() {
  const { entries, accounts, amount, total, set } = useLedger();
  const [id, edit] = useState<string | null>(null);
  const [name, label] = useState(''),
    [value, change] = useState(''),
    [error, warn] = useState('');
  function start(a?: Account) {
    edit(a?.id ?? '');
    label(a?.name ?? '');
    change(a ? decimal(a.opening) : '0,00');
    warn('');
  }
  async function save() {
    const opening = parseCents(value, true);
    if (opening === null)
      return warn('Informe um saldo inicial igual ou superior a zero.');
    const key = name.trim().toLowerCase();
    if (
      !key ||
      key === 'todas as contas' ||
      accounts.some((a) => a.name.toLowerCase() === key && a.id !== id)
    )
      return warn('Escolha um nome único para a conta.');
    const item = { id: id || String(Date.now()), name: name.trim(), opening };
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
    <Page title="Contas">
      {id !== null ? (
        <Card>
          <Text style={s.title}>{id ? 'Editar conta' : 'Nova conta'}</Text>
          <Input
            label="Nome da conta"
            value={name}
            change={label}
            placeholder="Ex. Carteira"
          />
          <Input
            number
            label="Saldo inicial (R$)"
            value={value}
            change={change}
          />
          <ErrorText text={error} />
          <Action label="Salvar conta" press={save} />
          <LinkText label="Cancelar" press={() => edit(null)} />
        </Card>
      ) : (
        <>
          <Card>
            <Text style={s.muted}>Saldo consolidado</Text>
            <Text style={[s.amount, { fontSize: 30 }]}>{amount(total)}</Text>
          </Card>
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
                <LinkText label="Editar conta" press={() => start(a)} />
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
