import { useState } from 'react';
import { Platform, Text } from 'react-native';
import { getDocumentAsync } from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import { shareAsync } from 'expo-sharing';
import { useLedger } from './state/ledger';
import {
  parseStatement,
  report,
  dateText,
  beforeOpening,
  type Entry,
} from './domain/ledger';
import { LinkText, Card, AccountPicker } from './shared';
import { useTheme } from './theme';
import { Action } from './ui';
export function Files({ rows }: { rows: Entry[] }) {
  const { s } = useTheme();

  const { entries, accounts, tags, set, amount } = useLedger();
  const [account, pick] = useState(''),
    [preview, show] = useState<ReturnType<typeof parseStatement>>(),
    [message, warn] = useState('');
  const source =
    accounts.find((a) => !a.archived && a.id === account)?.id ||
    accounts.find((a) => !a.archived)!.id;
  async function load() {
    show(undefined);
    warn('');
    try {
      const result = await getDocumentAsync({ copyToCacheDirectory: true });
      if (result.canceled) return;
      const asset = result.assets[0];
      if ((asset.size || 0) > 2000000) return warn('Limite de 2 MB.');
      const text = asset.file
        ? await asset.file.text()
        : await new File(asset.uri).text();
      const data = parseStatement(text, source, entries, tags);
      if (data.rows.some((e) => beforeOpening(accounts, e.at, source)))
        return warn('Há datas anteriores à referência da conta.');
      show(data);
    } catch (e) {
      warn(e instanceof Error ? e.message : 'Não foi possível ler o arquivo.');
    }
  }
  async function download() {
    const csv = '\ufeff' + report(rows);
    try {
      if (Platform.OS === 'web') {
        const link = document.createElement('a');
        link.download = 'extrato.csv';
        link.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 1000);
      } else {
        const file = new File(Paths.cache, 'extrato-' + Date.now() + '.csv');
        file.create();
        try {
          file.write(csv);
          await shareAsync(file.uri, { mimeType: 'text/csv' });
        } finally {
          file.delete();
        }
      }
    } catch {
      warn('Não foi possível compartilhar o relatório.');
    }
  }
  return (
    <Card>
      <LinkText
        label={'Exportar seleção em CSV (' + rows.length + ')'}
        press={download}
      />
      <Text style={s.label}>Importar para</Text>
      <AccountPicker
        id={source}
        change={(v) => {
          pick(v);
          show(undefined);
        }}
      />
      <Text style={s.muted}>
        OFX ou CSV em UTF-8 com data, descrição e valor. Use valores negativos
        para despesas. Exemplo: 15/03/2026;Mercado;-95,10
      </Text>
      <LinkText label="Escolher CSV ou OFX" press={load} />
      {!!message && <Text style={s.muted}>{message}</Text>}
      {preview && (
        <>
          <Text style={s.body}>
            {preview.rows.length} novos · {preview.duplicates} possíveis
            duplicatas ignoradas
          </Text>
          {preview.rows.map((e) => (
            <Text key={e.id} style={s.muted}>
              {dateText(e.at)} · {e.title} · {e.category} ·{' '}
              {amount(e.kind === 'Despesa' ? -e.cents : e.cents)}
            </Text>
          ))}
          {!!preview.rows.length && (
            <Action
              label="Confirmar importação"
              press={async () => {
                if (
                  await set((d) => ({
                    ...d,
                    entries: [...preview.rows, ...d.entries].sort(
                      (a, b) => b.at - a.at,
                    ),
                  }))
                ) {
                  show(undefined);
                  warn('Importação concluída. Confira o mês correspondente.');
                }
              }}
            />
          )}
          <LinkText label="Cancelar" press={() => show(undefined)} />
        </>
      )}
    </Card>
  );
}
