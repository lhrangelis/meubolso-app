import { useState } from 'react';
import {
  Modal,
  View,
  Text,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { normalize, withCategory } from './domain/ledger';
import { useLedger } from './state/ledger';
import { Action, s, color } from './ui';
import { Input, LinkText, ErrorText } from './shared';

export function CategoryEditor({
  selected,
  current,
}: {
  current: string;
  selected: (v: string) => void;
}) {
  const { custom, categoryNames, set, status, locked } = useLedger();
  const [opened, open] = useState(false);
  const [previous, rename] = useState<string>();
  const [value, change] = useState('');
  const [message, warn] = useState('');
  const [busy, wait] = useState(false);
  function start(old?: string) {
    rename(old);
    change(old ?? '');
    warn('');
    open(true);
  }
  async function save() {
    const name = value.trim().replace(/\s+/g, ' ');
    if (!name || name.length > 28) return warn('Use entre 1 e 28 caracteres.');
    if (
      normalize(name) === 'todas' ||
      categoryNames.some(
        (c) => c !== previous && normalize(c) === normalize(name),
      )
    )
      return warn('Escolha outro nome para a categoria.');
    if (previous === name) {
      open(false);
      return;
    }
    wait(true);
    const ok = await set((d) => withCategory(d, previous, name));
    wait(false);
    if (ok) {
      if (!previous || current === previous) selected(name);
      open(false);
    }
  }
  return (
    <>
      <LinkText label="Gerenciar categorias" press={() => start()} />
      <Modal
        transparent
        animationType="fade"
        visible={
          !locked && opened && status !== 'failed' && status !== 'conflict'
        }
        onRequestClose={() => {
          if (!busy) open(false);
        }}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={{
            flex: 1,
            backgroundColor: '#17212B66',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 18,
          }}
        >
          <View
            style={[s.card, { width: '100%', maxWidth: 466, maxHeight: '84%' }]}
          >
            <ScrollView
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{ padding: 20, gap: 16 }}
            >
              <Text style={s.title}>
                {previous ? 'Renomear categoria' : 'Categorias pessoais'}
              </Text>
              <Input
                label={previous ? 'Novo nome' : 'Nova categoria'}
                value={value}
                change={change}
                placeholder="Ex. Saúde"
              />
              {previous && (
                <Text style={s.muted}>
                  Os lançamentos e orçamentos de {previous} também receberão o
                  novo nome.
                </Text>
              )}
              <ErrorText text={message} />
              {busy ? (
                <Text style={s.muted}>Salvando…</Text>
              ) : (
                <>
                  <Action
                    label={previous ? 'Salvar nome' : 'Criar e selecionar'}
                    plus={!previous}
                    press={save}
                  />
                  {!previous &&
                    custom.map((c) => (
                      <View
                        style={[s.spread, s.line, { paddingTop: 9 }]}
                        key={c}
                      >
                        <Text style={[s.body, { flexShrink: 1 }]}>{c}</Text>
                        <LinkText label="Renomear" press={() => start(c)} />
                      </View>
                    ))}
                  <View
                    style={{
                      alignItems: 'center',
                      backgroundColor: color.paper,
                    }}
                  >
                    <LinkText label="Cancelar" press={() => open(false)} />
                  </View>
                </>
              )}
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </>
  );
}
