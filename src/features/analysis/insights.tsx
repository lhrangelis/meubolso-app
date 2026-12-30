import { useState } from 'react';
import { View, Text, Pressable } from 'react-native';
import Svg, { Polyline, Line } from 'react-native-svg';
import { useTheme } from '@/state/theme';

import {
  monthName,
  monthDate,
  type periodInsights,
  money,
} from '@/domain/ledger';
import { Card } from '@/components/shared';

type Analysis = ReturnType<typeof periodInsights>;
export function Comparison({ data }: { data: Analysis }) {
  const { s, color } = useTheme();

  const { now, previous, previousDays, elapsed, history, active } = data;
  const month = history[5].month;
  const label = (m: number, d: number) =>
    monthName(m).slice(0, 3) +
    ' ' +
    monthDate(m).getFullYear() +
    (active ? ' · até dia ' + d : '');
  return (
    <Card>
      <Text style={s.body}>Variação mensal</Text>
      <Text style={s.muted}>
        {label(month, elapsed)}
        {'\n'}em relação a {label(month - 1, previousDays)}
      </Text>
      {(!previous.income && !previous.spent) || (!now.income && !now.spent) ? (
        <Text style={s.muted}>
          Registre receitas ou despesas nos dois períodos para comparar.
        </Text>
      ) : (
        (['income', 'spent', 'result'] as const).map((key, i) => {
          const diff = now[key] - previous[key];
          const favorable = key === 'spent' ? diff < 0 : diff > 0;
          return (
            <View key={key} style={s.spread}>
              <View>
                <Text style={s.label}>
                  {['Receitas', 'Despesas', 'Resultado'][i]}
                </Text>
                <Text style={s.muted}>Antes {money(previous[key])}</Text>
              </View>
              <Text
                style={[
                  s.amount,
                  diff !== 0 && {
                    color: favorable ? color.income : color.expense,
                  },
                ]}
              >
                {diff === 0
                  ? 'Sem alteração'
                  : (diff > 0 ? '+' : '') + money(diff)}
              </Text>
            </View>
          );
        })
      )}
    </Card>
  );
}

export function Balances({ data }: { data: Analysis }) {
  const { s, color } = useTheme();

  const [index, setIndex] = useState(5);
  const { history, projection, active } = data;
  const selected = history[index];
  const values = history.filter((p) => p.available).map((p) => p.balance);
  const high = Math.max(...values),
    low = Math.min(...values);
  const y = (n: number) =>
    high === low ? 60 : 10 + (100 * (high - n)) / (high - low);
  const points = history
    .map((p, i) => (p.available ? i * 50 + 25 + ',' + y(p.balance) : ''))
    .join(' ')
    .trim();
  if (!values.length)
    return (
      <Card>
        <Text style={s.body}>Sem saldo neste período</Text>
        <Text style={s.muted}>
          A data de referência da conta é posterior ao mês selecionado.
        </Text>
      </Card>
    );
  return (
    <>
      <Card>
        <Text style={s.body}>Evolução do saldo</Text>
        <View style={{ gap: 4 }}>
          <Text style={s.muted}>
            {monthName(selected.month)} de{' '}
            {monthDate(selected.month).getFullYear()} ·{' '}
            {active && index === 5 ? 'até hoje' : 'fechamento'}
          </Text>
          <Text style={[s.amount, { fontSize: 26 }]}>
            {money(selected.balance)}
          </Text>
        </View>
        <View style={{ height: 164 }}>
          <Svg
            width="100%"
            height={120}
            viewBox="0 0 300 120"
            preserveAspectRatio="none"
          >
            {[10, 60, 110].map((n) => (
              <Line key={n} x1={0} x2={300} y1={n} y2={n} stroke={color.line} />
            ))}
            {low < 0 && high > 0 && (
              <Line
                x1={0}
                x2={300}
                y1={y(0)}
                y2={y(0)}
                stroke={color.expense}
                strokeDasharray="4 4"
              />
            )}
            <Polyline
              points={points}
              fill="none"
              stroke={color.brand}
              strokeWidth={3}
              strokeLinejoin="round"
            />
          </Svg>
          <View
            style={{ position: 'absolute', inset: 0, flexDirection: 'row' }}
          >
            {history.map(({ month, balance, available }, i) => (
              <Pressable
                key={month}
                disabled={!available}
                accessibilityRole="button"
                accessibilityLabel={
                  monthName(month) +
                  ' ' +
                  monthDate(month).getFullYear() +
                  ', ' +
                  (available ? money(balance) : 'sem histórico')
                }
                accessibilityState={{ selected: i === index }}
                onPress={() => setIndex(i)}
                style={{
                  flex: 1,
                  alignItems: 'center',
                  justifyContent: 'flex-end',
                }}
              >
                {available && (
                  <View
                    style={{
                      position: 'absolute',
                      top: y(balance) - 6,
                      width: 12,
                      height: 12,
                      borderRadius: 6,
                      borderWidth: 3,
                      borderColor: color.brand,
                      backgroundColor: i === index ? color.brand : color.paper,
                    }}
                  />
                )}
                <Text
                  style={[
                    s.label,
                    {
                      paddingVertical: 9,
                      opacity: available ? 1 : 0.45,
                      color: index === i ? color.brand : color.soft,
                    },
                    index === i && s.badge,
                  ]}
                >
                  {monthName(month).slice(0, 3)}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
        <Text style={s.muted}>
          Toque em um mês para consultar o saldo.{' '}
          {data.estimated
            ? 'Saldo estimado. Há contas sem data de referência. Ajuste em Contas.'
            : 'Os meses anteriores à primeira conta ficam indisponíveis.'}
        </Text>
      </Card>
      {active && index === 5 && (
        <Card>
          <Text style={s.body}>
            Projeção para o fim de {monthName(history[5].month).toLowerCase()}
          </Text>
          {projection === null ? (
            <Text style={s.muted}>
              Disponível a partir do dia 7, com despesas registradas e antes do
              último dia do mês.
            </Text>
          ) : (
            <>
              <Text
                style={[
                  s.amount,
                  { fontSize: 26 },
                  projection < 0 && { color: color.expense },
                ]}
              >
                {money(projection)}
              </Text>
              <View style={s.spread}>
                <Text style={s.muted}>Saldo de hoje</Text>
                <Text style={s.amount}>{money(history[5].balance)}</Text>
              </View>
              <View style={s.spread}>
                <Text style={s.muted}>Gastos estimados até o fim do mês</Text>
                <Text style={s.amount}>
                  {money(history[5].balance - projection)}
                </Text>
              </View>
              {data.expenseDays < 3 && (
                <Text style={s.label}>
                  Poucos dias com gastos registrados. Uma despesa pontual pode
                  distorcer a estimativa.
                </Text>
              )}
              <Text style={s.muted}>
                Estimativa pela média diária de gastos deste mês, sem novas
                receitas ou transferências.
              </Text>
            </>
          )}
        </Card>
      )}
    </>
  );
}
