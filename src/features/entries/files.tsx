import { useState } from 'react';
import { Platform, Text } from 'react-native';
import { getDocumentAsync } from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import { exportFile, useTransfer } from './transfers';
import { finishImport, step, TransferError } from '@/domain/transfers';
import { useLedger } from '@/state/ledger';
import {
  parseStatement,
  hasDuplicates,
  report,
  dateText,
  beforeOpening,
  type Entry,
} from '@/domain/ledger';
import { LinkText, Card, AccountPicker } from '@/components/shared';
import { useTheme } from '@/state/theme';
import { Action } from '@/components/ui';
export function Files({ rows }: { rows: Entry[] }) {
  const { s } = useTheme();

  const { entries, accounts, tags, set, amount } = useLedger();
  const [account, pick] = useState(''),
    [preview, show] = useState<ReturnType<typeof parseStatement>>();
  const { busy, message, warn, run } = useTransfer();
  const source =
    accounts.find((a) => !a.archived && a.id === account)?.id ||
    accounts.find((a) => !a.archived)!.id;
  function load() {
    return run('Selecionando arquivo…', async () => {
      const result = await step('pick', () =>
        getDocumentAsync({
          copyToCacheDirectory: Platform.OS !== 'android',
          base64: false,
        }),
      );
      if (result.canceled || !result.assets.length) return;
      const asset = result.assets[0];
      const text = await step('read', async () => {
        const file = asset.file ?? new File(asset.uri);
        try {
          if ((asset.size ?? file.size) > 2000000)
            throw new TransferError('Limite de 2 MB.');
          return await file.text();
        } finally {
          if (asset.file) URL.revokeObjectURL(asset.uri);
          else if (
            Platform.OS === 'ios' &&
            file instanceof File &&
            file.uri.startsWith(Paths.cache.uri)
          ) {
            try {
              file.delete();
            } catch {
              if (__DEV__) console.warn('[arquivos] limpeza pendente');
            }
          }
        }
      });
      if (!text.trim()) return 'O arquivo selecionado está vazio.';
      if (text.includes('\uFFFD'))
        return 'Salve o arquivo em UTF-8 e tente novamente.';
      const data = await step('format', () =>
        parseStatement(text, source, entries, tags),
      );
      if (data.rows.some((e) => beforeOpening(accounts, e.at, source)))
        return 'Há datas anteriores à referência da conta.';
      show(data);
    });
  }
  function download() {
    return run('Gerando CSV…', async () => {
      const csv = await step('csv', () => '\ufeff' + report(rows));
      if (Platform.OS !== 'web') return exportFile('csv', csv);
      return step('csv', () => {
        const link = document.createElement('a');
        link.download = 'extrato.csv';
        link.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
        try {
          link.click();
        } finally {
          setTimeout(() => URL.revokeObjectURL(link.href), 1000);
        }
        return 'Download solicitado.';
      });
    });
  }
  function confirm() {
    if (!preview) return;
    return run('Importando…', () =>
      step('save', async () => {
        await finishImport(() =>
          set((d) => {
            if (
              !d.accounts.some((a) => a.id === source && !a.archived) ||
              preview.rows.some(
                (e) =>
                  e.account !== source ||
                  beforeOpening(d.accounts, e.at, source),
              ) ||
              hasDuplicates(preview.rows, d.entries)
            )
              throw new TransferError(
                'A conta ou o extrato mudou. Cancele e selecione o arquivo novamente.',
              );
            return {
              ...d,
              entries: [...preview.rows, ...d.entries].sort(
                (a, b) => b.at - a.at,
              ),
            };
          }),
        );
        show(undefined);
        return 'Importação concluída. Confira o mês correspondente.';
      }),
    );
  }
  return (
    <Card>
      <LinkText
        label={'Exportar seleção em CSV (' + rows.length + ')'}
        disabled={busy}
        press={download}
      />
      <Text style={s.label}>Importar para</Text>
      <AccountPicker
        id={source}
        change={(v) => {
          if (busy) return;
          warn('');
          pick(v);
          show(undefined);
        }}
      />
      <Text style={s.muted}>
        OFX ou CSV em UTF-8 com data, descrição e valor. Use valores negativos
        para despesas. Exemplo: 15/03/2026;Mercado;-95,10
      </Text>
      {!preview && (
        <LinkText disabled={busy} label="Escolher CSV ou OFX" press={load} />
      )}
      {!!message && (
        <Text accessibilityLiveRegion="polite" style={s.muted}>
          {message}
        </Text>
      )}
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
              disabled={busy}
              press={confirm}
            />
          )}
          <LinkText
            disabled={busy}
            label="Cancelar"
            press={() => {
              warn('');
              show(undefined);
            }}
          />
        </>
      )}
    </Card>
  );
}
