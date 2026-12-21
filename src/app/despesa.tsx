import { CategoryEditor } from '../category-editor';
import { useRef, useState } from 'react';
import { Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useLedger } from '../state/ledger';
import {
  dateText,
  formatDateInput,
  beforeOpening,
  decimal,
  parseCents,
  parseDate,
  type Kind,
  type Category,
} from '../domain/ledger';
import { s, Action } from '../ui';
import {
  Page,
  AccountPicker,
  LinkText,
  Choices,
  Input,
  ErrorText,
  closePage,
} from '../shared';
export default function Transaction() {
  const { id, from } = useLocalSearchParams<{ id?: string; from?: string }>();
  const { accounts, hidden, set, entries, categoryNames } = useLedger(),
    old = entries.find((e) => e.id === id);
  const [kind, type] = useState<Kind>(old?.kind ?? 'Despesa');
  const [category, choose] = useState<Category>(old?.category ?? 'Outros');
  const [account, pick] = useState(
    old?.account ?? accounts.find((a) => a.id === from)?.id ?? accounts[0].id,
  );
  const [to, dest] = useState(
    old?.to ?? accounts.find((a) => a.id !== account)?.id ?? '',
  );
  const [date, day] = useState(() => dateText(old?.at ?? Date.now()));
  const [value, change] = useState(old ? decimal(old.cents) : '');
  const [title, name] = useState(old?.title ?? '');
  const [error, warn] = useState(''),
    [confirm, ask] = useState(false);
  const saving = useRef(false),
    transfer = kind === 'Transferência';
  async function save() {
    const cents = parseCents(value),
      at = parseDate(date);
    if (!cents) return warn('Digite um valor positivo, como 45,00.');
    if (at === null)
      return warn('Informe uma data válida até hoje em DD/MM/AAAA.');
    if (transfer && (!to || to === account))
      return warn('Cadastre outra conta e selecione um destino diferente.');
    const invalid = beforeOpening(
      accounts,
      at,
      account,
      transfer ? to : undefined,
    );
    if (invalid)
      return warn(
        'Data anterior à referência de ' +
          invalid.name +
          '. Confira a data em Contas.',
      );
    if (saving.current) return;
    saving.current = true;
    const item = {
      id: old?.id ?? String(Date.now()),
      kind,
      at,
      category: kind === 'Despesa' ? category : 'Outros',
      cents,
      account,
      to: transfer ? to : undefined,
      title: title.trim() || kind,
    };
    const saved = await set((d) => ({
      ...d,
      entries: [item, ...d.entries.filter((e) => e.id !== id)].sort(
        (a, b) => b.at - a.at,
      ),
    }));
    if (saved) closePage();
    else saving.current = false;
  }
  if (old && hidden)
    return (
      <Page title="Valores ocultos" back>
        <Text style={s.muted}>
          Mostre os valores no Início para editar este lançamento.
        </Text>
      </Page>
    );
  return (
    <Page title={old ? 'Editar lançamento' : 'Adicionar'} back>
      <Choices
        items={['Despesa', 'Receita', 'Transferência']}
        value={kind}
        change={(v) => {
          type(v as Kind);
          warn('');
        }}
      />
      <Input label="Valor (R$)" number value={value} change={change} />
      <Input
        label="Descrição (opcional)"
        value={title}
        change={name}
        placeholder={kind === 'Despesa' ? 'Ex. Almoço' : kind}
      />
      <View style={{ gap: 9 }}>
        <Text style={s.label}>{transfer ? 'Origem' : 'Conta'}</Text>
        <AccountPicker
          id={account}
          change={(v) => {
            pick(v);
            if (v === to) dest(account);
          }}
        />
      </View>
      {transfer && (
        <View style={{ gap: 9 }}>
          <Text style={s.label}>Destino</Text>
          {accounts.length > 1 ? (
            <AccountPicker exclude={account} id={to} change={dest} />
          ) : (
            <Text style={s.muted}>
              Adicione outra conta em Contas para transferir.
            </Text>
          )}
        </View>
      )}
      {kind === 'Despesa' && (
        <View style={{ gap: 9 }}>
          <View style={s.spread}>
            <Text style={s.label}>Categoria</Text>
            <CategoryEditor selected={choose} current={category} />
          </View>
          <Choices
            icons
            items={categoryNames}
            value={category}
            change={(v) => choose(v as Category)}
          />
        </View>
      )}
      <Input
        label="Data (DD/MM/AAAA)"
        value={date}
        change={(v) => day(formatDateInput(v))}
        placeholder="DD/MM/AAAA"
      />
      <ErrorText text={error} />
      <Action
        label={old ? 'Salvar alterações' : 'Salvar ' + kind.toLowerCase()}
        press={save}
      />
      {old &&
        (!confirm ? (
          <LinkText label="Excluir lançamento" danger press={() => ask(true)} />
        ) : (
          <View style={s.spread}>
            <LinkText label="Cancelar" press={() => ask(false)} />
            <LinkText
              danger
              label="Confirmar exclusão"
              press={async () => {
                const deleted = await set((d) => ({
                  ...d,
                  entries: d.entries.filter((e) => e.id !== id),
                }));
                if (deleted) closePage();
              }}
            />
          </View>
        ))}
    </Page>
  );
}
