import { Annual, Pdf } from './reports';
import { useEffect, useState, useMemo } from 'react';
import { Text, View } from 'react-native';
import { monthly, type Monthly } from '@/backend/storage';
import {
  overview,
  monthDate,
  dateText,
  parseDate,
  formatDateInput,
  byCategory,
  totals,
  select,
  monthName,
} from '@/domain/ledger';
import { Input, Card, Bar, LinkText } from '@/components/shared';
import { useTheme } from '@/state/theme';

import { useLedger } from '@/state/ledger';
const short = (month: number) =>
  monthName(month).slice(0, 3) + ' ' + Math.floor(month / 12);
export function Overview({
  month,
  account,
}: {
  month: number;
  account: string;
}) {
  const { s, color } = useTheme();

  const {
    queued,
    labels = [],
    accounts,
    entries,
    amount,
    privateMode,
    revision,
  } = useLedger();
  const year = Math.floor(month / 12) * 12;
  const [from, start] = useState(dateText(monthDate(month).getTime())),
    [to, end] = useState(dateText(monthDate(month + 1, 0).getTime()));
  const [remote, received] = useState<Monthly[]>();
  useEffect(() => {
    if (!privateMode) return;
    let active = true;
    monthly(
      monthDate(year).getTime(),
      monthDate(year + 12, 0).getTime(),
      account,
    )
      .then((data) => {
        if (active && revision === data.revision) received(data.months);
      })
      .catch(() => {
        /* Os registros locais pertencem à mesma revisão do restante da tela. */
      });
    return () => {
      active = false;
    };
  }, [year, account, revision, privateMode]);
  const a = parseDate(from, true),
    b = parseDate(to, true);
  const summary = useMemo(
    () =>
      a !== null && b !== null && a <= b
        ? overview(accounts, entries, a, b, account)
        : null,
    [accounts, entries, a, b, account],
  );
  const annual = Array.from(
    { length: 12 },
    (_, i) =>
      (queued ? undefined : remote?.find((m) => m.month === year + i)) ?? {
        month: year + i,
        ...totals(select(entries, year + i, account)),
      },
  );
  const max = Math.max(1, ...annual.flatMap((m) => [m.income, m.spent]));
  const current = byCategory(select(entries, month, account)),
    previous = byCategory(select(entries, month - 1, account));
  const categories = [
    ...new Set(
      [...current, ...previous].filter((g) => g.value).map((g) => g.category),
    ),
  ];
  return (
    <>
      <Annual year={year / 12} />
      {summary && <Pdf title={from + ' a ' + to} rows={summary.rows} />}
      {summary && !!labels.length && (
        <Card>
          <Text style={s.title}>Gastos por tag</Text>
          <Text style={s.muted}>
            Uma compra pode aparecer em mais de um grupo.
          </Text>
          {labels.map((l) => (
            <Text key={l.id} style={s.body}>
              #{l.name} ·{' '}
              {amount(
                totals(summary.rows.filter((e) => e.labels?.includes(l.id)))
                  .spent,
              )}
            </Text>
          ))}
        </Card>
      )}
      <Card>
        <Text style={s.title}>Período personalizado</Text>
        <Input
          label="De"
          value={from}
          change={(v) => start(formatDateInput(v))}
        />
        <Input label="Até" value={to} change={(v) => end(formatDateInput(v))} />
        <LinkText
          label="Usar mês selecionado"
          press={() => {
            start(dateText(monthDate(month).getTime()));
            end(dateText(monthDate(month + 1, 0).getTime()));
          }}
        />
        {summary ? (
          <>
            <Text style={s.amount}>{amount(summary.result)}</Text>
            <Text style={s.body}>
              Receitas {amount(summary.income)} · Despesas{' '}
              {amount(summary.spent)}
            </Text>
            <Text style={s.muted}>
              Inclui pendências pela data do lançamento.
            </Text>
            <Text style={s.label}>
              Renda comprometida ·{' '}
              {summary.income
                ? Math.round((100 * summary.committed) / summary.income) + '%'
                : 'Sem receita'}
            </Text>
            <Text style={s.muted}>
              {amount(summary.committed)} em despesas fixas, parcelas e faturas
              por vencimento.
            </Text>
            <Text style={s.label}>
              Recorrentes · {amount(totals(summary.recurring).spent)}
            </Text>
            <Text style={s.muted}>
              {[...new Set(summary.recurring.map((e) => e.title))].join(', ') ||
                'Nenhuma identificada'}
            </Text>
            <Text style={s.label}>Gastos extraordinários</Text>
            <Text style={s.muted}>
              {summary.extraordinary
                .map((e) => e.title + ' · ' + amount(e.cents))
                .join(' / ') || 'Nenhum identificado'}
            </Text>
          </>
        ) : (
          <Text style={s.muted}>Confira o início e o fim do período.</Text>
        )}
      </Card>
      <Card>
        <Text style={s.title}>Fluxo anual · {Math.floor(year / 12)}</Text>
        <Text style={s.muted}>
          Receitas em verde, despesas em vermelho e saldo do mês. Inclui
          agendamentos.
        </Text>
        {annual.map((m) => (
          <View key={m.month} style={{ gap: 5 }}>
            <View style={s.spread}>
              <Text style={s.label}>{short(m.month)}</Text>
              <Text style={s.body}>{amount(m.income - m.spent)}</Text>
            </View>
            <Bar ratio={m.income / max} tint={color.brand} />
            <Bar ratio={m.spent / max} tint={color.expense} />
            <Text style={s.muted}>
              {amount(m.income)} · {amount(m.spent)}
            </Text>
          </View>
        ))}
      </Card>
      <Card>
        <Text style={s.title}>Gastos por categoria</Text>
        <Text style={s.muted}>
          {short(month - 1)} → {short(month)}
        </Text>
        {!categories.length && (
          <Text style={s.muted}>Sem despesas nesses meses.</Text>
        )}
        {categories.map((c) => (
          <View key={c}>
            <Text style={s.label}>{c}</Text>
            <Text style={s.body}>
              {amount(previous.find((g) => g.category === c)?.value || 0)} →{' '}
              {amount(current.find((g) => g.category === c)?.value || 0)}
            </Text>
          </View>
        ))}
      </Card>
      {summary && (
        <>
          <Card>
            <Text style={s.title}>Patrimônio até {to}</Text>
            {summary.wealth.map((m) => (
              <View key={m.month}>
                <Text style={s.body}>
                  {short(m.month)} · {amount(m.net)}
                </Text>
                <Text style={s.muted}>
                  Ativos {amount(m.assets)} · Dívidas {amount(m.debt)}
                </Text>
              </View>
            ))}
          </Card>
          <Card>
            <Text style={s.title}>Caixa previsto</Text>
            <Text style={s.muted}>
              Saldo após pendências e faturas. Atrasos entram no mês atual.
            </Text>
            {summary.forecast.map((m) => (
              <View style={s.spread} key={m.month}>
                <Text style={s.label}>{short(m.month)}</Text>
                <Text style={s.body}>{amount(m.cash)}</Text>
              </View>
            ))}
          </Card>
        </>
      )}
    </>
  );
}
