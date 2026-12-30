import { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Card, LinkText, Page, Period } from '@/components/shared';
import { useTheme } from '@/state/theme';
import { useLedger } from '@/state/ledger';
import { financialCalendar, type CalendarDay, type CalendarEvent } from '@/domain/calendar';
import { calendarDay, current, dateText, dueTime, localTime, monthOf } from '@/domain/ledger';

const week = [
  ['D', 'domingo'], ['S', 'segunda-feira'], ['T', 'terça-feira'], ['Q', 'quarta-feira'],
  ['Q', 'quinta-feira'], ['S', 'sexta-feira'], ['S', 'sábado'],
];
const states = {
  in: ['Recebido', 'A receber'], out: ['Pago', 'A pagar'], move: ['Transferido', 'Transferência prevista'],
  close: ['Fechado', 'Últimas compras desta fatura'], goal: ['Concluída', 'Falta juntar'],
} as const;
const dayText = (day: string) => dateText(localTime(day));

export default function Calendar() {
  const { s, color, accent } = useTheme();
  const { accounts, entries, cards, goals, amount, hidden } = useLedger();
  const [today] = useState(() => calendarDay(Date.now()));
  const [month, change] = useState(current());
  const [picked, pick] = useState(today);
  const view = useMemo(
    () => financialCalendar({ accounts, entries, cards, goals }, month),
    [accounts, entries, cards, goals, month],
  );
  const selected =
    view.days.find((d) => d.day === picked) ?? view.days.find((d) => d.events.length) ?? view.days[0];
  const future = Math.max(12, ...entries.map((e) => monthOf(dueTime(e)) - current()));
  const tints = { in: color.income, out: color.expense, move: color.soft, close: color.warning, goal: accent('#325BBA') };

  function open(event: CalendarEvent) {
    if (event.entry) router.push({ pathname: '/despesa', params: { id: event.entry } });
    else router.navigate(event.kind === 'goal' ? '/planejamento' : '/contas');
  }
  function cell(item: CalendarDay) {
    const active = item.day === selected.day;
    const isToday = item.day === view.today;
    const negative = !hidden && item.day >= view.today && item.closing < 0;
    const count = item.events.length;
    // Um ponto por tipo. O contorno indica o que ainda está previsto.
    const marks = [...new Map(item.events.map((e) => [e.kind + e.pending, e])).values()].slice(0, 4);
    return (
      <Pressable
        key={item.day}
        accessibilityRole="button"
        accessibilityState={{ selected: active }}
        accessibilityLabel={
          dayText(item.day) + (isToday ? ', hoje' : '') + ', ' +
          (count === 0 ? 'sem eventos' : count === 1 ? '1 evento' : count + ' eventos') +
          (negative ? ', saldo previsto negativo' : '')
        }
        onPress={() => pick(item.day)}
        style={{
          width: '14.28%',
          minHeight: 48,
          alignItems: 'center',
          justifyContent: 'center',
          gap: 5,
          borderRadius: 10,
          borderWidth: 1,
          borderColor: active ? color.brand : 'transparent',
          backgroundColor: active ? color.mint : negative ? color.paleRed : 'transparent',
        }}
      >
        <Text
          style={{
            fontSize: 15,
            fontWeight: isToday || active ? '700' : '500',
            color: negative ? color.expense : isToday || active ? color.dark : color.ink,
          }}
        >
          {Number(item.day.slice(8))}
        </Text>
        <View style={{ flexDirection: 'row', gap: 3, height: 7 }}>
          {marks.map((e) => (
            <Mark key={e.kind + e.pending} tint={tints[e.kind]} hollow={e.pending} />
          ))}
        </View>
      </Pressable>
    );
  }
  return (
    <Page title="Calendário" back>
      <Period month={month} future={future} change={change} />
      <View style={[s.card, { padding: 8, gap: 4 }]}>
        <View style={{ flexDirection: 'row' }}>
          {week.map(([short, name]) => (
            <Text
              key={name}
              accessibilityLabel={name}
              style={[s.muted, { width: '14.28%', textAlign: 'center', fontSize: 12 }]}
            >
              {short}
            </Text>
          ))}
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 2 }}>
          {Array.from({ length: view.offset }, (_, i) => (
            <View key={i} style={{ width: '14.28%' }} />
          ))}
          {view.days.map(cell)}
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12, padding: 8 }}>
          {([['Entrada', 'in'], ['Saída', 'out'], ['Transferência', 'move'], ['Fechamento', 'close'], ['Meta', 'goal']] as const).map(
            ([label, kind]) => (
              <View key={kind} style={[s.row, { gap: 5 }]}>
                <Mark tint={tints[kind]} />
                <Text style={[s.muted, { fontSize: 12 }]}>{label}</Text>
              </View>
            ),
          )}
          <View style={[s.row, { gap: 5 }]}>
            <Mark tint={color.soft} hollow />
            <Text style={[s.muted, { fontSize: 12 }]}>Previsto</Text>
          </View>
        </View>
      </View>
      <View accessibilityLiveRegion="polite" style={s.spread}>
        <Text style={s.title}>{dayText(selected.day).slice(0, 5)}</Text>
        <Text style={s.muted}>
          {selected.day > view.today || (selected.day === view.today && selected.events.some((e) => e.pending))
            ? 'Saldo previsto '
            : 'Saldo '}
          {amount(selected.closing)}
        </Text>
      </View>
      <View style={[s.card, { paddingHorizontal: 15 }]}>
        {!selected.events.length && (
          <Text style={[s.muted, { paddingVertical: 20 }]}>Nada neste dia.</Text>
        )}
        {selected.events.map((e, i) => (
          <Pressable
            key={e.id}
            accessibilityRole="button"
            onPress={() => open(e)}
            style={[s.row, { flexWrap: 'wrap', paddingVertical: 14, gap: 10 }, i > 0 && s.line]}
          >
            <Mark tint={tints[e.kind]} hollow={e.pending} />
            <View style={{ flex: 1, minWidth: 110, gap: 3 }}>
              <Text style={[s.body, { fontSize: 15 }]}>{e.title}</Text>
              <Text style={[s.muted, e.late && { color: color.expense }]}>
                {e.late ? 'Em atraso' : states[e.kind][e.pending ? 1 : 0]}
              </Text>
            </View>
            {e.kind !== 'close' && !(e.kind === 'goal' && !e.pending) && (
              <Text style={[s.amount, { fontSize: 15, marginLeft: 'auto', color: tints[e.kind] }]}>
                {amount(e.cents)}
              </Text>
            )}
          </Pressable>
        ))}
      </View>
      {(month !== current() || selected.day !== today) && (
        <LinkText
          label="Voltar para hoje"
          press={() => {
            change(current());
            pick(today);
          }}
        />
      )}
      {!hidden && view.lowest && (
        <Card>
          <Text style={s.label}>
            {view.lowest.closing < 0 ? 'Atenção ao saldo previsto' : 'Menor saldo previsto no mês'}
          </Text>
          <Text style={[s.amount, { color: view.lowest.closing < 0 ? color.expense : color.ink }]}>
            {amount(view.lowest.closing)}
          </Text>
          <Text style={s.muted}>
            {view.lowest.day === view.today ? 'Hoje' : 'Em ' + dayText(view.lowest.day)}, somando todas as contas
            e o que já está registrado.
          </Text>
          {view.lateCount > 0 && (
            <Text style={[s.muted, { color: color.expense }]}>
              {view.lateCount === 1 ? '1 pendência em atraso' : view.lateCount + ' pendências em atraso'}
              {view.late ? ' · ' + amount(view.late) : ''}. O valor entra na previsão a partir de hoje.
            </Text>
          )}
        </Card>
      )}
      <Text style={s.muted}>
        Compras no cartão aparecem no vencimento da fatura. A previsão considera só o que já foi registrado.
      </Text>
    </Page>
  );
}

function Mark({ tint, hollow = false }: { tint: string; hollow?: boolean }) {
  return (
    <View
      style={{
        width: 7, height: 7, borderRadius: 4, borderWidth: 1.5, borderColor: tint,
        backgroundColor: hollow ? 'transparent' : tint,
      }}
    />
  );
}
