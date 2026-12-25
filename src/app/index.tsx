import { Alerts } from '../alerts';
import { BankAlerts } from '../pluggy-alerts';
import { Insights } from '../scenarios';
import { useState } from 'react';
import { View, Text, Pressable } from 'react-native';
import { router } from 'expo-router';
import Svg, { Path } from 'react-native-svg';
import { useTheme } from '../theme';
import { Brand, Icon, Action } from '../ui';
import { Page, Card, List, LinkText, Bar, goStatement } from '../shared';
import {
  threshold,
  consumption,
  budgetPercent,
  current,
  monthName,
  pendingRows,
  select,
  totals,
  sample,
} from '../domain/ledger';
import { useLedger } from '../state/ledger';
function Ribbon() {
  const { color } = useTheme();

  return (
    <Svg
      width={145}
      height={142}
      style={{ position: 'absolute', right: 0, top: 0 }}
      viewBox="0 0 145 142"
    >
      {Array.from({ length: 24 }, (_, i) => (
        <Path
          key={i}
          d={`M${5 + i * 5} -4 C 135 35, ${38 + i * 4} ${72 + i}, 150 ${84 + i * 2}`}
          fill="none"
          stroke={color.ribbon}
          strokeOpacity={0.56}
          strokeWidth={1.25}
        />
      ))}
    </Svg>
  );
}

export default function Home() {
  const { s, color } = useTheme();

  const {
    entries,
    hidden,
    hide,
    amount,
    total,
    set,
    budgets,
    privateMode,
    owner,
    leave,
    refresh,
    refreshing,
  } = useLedger();
  const [reset, ask] = useState(false);
  const month = current(),
    rows = select(entries, month),
    { income, spent } = totals(rows.filter((e) => !e.pending || e.card));
  const limits = budgets
    .filter((b) => b.month === month)
    .map((b) => ({
      ...b,
      used: totals(rows.filter((e) => e.category === b.category)).spent,
    }))
    .sort((a, b) => b.used / b.limit - a.used / a.limit);
  const top = limits[0];
  return (
    <Page allowRefresh>
      {!hidden &&
        limits
          .filter((b) => threshold(b.used, b.limit))
          .map((b) => (
            <Pressable
              key={b.category}
              onPress={() => router.push('/planejamento')}
            >
              <Text
                style={[
                  s.label,
                  { color: b.used >= b.limit ? color.expense : color.warning },
                ]}
              >
                {consumption(b.category, b.used, b.limit, amount)}
              </Text>
            </Pressable>
          ))}
      <Brand badge={privateMode ? 'Pessoal' : 'Demonstração'} />
      <View style={[s.card, { padding: 18, gap: 12 }]}>
        <Ribbon />
        <View style={s.row}>
          <Text style={s.muted}>Saldo das contas</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={hidden ? 'Mostrar valores' : 'Ocultar valores'}
            hitSlop={12}
            onPress={() => hide(!hidden)}
          >
            <Icon
              name={hidden ? 'hidden' : 'eye'}
              tint={color.soft}
              size={19}
            />
          </Pressable>
        </View>
        <Text
          numberOfLines={1}
          adjustsFontSizeToFit
          style={[s.amount, { fontSize: 35, letterSpacing: -1.3 }]}
        >
          {amount(total)}
        </Text>
        {entries.some((e) => e.pending) && (
          <Text style={s.muted}>
            Previsto após todas as pendências ·{' '}
            {amount(total + totals(pendingRows(entries)).result)}
          </Text>
        )}
        <View style={[s.spread, s.line, { paddingTop: 12 }]}>
          {['Receitas', 'Despesas'].map((l, i) => (
            <View key={l} style={{ gap: 5 }}>
              <Text style={s.muted}>
                {l} · {monthName(month).slice(0, 3)}
              </Text>
              <Text
                style={[s.amount, { color: i ? color.expense : color.income }]}
              >
                {amount(i ? spent : income)}
              </Text>
            </View>
          ))}
        </View>
      </View>
      <Action
        plus
        label="Adicionar lançamento"
        press={() => router.push('/despesa')}
      />
      {privateMode && !hidden && <BankAlerts key={owner} summary />}
      {!hidden && <Insights />}
      {top && (
        <Pressable
          accessibilityRole="button"
          onPress={() => router.replace('/planejamento')}
        >
          <Card>
            <View style={s.spread}>
              <Text style={s.body}>{top.category}</Text>
              <Text style={s.label}>
                {hidden
                  ? '••••'
                  : budgetPercent(top.used, top.limit) + ' do limite'}
              </Text>
            </View>
            {!hidden && (
              <Bar
                ratio={top.used / top.limit}
                tint={top.used > top.limit ? color.expense : color.brand}
              />
            )}
            <View style={s.spread}>
              <Text style={s.muted}>
                {amount(top.used)} de {amount(top.limit)}
              </Text>
              <Icon name="right" size={16} />
            </View>
          </Card>
        </Pressable>
      )}
      <View style={s.spread}>
        <Text style={s.title}>Últimos lançamentos</Text>
        <LinkText label="Ver extrato" press={() => goStatement(month)} />
      </View>
      <List rows={rows.slice(0, 3)} />
      <Alerts />
      {privateMode ? (
        <View style={s.spread}>
          <LinkText
            label={refreshing ? 'Atualizando…' : 'Atualizar dados'}
            press={() => void refresh()}
          />
          <LinkText label="Sair da conta" press={leave} />
        </View>
      ) : (
        <>
          <Text style={s.muted}>
            Dados fictícios. Ao recarregar, a demonstração volta ao estado
            inicial.
          </Text>
          {!reset ? (
            <LinkText label="Reiniciar demonstração" press={() => ask(true)} />
          ) : (
            <Card>
              <Text style={s.body}>Substituir todos os dados da sessão?</Text>
              <LinkText
                label="Restaurar exemplos"
                press={() => {
                  set(sample());
                  ask(false);
                }}
              />
              <LinkText
                label="Começar só com R$ 1.000"
                press={() => {
                  set(sample(true));
                  ask(false);
                }}
              />
              <LinkText label="Cancelar" press={() => ask(false)} />
            </Card>
          )}
          <LinkText label="Voltar ao acesso" press={leave} />
        </>
      )}
    </Page>
  );
}
