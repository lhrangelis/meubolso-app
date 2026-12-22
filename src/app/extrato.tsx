import { useState } from 'react';
import { Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { normalize, current, select, totals } from '../domain/ledger';
import { useLedger } from '../state/ledger';
import {
  Page,
  Input,
  Choices,
  AccountPicker,
  Period,
  List,
  LinkText,
} from '../shared';
import { s } from '../ui';
export default function Statement() {
  const params = useLocalSearchParams<{
    month?: string;
    account?: string;
    category?: string;
  }>();
  const { entries, amount, categoryNames } = useLedger();
  const [month, change] = useState(Number(params.month) || current());
  const [account, pick] = useState(params.account || '');
  const [category, choose] = useState(params.category || '');
  const [kind, type] = useState(params.category ? 'Despesa' : 'Todos');
  const [text, search] = useState('');
  const [filters, show] = useState(!!account || !!category);
  const rows = select(entries, month, account).filter(
    (e) =>
      (kind === 'Todos' || e.kind === kind) &&
      (!category || e.category === category) &&
      normalize(e.title).includes(normalize(text)),
  );
  const { income, spent } = totals(rows);
  return (
    <Page allowRefresh title="Extrato" from={account}>
      <Period month={month} change={change} />
      <Input
        label="Buscar por descrição"
        value={text}
        change={search}
        placeholder="Ex. Almoço"
      />
      <View style={s.spread}>
        <LinkText
          label={
            filters
              ? 'Fechar filtros'
              : kind !== 'Todos' || account || category
                ? 'Filtros ativos'
                : 'Filtrar lançamentos'
          }
          press={() => show(!filters)}
        />
        <LinkText
          label="Limpar"
          press={() => {
            search('');
            pick('');
            choose('');
            type('Todos');
            change(current());
          }}
        />
      </View>
      {filters && (
        <>
          <AccountPicker id={account} change={pick} all />
          <Choices
            items={['Todos', 'Receita', 'Despesa', 'Transferência']}
            value={kind}
            change={(k) => {
              type(k);
              choose('');
            }}
          />
          {kind === 'Despesa' && (
            <Choices
              items={['Todas', ...categoryNames]}
              value={category || 'Todas'}
              change={(v) => choose(v === 'Todas' ? '' : v)}
            />
          )}
        </>
      )}
      <View style={s.spread}>
        <Text style={s.muted}>Receitas {amount(income)}</Text>
        <Text style={s.muted}>Despesas {amount(spent)}</Text>
      </View>
      <List rows={rows} account={account} />
    </Page>
  );
}
