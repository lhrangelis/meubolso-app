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
import { parseCents } from '../domain/ledger';
import { useLedger } from '../state/ledger';
import { Action, Icon, s } from '../ui';

export default function Expense() {
  const [value, setValue] = useState('');
  const [title, setTitle] = useState('');
  const [error, setError] = useState(false);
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
    add({ id: String(at), title: title.trim() || 'Despesa', cents, at });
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
              hitSlop={12}
              onPress={goBack}
            >
              <Icon name="back" />
            </Pressable>
            <Text style={s.title}>Nova despesa</Text>
          </View>
          <Text style={s.muted}>Conta pessoal · Demonstração</Text>
          <Text style={s.body}>Valor em reais</Text>
          <TextInput
            style={[s.field, { fontSize: 30 }]}
            accessibilityLabel="Valor em reais"
            keyboardType="decimal-pad"
            placeholder="0,00"
            placeholderTextColor="#697871"
            value={value}
            onChangeText={(v) => {
              setValue(v);
              setError(false);
            }}
          />
          {error && (
            <Text accessibilityRole="alert" style={{ color: '#A33219' }}>
              Use um valor positivo sem separador de milhar, como 45,00.
            </Text>
          )}
          <Text style={s.body}>Descrição (opcional)</Text>
          <TextInput
            accessibilityLabel="Descrição"
            style={s.field}
            placeholder="Ex. Almoço"
            placeholderTextColor="#697871"
            maxLength={60}
            value={title}
            onChangeText={setTitle}
          />
          <Action label="Salvar despesa" press={save} />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
