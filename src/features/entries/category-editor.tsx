import { useState } from 'react';
import {
  Modal,
  View,
  Text,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { type Tag, type Kind, normalize, withCategory } from '@/domain/ledger';
import { useLedger } from '@/state/ledger';
import { useTheme } from '@/state/theme';
import { Action } from '@/components/ui';
import { Appearance, Choices, Input, LinkText, ErrorText } from '@/components/shared';

export function CategoryEditor({
  kind,
  selected,
  current,
}: {
  kind: Kind;
  current: string;
  selected: (v: string) => void;
}) {
  const { s, color } = useTheme();

  const { custom, tags, entries, budgets, set, status, locked } = useLedger();
  const [opened, open] = useState(false);
  const [previous, rename] = useState<string>();
  const [value, change] = useState('');
  const [message, warn] = useState('');
  const [busy, wait] = useState(false);
  const [tag, configure] = useState<Tag>({ name: '', kind });
  const personal = !previous || custom.includes(previous);
  function start(old?: string) {
    configure(tags.find((t) => t.name === old) ?? { name: '', kind });
    rename(old);
    change(old ?? '');
    warn('');
    open(true);
  }
  async function save() {
    const name = value.trim().replace(/\s+/g, ' ');
    if (!name || name.length > 28) return warn('Use entre 1 e 28 caracteres.');
    if (
      ['todas', 'sem vinculo'].includes(normalize(name)) ||
      tags
        .map((t) => t.name)
        .some((c) => c !== previous && normalize(c) === normalize(name))
    )
      return warn('Escolha outro nome para a categoria.');
    if (!personal && name !== previous) return warn('O nome padrão é fixo.');
    wait(true);
    const ok = await set((d) => ({
      ...(name === previous ? d : withCategory(d, previous, name)),
      tags: [
        ...tags
          .filter((t) => t.name !== previous)
          .map((t) =>
            previous && previous !== name && t.parent === previous
              ? { ...t, parent: name }
              : t,
          ),
        { ...tag, name },
      ],
    }));
    wait(false);
    if (ok) {
      if (!previous || current === previous)
        selected(tag.archived ? 'Outros' : name);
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
          !locked &&
          opened &&
          status !== 'migration' &&
          status !== 'failed' &&
          status !== 'conflict'
        }
        onRequestClose={() => {
          if (!busy) open(false);
        }}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={{
            flex: 1,
            backgroundColor: color.overlay,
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
                {previous ? 'Editar categoria' : 'Categorias pessoais'}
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
              <Input
                label="Palavra-chave para classificação automática"
                value={tag.keyword || ''}
                change={(keyword) => configure({ ...tag, keyword })}
              />
              {!tags.some((t) => previous && t.parent === previous) && (
                <>
                  <Text style={s.label}>Categoria principal</Text>
                  <Choices
                    items={[
                      'Sem vínculo',
                      ...tags
                        .filter(
                          (t) =>
                            t.kind === kind &&
                            !t.parent &&
                            !t.archived &&
                            t.name !== previous,
                        )
                        .map((t) => t.name),
                    ]}
                    value={tag.parent || 'Sem vínculo'}
                    change={(v) =>
                      configure({
                        ...tag,
                        parent: v === 'Sem vínculo' ? undefined : v,
                      })
                    }
                  />
                </>
              )}
              <Appearance value={tag} change={configure} />
              {previous && previous !== 'Outros' && (
                <>
                  <LinkText
                    label={
                      tag.archived ? 'Reativar ao salvar' : 'Arquivar ao salvar'
                    }
                    press={() => configure({ ...tag, archived: !tag.archived })}
                  />
                  {personal && (
                    <LinkText
                      danger
                      label="Excluir categoria sem uso"
                      press={async () => {
                        if (
                          entries.some((e) => e.category === previous) ||
                          budgets.some((b) => b.category === previous) ||
                          tags.some((t) => t.parent === previous)
                        )
                          return warn(
                            'Categoria em uso. Reclassifique os lançamentos, limites e subcategorias antes de excluir.',
                          );
                        if (
                          await set((d) => ({
                            ...d,
                            custom: custom.filter((c) => c !== previous),
                            tags: tags.filter((t) => t.name !== previous),
                          }))
                        ) {
                          if (current === previous) selected('Outros');
                          open(false);
                        }
                      }}
                    />
                  )}
                </>
              )}
              <ErrorText text={message} />
              {busy ? (
                <Text style={s.muted}>Salvando…</Text>
              ) : (
                <>
                  <Action
                    label={previous ? 'Salvar categoria' : 'Criar e selecionar'}
                    plus={!previous}
                    press={save}
                  />
                  {!previous &&
                    tags
                      .filter((t) => t.kind === kind)
                      .map(({ name: c, archived, parent }) => (
                        <View
                          style={[s.spread, s.line, { paddingTop: 9 }]}
                          key={c}
                        >
                          <Text style={[s.body, { flexShrink: 1 }]}>
                            {parent ? parent + ' › ' : ''}
                            {c}
                            {archived ? ' (arquivada)' : ''}
                          </Text>
                          <LinkText label="Editar" press={() => start(c)} />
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
