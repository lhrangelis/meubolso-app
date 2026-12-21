import { useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { categoryNames, type Category, parseCents } from '../domain/ledger';
import { useLedger } from '../state/ledger';
import { Action, Icon, s, categories, color } from '../ui';

export default function Expense() {
  const [value, setValue] = useState('');
  const [title, setTitle] = useState('');
  const [error, setError] = useState(false);
  const [category, setCategory] = useState<Category>('Outros');
  const [focus, setFocus] = useState('');
  const saving = useRef(false);
  const { add } = useLedger();
  const goBack = () =>
    router.canGoBack() ? router.back() : router.replace('/');
  function save() {
    if (saving.current) return;
    const cents = parseCents(value);
    if (cents === null) {
      setError(true);
      return;
    }
    saving.current = true;
    const at = Date.now();
    add({
      id: String(at),
      category,
      title: title.trim() || 'Despesa',
      cents,
      at,
    });
    goBack();
  }
  return (
    <SafeAreaView style={s.page}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={s.wrap}
        >
          <View style={s.row}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Voltar"
              hitSlop={6}
              style={[
                s.square,
                {
                  backgroundColor: color.paper,
                  borderWidth: 1,
                  borderColor: color.line,
                },
              ]}
              onPress={goBack}
            >
              <Icon name="back" />
            </Pressable>
            <Text style={s.title}>Nova despesa</Text>
          </View>
          <View
            style={[
              s.card,
              {
                padding: 20,
                gap: 12,
                borderColor: error
                  ? color.expense
                  : focus === 'amount'
                    ? color.brand
                    : color.line,
              },
            ]}
          >
            <Text style={s.label}>Valor da despesa</Text>
            <View style={[s.row, { gap: 8 }]}>
              <Text style={[s.title, { color: color.brand, fontSize: 26 }]}>
                R$
              </Text>
              <TextInput
                style={[
                  s.amount,
                  { flex: 1, fontSize: 34, padding: 0, outlineWidth: 0 },
                ]}
                accessibilityLabel="Valor em reais"
                keyboardType="decimal-pad"
                placeholder="0,00"
                placeholderTextColor="#82909B"
                value={value}
                onFocus={() => setFocus('amount')}
                onBlur={() => setFocus('')}
                onChangeText={(v) => {
                  setValue(v);
                  setError(false);
                }}
              />
            </View>
            {error && (
              <Text accessibilityRole="alert" style={{ color: color.expense }}>
                Digite um valor positivo sem separador de milhar, como 45,00.
              </Text>
            )}
            <View style={[s.row, s.line, { paddingTop: 14, gap: 8 }]}>
              <Icon name="bank" tint={color.soft} size={18} />
              <Text style={s.muted}>Conta pessoal</Text>
            </View>
          </View>
          <View style={{ gap: 10 }}>
            <Text style={s.label}>
              Descrição{' '}
              <Text style={[s.muted, { fontWeight: '400' }]}>(opcional)</Text>
            </Text>
            <TextInput
              accessibilityLabel="Descrição"
              style={[
                s.field,
                { outlineWidth: 0 },
                focus === 'title' && { borderColor: color.brand },
              ]}
              onFocus={() => setFocus('title')}
              onBlur={() => setFocus('')}
              placeholder="Ex. Almoço"
              placeholderTextColor={color.soft}
              maxLength={60}
              value={title}
              onChangeText={setTitle}
            />
          </View>
          <View style={{ gap: 10 }}>
            <Text style={s.label}>Categoria</Text>
            <View
              accessibilityRole="radiogroup"
              style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}
            >
              {categoryNames.map((label) => {
                const selected = label === category;
                return (
                  <Pressable
                    key={label}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: selected }}
                    onPress={() => setCategory(label)}
                    style={[
                      s.row,
                      {
                        flexBasis: '46%',
                        flexGrow: 1,
                        minWidth: 124,
                        minHeight: 52,
                        padding: 10,
                        gap: 7,
                        borderWidth: 1,
                        borderColor: selected ? color.brand : color.line,
                        backgroundColor: selected ? color.mint : color.paper,
                        borderRadius: 12,
                      },
                    ]}
                  >
                    <Icon
                      name={categories[label].name}
                      tint={selected ? color.dark : color.soft}
                      size={18}
                    />
                    <Text
                      style={[
                        s.label,
                        {
                          flexShrink: 1,
                          color: selected ? color.dark : color.ink,
                        },
                      ]}
                    >
                      {label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
          <Action label="Salvar despesa" press={save} />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
