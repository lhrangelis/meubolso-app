import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import Svg, { Path } from 'react-native-svg';
import { useLedger } from '../state/ledger';
import { money, opening, totals } from '../domain/ledger';
import { Action, Icon, s } from '../ui';

export default function Home() {
  const { entries, reset } = useLedger();
  const [hidden, setHidden] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const { balance, spent } = totals(entries);
  const amount = (value: number) => (hidden ? '••••' : money(value));
  return (
    <SafeAreaView style={s.page}>
      <ScrollView contentContainerStyle={s.wrap}>
        <View style={s.spread}>
          <View style={s.row}>
            <View
              style={{
                backgroundColor: '#154D41',
                borderRadius: 12,
                padding: 8,
              }}
            >
              <Icon name="bank" color="#B6EF99" />
            </View>
            <Text style={s.title}>Finanças</Text>
          </View>
          <Text style={[s.muted, { fontWeight: '600' }]}>Demonstração</Text>
        </View>
        <View
          style={{
            backgroundColor: '#103E35',
            borderRadius: 24,
            padding: 22,
            overflow: 'hidden',
          }}
        >
          <Svg
            width={180}
            height={180}
            style={{ position: 'absolute', right: -42, top: -10 }}
          >
            {Array.from({ length: 13 }, (_, i) => (
              <Path
                key={i}
                d={`M ${75 + i * 8} -5 C 180 70, ${i * 8 - 20} 82, 185 ${115 + i * 6}`}
                fill="none"
                stroke="#B6EF99"
                strokeOpacity={0.18}
              />
            ))}
          </Svg>
          <View style={s.spread}>
            <Text style={{ color: '#D8EBE1', fontSize: 16 }}>
              Saldo disponível
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={
                hidden ? 'Mostrar valores' : 'Ocultar valores'
              }
              hitSlop={12}
              onPress={() => setHidden(!hidden)}
            >
              <Icon name={hidden ? 'hidden' : 'eye'} color="white" />
            </Pressable>
          </View>
          <Text
            adjustsFontSizeToFit
            numberOfLines={1}
            style={{
              fontSize: 38,
              color: 'white',
              letterSpacing: -1.3,
              fontWeight: '700',
              marginTop: 10,
              marginBottom: 26,
            }}
          >
            {amount(balance)}
          </Text>
          <View
            style={[
              s.spread,
              {
                borderTopWidth: 1,
                borderColor: '#40665B',
                paddingTop: 16,
                flexWrap: 'wrap',
              },
            ]}
          >
            <Text style={{ color: '#D8EBE1' }}>Despesas da sessão</Text>
            <Text style={{ fontSize: 16, color: '#C2F4AB', fontWeight: '600' }}>
              {amount(spent)}
            </Text>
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
        <View style={[s.spread, { marginTop: 10 }]}>
          <Text style={s.title}>Extrato</Text>
          <Text style={s.muted}>Conta pessoal</Text>
        </View>
        <View>
          {entries.map((item) => (
            <View
              key={item.id}
              style={[
                s.row,
                {
                  paddingVertical: 15,
                  borderBottomWidth: 1,
                  borderColor: '#DEE4DF',
                },
              ]}
            >
              <View
                style={{
                  padding: 11,
                  backgroundColor: '#F9E7DC',
                  borderRadius: 22,
                }}
              >
                <Icon name="out" color="#A34B29" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.body}>{item.title}</Text>
                <Text style={s.muted}>
                  {new Date(item.at).toLocaleTimeString('pt-BR', {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </Text>
              </View>
              <Text style={s.body}>{amount(-item.cents)}</Text>
            </View>
          ))}
          <View style={[s.row, { paddingVertical: 16 }]}>
            <View
              style={{
                padding: 11,
                backgroundColor: '#E3EDE5',
                borderRadius: 22,
              }}
            >
              <Icon name="bank" />
            </View>
            <Text style={[s.body, { flex: 1 }]}>Saldo inicial</Text>
            <Text style={s.body}>{amount(opening)}</Text>
          </View>
        </View>
        <Text style={s.muted}>
          Dados fictícios. Ao recarregar o app, a conta volta ao saldo inicial.
        </Text>
        {entries.length > 0 && (
          <View style={s.row}>
            <Pressable
              accessibilityRole="button"
              hitSlop={10}
              onPress={() => {
                if (confirm) reset();
                setConfirm(!confirm);
              }}
            >
              <Text style={s.body}>
                {confirm ? 'Apagar despesas?' : 'Reiniciar demonstração'}
              </Text>
            </Pressable>
            {confirm && (
              <Pressable
                accessibilityRole="button"
                hitSlop={8}
                onPress={() => setConfirm(false)}
              >
                <Text style={s.muted}>Cancelar</Text>
              </Pressable>
            )}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
