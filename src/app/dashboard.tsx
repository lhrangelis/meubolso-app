import { useLocalSearchParams } from 'expo-router';
import { Overview } from '@/features/analysis/overview';
import { useState } from 'react';
import { View, Pressable, Text } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { useTheme } from '@/state/theme';
import { Icon } from '@/components/ui';
import { Comparison, Balances } from '@/features/analysis/insights';
import {
  Choices,
  AccountPicker,
  Page,
  Card,
  Period,
  goStatement,
} from '@/components/shared';
import { useLedger } from '@/state/ledger';
import {
  periodInsights,
  byCategory,
  current,
  select,
  monthName,
  totals,
  type Category,
} from '@/domain/ledger';

const palette: Record<Category, string> = {
  Moradia: '#087F68',
  Alimentação: '#E9A047',
  Transporte: '#527ECE',
  Compras: '#916ACB',
  Lazer: '#DB657D',
  Outros: '#69828B',
};
function chartColor(category: string) {
  if (Object.hasOwn(palette, category)) return palette[category];
  const shades = [
    '#087BB4',
    '#9E573A',
    '#68762B',
    '#B55D9E',
    '#35645D',
    '#514FA2',
  ];
  return shades[
    Array.from(category).reduce((a, c) => a + c.charCodeAt(0), 0) %
      shades.length
  ];
}

function Dot({ tint }: { tint: string }) {
  return (
    <View
      style={{ width: 10, height: 10, borderRadius: 4, backgroundColor: tint }}
    />
  );
}
function percent(n: number) {
  return (100 * n).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + '%';
}
export default function Dashboard() {
  const { s, color, accent } = useTheme();

  const {
    accounts,
    tags,
    entries: allEntries,
    revision,
    hidden,
    amount,
  } = useLedger();
  const { week } = useLocalSearchParams<{ week?: string }>();
  const now = new Date(),
    start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6);
  const [month, change] = useState(current());
  const [account, pick] = useState('');
  const [view, tab] = useState('Fluxo');
  const tint = (name: string) =>
    accent(tags.find((t) => t.name === name)?.tint || chartColor(name));
  const entries = allEntries.filter((e) => !e.pending || e.card);
  const data = periodInsights(accounts, entries, month, account);
  const rows = select(entries, month, account);
  const { income, spent, result, count } = totals(rows);
  const groups = byCategory(rows).filter((g) => g.value > 0);
  const series = Array.from({ length: 6 }, (_, i) => ({
    m: month - 5 + i,
    ...totals(select(entries, month - 5 + i, account)),
  }));
  const peak = Math.max(3, ...series.flatMap((v) => [v.income, v.spent]));
  const step = 10 ** Math.floor(Math.log10(peak / 3));
  const max = 3 * step * Math.ceil(peak / (3 * step));
  const circ = 2 * Math.PI * 52;
  return (
    <Page title="Dashboard" allowRefresh>
      {!hidden && week === '1' && (
        <Card>
          <Text style={s.label}>Últimos 7 dias · todas as contas</Text>
          <Text style={s.amount}>
            {amount(
              totals(
                entries.filter(
                  (e) => e.at >= start.getTime() && e.at <= now.getTime(),
                ),
              ).spent,
            )}
          </Text>
        </Card>
      )}
      <Period month={month} change={change} />
      <AccountPicker id={account} change={pick} all />
      {!hidden && (
        <Choices
          items={['Fluxo', 'Saldos', 'Análises']}
          value={view}
          change={tab}
        />
      )}
      {hidden ? (
        <Card>
          <Text style={s.body}>Valores ocultos</Text>
          <Text style={s.muted}>
            Use o olho no Início para exibir as estatísticas.
          </Text>
        </Card>
      ) : view === 'Análises' ? (
        <Overview
          key={[month, account, revision].join('-')}
          month={month}
          account={account}
        />
      ) : view === 'Saldos' ? (
        <Balances key={month + ':' + account} data={data} />
      ) : (
        <>
          <Card>
            <View style={s.spread}>
              <Text style={s.muted}>Resultado do mês</Text>
              <Text
                style={[
                  s.badge,
                  result < 0 && {
                    color: color.expense,
                    backgroundColor: color.paleRed,
                  },
                ]}
              >
                {income
                  ? percent(result / income) +
                    (result >= 0 ? ' poupados' : ' da receita')
                  : 'Sem receitas'}
              </Text>
            </View>
            <Text style={[s.amount, { fontSize: 30, letterSpacing: -1 }]}>
              {amount(result)}
            </Text>
            <View style={[s.spread, s.line, { paddingTop: 14 }]}>
              {['Receitas', 'Despesas'].map((label, i) => (
                <View key={label} style={{ gap: 6 }}>
                  <View style={[s.row, { gap: 6 }]}>
                    <Dot tint={i ? color.coral : color.brand} />
                    <Text style={s.muted}>{label}</Text>
                  </View>
                  <Text style={s.amount}>{amount(i ? spent : income)}</Text>
                </View>
              ))}
            </View>
          </Card>
          <Comparison data={data} />
          <Card>
            <View style={s.spread}>
              <Text style={s.body}>Receitas e despesas</Text>
              <Text style={s.muted}>6 meses · R$</Text>
            </View>
            <View style={{ height: 152, flexDirection: 'row' }}>
              <View style={{ width: 42 }}>
                {[0, 1, 2, 3].map((i) => (
                  <Text
                    key={i}
                    style={{
                      position: 'absolute',
                      bottom: 19 + i * 39,
                      fontSize: 11,
                      color: color.soft,
                    }}
                  >
                    {((i * max) / 300).toLocaleString('pt-BR', {
                      notation: 'compact',
                      maximumFractionDigits: 2,
                    })}
                  </Text>
                ))}
              </View>
              {[0, 1, 2, 3].map((i) => (
                <View
                  key={i}
                  style={{
                    position: 'absolute',
                    bottom: 26 + i * 39,
                    height: 1,
                    left: 42,
                    right: 0,
                    backgroundColor: color.line,
                  }}
                />
              ))}
              {series.map((v) => (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={
                    monthName(v.m) +
                    ', receitas ' +
                    amount(v.income) +
                    ', despesas ' +
                    amount(v.spent)
                  }
                  key={v.m}
                  onPress={() => change(v.m)}
                  style={{
                    flex: 1,
                    alignItems: 'center',
                    justifyContent: 'flex-end',
                  }}
                >
                  <View
                    style={{
                      flexDirection: 'row',
                      gap: 3,
                      alignItems: 'flex-end',
                    }}
                  >
                    {[v.income, v.spent].map((n, i) => (
                      <View
                        key={i}
                        style={{
                          height: n ? Math.max((n / max) * 117, 2) : 0,
                          width: 12,
                          backgroundColor: i ? color.coral : color.brand,
                          borderTopLeftRadius: 4,
                          borderTopRightRadius: 4,
                        }}
                      />
                    ))}
                  </View>
                  <Text
                    style={{
                      height: 26,
                      paddingTop: 8,
                      fontSize: 12,
                      fontWeight: v.m === month ? '700' : '400',
                      color: v.m === month ? color.dark : color.soft,
                    }}
                  >
                    {monthName(v.m).slice(0, 3)}
                  </Text>
                </Pressable>
              ))}
            </View>
            <View style={s.spread}>
              <Text style={s.muted}>
                {count} {count === 1 ? 'despesa' : 'despesas'} no mês
              </Text>
              <Text style={s.label}>
                Média {count ? amount(Math.round(spent / count)) : '—'}
              </Text>
            </View>
          </Card>
          <Card>
            <Text style={s.body}>Despesas por categoria</Text>
            {!spent ? (
              <Text style={s.muted}>Nenhuma despesa nesse período.</Text>
            ) : (
              <>
                <View
                  style={[
                    s.row,
                    { justifyContent: 'space-around', flexWrap: 'wrap' },
                  ]}
                >
                  <View
                    style={{
                      width: 138,
                      height: 138,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <Svg
                      width={138}
                      height={138}
                      style={{ position: 'absolute' }}
                    >
                      {groups.map(({ value, category }, i) => {
                        const before = groups
                          .slice(0, i)
                          .reduce((v, g) => v + g.value, 0);
                        return (
                          <Circle
                            key={category}
                            cx={69}
                            cy={69}
                            r={52}
                            strokeWidth={19}
                            fill="none"
                            stroke={tint(category)}
                            strokeDasharray={[
                              Math.max(
                                0.1,
                                (circ * value) / spent -
                                  (groups.length > 1 ? 2 : 0),
                              ),
                              circ,
                            ]}
                            transform={
                              'rotate(' +
                              (-90 + (360 * before) / spent) +
                              ' 69 69)'
                            }
                          />
                        );
                      })}
                    </Svg>
                    <Text style={s.title}>{groups.length}</Text>
                    <Text style={{ fontSize: 11, color: color.soft }}>
                      {groups.length === 1 ? 'categoria' : 'categorias'}
                    </Text>
                  </View>
                  <View style={{ flex: 1, minWidth: 110, gap: 5 }}>
                    <Text style={s.muted}>Maior gasto</Text>
                    <Text style={s.body}>{groups[0].category}</Text>
                    <Text style={[s.title, { color: color.dark }]}>
                      {percent(groups[0].value / spent)}
                    </Text>
                  </View>
                </View>
                {groups.map((g) => (
                  <Pressable
                    key={g.category}
                    accessibilityRole="button"
                    onPress={() => goStatement(month, account, g.category)}
                    style={[s.spread, s.line, { paddingTop: 12 }]}
                  >
                    <View style={[s.row, { gap: 7 }]}>
                      <Dot tint={tint(g.category)} />
                      <Text style={s.label}>{g.category}</Text>
                    </View>
                    <View style={[s.row, { gap: 6 }]}>
                      <Text style={s.muted}>{percent(g.value / spent)}</Text>
                      <Text style={s.label}>{amount(g.value)}</Text>
                      <Icon name="right" tint={color.soft} size={14} />
                    </View>
                  </Pressable>
                ))}
              </>
            )}
          </Card>
          <Text style={s.muted}>
            Resultado = receitas menos despesas. Transferências entre contas
            próprias afetam apenas os saldos individuais.
          </Text>
        </>
      )}
    </Page>
  );
}
