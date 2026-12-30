import { Pdf } from '@/features/analysis/reports';
import { Files } from '@/features/entries/files';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import {
  pendingRows,
  normalize,
  current,
  monthOf,
  dueTime,
  overdue,
  totals,
} from '@/domain/ledger';
import { useLedger } from '@/state/ledger';
import {
  Page,
  Input,
  Choices,
  AccountPicker,
  Period,
  List,
  LinkText,
} from '@/components/shared';
import { useTheme } from '@/state/theme';

export default function Statement() {
  const { s } = useTheme();

  const params = useLocalSearchParams<{
    month?: string;
    account?: string;
    category?: string;
  }>();
  const [label, tagFilter] = useState('');
  const { labels = [], entries, amount, tags, set, hidden } = useLedger();
  const [month, change] = useState(Number(params.month) || current());
  const [account, pick] = useState(params.account || '');
  const [category, choose] = useState(params.category || '');
  const [kind, type] = useState(params.category ? 'Despesa' : 'Todos');
  const [text, search] = useState('');
  const [filters, show] = useState(!!account || !!category);
  const [batch, toggle] = useState(false),
    [ids, mark] = useState<string[]>([]);
  const [status, filter] = useState('Tudo'),
    [files, expand] = useState(false);
  const rows = entries
    .filter(
      (e) =>
        monthOf(status === 'Tudo' ? e.at : dueTime(e)) === month &&
        (!account || e.account === account || e.to === account) &&
        (status === 'Tudo' ||
          (status === 'Efetivados'
            ? !e.pending
            : status === 'Vencidos'
              ? overdue(e)
              : e.pending &&
                e.kind === (status === 'A pagar' ? 'Despesa' : 'Receita'))),
    )
    .filter(
      (e) =>
        (!label || e.labels?.includes(label)) &&
        (kind === 'Todos' || e.kind === kind) &&
        (!category ||
          e.category === category ||
          tags.some((t) => t.name === e.category && t.parent === category)) &&
        normalize(e.title).includes(normalize(text)),
    );
  const chosen = rows.filter(
    (e) =>
      ids.includes(e.id) &&
      !e.closed &&
      !e.payments?.length &&
      e.kind !== 'Transferência',
  );
  const filtered = ['Tudo', 'Efetivados'].includes(status)
    ? rows
    : pendingRows(rows);
  const { income, spent } = totals(filtered);
  return (
    <Page allowRefresh title="Extrato" from={account}>
      <Period
        future={Math.max(
          12,
          ...entries.map((e) => monthOf(dueTime(e)) - current()),
        )}
        month={month}
        change={change}
      />
      <Choices
        items={['Tudo', 'A pagar', 'A receber', 'Vencidos', 'Efetivados']}
        value={status}
        change={filter}
      />
      {!hidden && (
        <LinkText
          label={files ? 'Fechar arquivos' : 'Importar ou exportar'}
          press={() => expand(!files)}
        />
      )}
      {!hidden && files && (
        <>
          <Pdf title={'Extrato · ' + status} rows={filtered} />
          <Files rows={rows} />
        </>
      )}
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
            filter('Tudo');
            tagFilter('');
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
          {!!labels.length && (
            <Choices
              items={['Todas as tags', ...labels.map((l) => '#' + l.name)]}
              value={
                label
                  ? '#' + labels.find((l) => l.id === label)?.name
                  : 'Todas as tags'
              }
              change={(v) =>
                tagFilter(labels.find((l) => '#' + l.name === v)?.id || '')
              }
            />
          )}
          <AccountPicker id={account} change={pick} all />
          <Choices
            items={['Todos', 'Receita', 'Despesa', 'Transferência']}
            value={kind}
            change={(k) => {
              type(k);
              choose('');
            }}
          />
          {(kind === 'Despesa' || kind === 'Receita') && (
            <Choices
              items={[
                'Todas',
                ...new Set([
                  'Outros',
                  ...tags.filter((t) => t.kind === kind).map((t) => t.name),
                ]),
              ]}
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
      {!hidden && (
        <LinkText
          label={batch ? 'Cancelar seleção' : 'Reclassificar em lote'}
          press={() => {
            toggle(!batch);
            mark([]);
          }}
        />
      )}
      {batch && !hidden ? (
        <>
          {chosen.length > 0 && (
            <>
              <Text style={s.label}>
                Aplicar a {chosen.length} selecionados
              </Text>
              <Choices
                items={[
                  'Outros',
                  ...tags
                    .filter(
                      (t) =>
                        !t.archived &&
                        t.name !== 'Outros' &&
                        t.kind === chosen[0].kind,
                    )
                    .map((t) => t.name),
                ]}
                value=""
                change={async (category) => {
                  if (
                    await set((d) => ({
                      ...d,
                      entries: d.entries.map((e) =>
                        chosen.includes(e) && e.kind === chosen[0].kind
                          ? { ...e, category }
                          : e,
                      ),
                    }))
                  ) {
                    toggle(false);
                    mark([]);
                  }
                }}
              />
            </>
          )}
          {rows
            .filter(
              (e) =>
                !e.closed &&
                !e.payments?.length &&
                e.kind !== 'Transferência' &&
                (!chosen.length || e.kind === chosen[0].kind),
            )
            .map((e) => (
              <LinkText
                key={e.id}
                label={
                  (ids.includes(e.id) ? '✓ ' : '○ ') +
                  e.title +
                  ' · ' +
                  amount(e.cents)
                }
                press={() =>
                  mark(
                    ids.includes(e.id)
                      ? ids.filter((i) => i !== e.id)
                      : [...ids, e.id],
                  )
                }
              />
            ))}
        </>
      ) : (
        <List rows={rows} account={account} />
      )}
    </Page>
  );
}
