import { useState } from 'react';
import { Text } from 'react-native';
import { router } from 'expo-router';
import { useTheme } from '@/state/theme';
import { Card, LinkText, Choices } from '@/components/shared';
import { useLedger } from '@/state/ledger';
import {
  dailyRoom,
  roomText,
  pace,
  radar,
  current,
  select,
  totals,
  simulate,
  schedule,
  monthName,
  type Entry,
  type Credit,
} from '@/domain/ledger';

export function Insights() {
  const { s, color } = useTheme();
  const { total, entries, goals, budgets, amount } = useLedger();
  const [open, toggle] = useState(false),
    [margin, setMargin] = useState('10');
  const room = dailyRoom(total, entries, goals);
  const rows = select(entries, current()).filter(
    (e) => e.at <= new Date().getTime(),
  );
  const limits = budgets.filter((b) => b.month === current());
  return (
    <Card>
      <Text style={s.label}>Quanto posso gastar hoje?</Text>
      <Text
        style={[
          s.amount,
          {
            color:
              room.free < 0
                ? color.expense
                : room.free
                  ? color.income
                  : color.soft,
          },
        ]}
      >
        {amount(room.daily)}
      </Text>
      <LinkText
        label={open ? 'Ocultar cálculo' : 'Como calculamos'}
        press={() => toggle(!open)}
      />
      {open && (
        <>
          <Text style={s.muted}>
            Saldo {amount(total)} · contas a pagar {amount(room.bills)} ·
            faturas {amount(room.cards)} · metas {amount(room.reserved)}
          </Text>
          <Text style={[s.label, room.free < 0 && { color: color.expense }]}>
            {roomText(room.free, room.days, room.next, amount)}
          </Text>
          <Text style={s.muted}>
            Até a próxima receita recorrente ou o início do mês seguinte, com
            mínimo de zero por dia.
          </Text>
          {limits.length > 0 && (
            <>
              <Text style={s.label}>
                Margem do ritmo de gastos em pontos percentuais
              </Text>
              <Choices
                items={['5', '10', '15']}
                value={margin}
                change={setMargin}
              />
            </>
          )}
        </>
      )}
      {limits.map((b) => {
        const p = pace(
          totals(rows.filter((e) => e.category === b.category)).spent,
          b.limit,
          Number(margin),
        );
        return p.fast && p.actual < 100 ? (
          <Text key={b.category} style={[s.label, { color: color.dark }]}>
            Ritmo de gastos · {b.category} · {Math.floor(p.actual)}% consumidos
            em {Math.round(p.expected)}% do mês. Nesse ritmo, o limite será
            atingido no dia {p.end}.
          </Text>
        ) : null;
      })}
      {radar(entries).map(({ last, avg, increase }) => (
        <Text style={[s.label, { color: color.warning }]} key={last.id}>
          {last.title} subiu {increase}% ·{' '}
          {amount(last.cents - (last.rebate || 0))} ante média de {amount(avg)}
        </Text>
      ))}
      <LinkText
        label="E se eu comprar? Simular despesa"
        press={() =>
          router.push({ pathname: '/despesa', params: { simulate: '1' } })
        }
      />
    </Card>
  );
}

export function Simulation({
  base,
  mode,
  count,
  card,
}: {
  base: Entry;
  mode: string;
  count: number;
  card?: Credit;
}) {
  const { s, color } = useTheme(),
    { accounts, entries, amount } = useLedger();
  let draft: Entry[];
  try {
    draft = schedule(base, mode, count, card);
  } catch {
    return <Text style={s.muted}>Confira a quantidade de parcelas.</Text>;
  }
  return (
    <Card>
      <Text style={s.label}>Saldo previsto · antes → depois</Text>
      {simulate(accounts, entries, draft).map((p) => (
        <Text
          key={p.month}
          style={[s.label, (p.cash < 0 || p.high) && { color: color.warning }]}
        >
          {monthName(p.month)} · {amount(p.before)} → {amount(p.cash)}
          {p.cash < 0 ? ' · negativo' : ''}
          {p.high
            ? p.income
              ? ' · acima de 80% da renda'
              : ' · sem renda prevista'
            : ''}
        </Text>
      ))}
      <Text style={s.muted}>
        Todas as contas · seis meses a partir de hoje. Parcelas posteriores
        ficam fora desta janela. Nenhum dado salvo.
      </Text>
    </Card>
  );
}
