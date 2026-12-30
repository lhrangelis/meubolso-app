import { useState } from 'react';
import { Text, View } from 'react-native';
import { useLedger } from '@/state/ledger';
import { useTheme } from '@/state/theme';
import { Input, LinkText, ErrorText, Choices } from '@/components/shared';
import { normalize } from '@/domain/ledger';

export function Labels({
  value,
  change,
}: {
  value: string[];
  change: (v: string[]) => void;
}) {
  const { labels = [], set } = useLedger(),
    { s } = useTheme();
  const [open, show] = useState(false),
    [id, edit] = useState(''),
    [name, type] = useState(''),
    [error, warn] = useState(''),
    [confirm, ask] = useState(false);
  async function save(remove = false) {
    const text = name.trim().replace(/^#+/, '').trim();
    if (
      !remove &&
      (!text ||
        text.length > 32 ||
        labels.some(
          (l) => l.id !== id && normalize(l.name) === normalize(text),
        ))
    )
      return warn('Use um nome único de até 32 caracteres.');
    if (remove && !confirm) return ask(true);
    const key = id || String(Date.now());
    if (
      await set((d) => ({
        ...d,
        labels: [
          ...labels.filter((l) => l.id !== id),
          ...(remove ? [] : [{ id: key, name: text }]),
        ],
        entries: remove
          ? d.entries.map((e) =>
              e.labels?.includes(id)
                ? { ...e, labels: e.labels.filter((v) => v !== id) }
                : e,
            )
          : d.entries,
      }))
    ) {
      change(
        remove ? value.filter((v) => v !== id) : [...new Set([...value, key])],
      );
      edit('');
      type('');
      warn('');
      ask(false);
      show(false);
    }
  }
  return (
    <View style={{ gap: 8 }}>
      <LinkText
        label={
          open ? 'Fechar tags' : 'Tags e centros de custo · ' + value.length
        }
        press={() => show(!open)}
      />
      {open && (
        <>
          {labels.map((l) => (
            <View key={l.id} style={s.spread}>
              <Choices
                items={['#' + l.name]}
                value={value.includes(l.id) ? '#' + l.name : ''}
                change={() =>
                  change(
                    value.includes(l.id)
                      ? value.filter((i) => i !== l.id)
                      : [...value, l.id],
                  )
                }
              />
              <LinkText
                label="Editar"
                press={() => {
                  edit(l.id);
                  type(l.name);
                  ask(false);
                }}
              />
            </View>
          ))}
          <Input
            label={id ? 'Renomear tag' : 'Nova tag'}
            value={name}
            change={type}
            placeholder="Viagem2026"
          />
          <ErrorText text={error} />
          <LinkText label="Salvar e selecionar" press={() => save()} />
          {!!id && (
            <>
              <Text style={s.muted}>
                A exclusão remove apenas o vínculo com os lançamentos.
              </Text>
              <LinkText
                danger
                label={confirm ? 'Confirmar exclusão' : 'Excluir tag'}
                press={() => save(true)}
              />
              <LinkText
                label="Cancelar edição"
                press={() => {
                  edit('');
                  type('');
                  ask(false);
                }}
              />
            </>
          )}
        </>
      )}
    </View>
  );
}
