import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { router } from 'expo-router';
import { useLedger } from '../state/ledger';
import { money, opening, totals, type Entry } from '../domain/ledger';
import { Brand, Action, Icon, s, color, categories } from '../ui';

function Ribbon() {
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
          stroke="#91DDC8"
          strokeOpacity={0.56}
          strokeWidth={1.25}
        />
      ))}
    </Svg>
  );
}
function Movement({ entry, hidden }: { entry?: Entry; hidden: boolean }) {
  const icon = entry
    ? categories[entry.category]
    : { name: 'bank' as const, bg: color.mint, fg: color.dark };
  const time = entry
    ? new Date(entry.at).toLocaleTimeString('pt-BR', {
        hour: '2-digit',
        minute: '2-digit',
      })
    : '';
  return (
    <View style={[s.row, { paddingVertical: 17, flexWrap: 'wrap' }]}>
      <View style={[s.square, { backgroundColor: icon.bg }]}>
        <Icon name={icon.name} tint={icon.fg} />
      </View>
      <View style={{ flex: 1, minWidth: 90, gap: 3 }}>
        <Text style={s.body}>{entry?.title ?? 'Saldo inicial'}</Text>
        <Text style={[s.muted, { fontSize: 13 }]}>
          {entry ? entry.category + ' · ' + time : 'Conta pessoal'}
        </Text>
      </View>
      <Text
        style={[
          s.amount,
          { color: entry ? color.expense : color.ink, marginLeft: 'auto' },
        ]}
      >
        {hidden ? '••••' : money(entry ? -entry.cents : opening)}
      </Text>
    </View>
  );
}
export default function Home() {
  const { entries, reset } = useLedger();
  const [hidden, setHidden] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const { balance, spent } = totals(entries);
  const amount = (cents: number) => (hidden ? '••••' : money(cents));
  return (
    <SafeAreaView style={s.page}>
      <ScrollView contentContainerStyle={s.wrap}>
        <Brand />
        <View style={[s.card, { padding: 20, marginTop: 6 }]}>
          <Ribbon />
          <View style={[s.row, { gap: 6 }]}>
            <Text style={[s.muted, { fontWeight: '500', fontSize: 15 }]}>
              Saldo disponível
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={
                hidden ? 'Mostrar valores' : 'Ocultar valores'
              }
              hitSlop={10}
              style={{ padding: 4 }}
              onPress={() => setHidden(!hidden)}
            >
              <Icon
                name={hidden ? 'hidden' : 'eye'}
                size={19}
                tint={color.soft}
              />
            </Pressable>
          </View>
          <Text
            adjustsFontSizeToFit
            numberOfLines={1}
            style={[
              s.amount,
              {
                fontSize: 37,
                letterSpacing: -1.4,
                marginTop: 5,
                marginBottom: 24,
              },
            ]}
          >
            {amount(balance)}
          </Text>
          <View style={[s.line, s.row, { paddingTop: 17, flexWrap: 'wrap' }]}>
            <View style={{ flex: 1, minWidth: 96, gap: 6 }}>
              <Text style={s.muted}>Saldo inicial</Text>
              <Text style={s.amount}>{amount(opening)}</Text>
            </View>
            <View
              style={{
                flex: 1,
                minWidth: 96,
                gap: 6,
                paddingLeft: 16,
                borderLeftWidth: 1,
                borderColor: color.line,
              }}
            >
              <Text style={s.muted}>Despesas</Text>
              <Text
                style={[s.amount, { color: spent ? color.expense : color.ink }]}
              >
                {amount(spent)}
              </Text>
            </View>
          </View>
        </View>
        <Action
          plus
          label="Nova despesa"
          press={() => {
            setConfirm(false);
            router.push('/despesa');
          }}
        />
        <View style={[s.spread, { marginTop: 12 }]}>
          <Text style={s.title}>Extrato</Text>
          <Text style={s.muted}>
            {entries.length + 1} {entries.length ? 'lançamentos' : 'lançamento'}
          </Text>
        </View>
        <View style={[s.card, { paddingHorizontal: 16, marginTop: -6 }]}>
          {entries.map((item) => (
            <View key={item.id}>
              <Movement entry={item} hidden={hidden} />
              <View style={s.line} />
            </View>
          ))}
          <Movement hidden={hidden} />
        </View>
        <Text
          style={[
            s.muted,
            { textAlign: 'center', fontSize: 13, paddingHorizontal: 8 },
          ]}
        >
          Os dados são fictícios e serão apagados ao recarregar o aplicativo.
        </Text>
        {entries.length > 0 &&
          (confirm ? (
            <View style={[s.card, { padding: 18, gap: 16 }]}>
              <Text style={s.body}>Apagar as despesas da demonstração?</Text>
              <View style={s.spread}>
                <Pressable
                  accessibilityRole="button"
                  hitSlop={10}
                  onPress={() => setConfirm(false)}
                >
                  <Text style={s.label}>Cancelar</Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  hitSlop={10}
                  onPress={() => {
                    reset();
                    setConfirm(false);
                  }}
                >
                  <Text style={[s.label, { color: color.expense }]}>
                    Apagar despesas
                  </Text>
                </Pressable>
              </View>
            </View>
          ) : (
            <Pressable
              accessibilityRole="button"
              style={[s.row, { alignSelf: 'center', padding: 10, gap: 7 }]}
              onPress={() => setConfirm(true)}
            >
              <Icon name="reset" size={17} tint={color.dark} />
              <Text style={[s.label, { color: color.dark }]}>
                Reiniciar demonstração
              </Text>
            </Pressable>
          ))}
      </ScrollView>
    </SafeAreaView>
  );
}
