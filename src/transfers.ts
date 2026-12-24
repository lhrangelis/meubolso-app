import { useState, useSyncExternalStore } from 'react';
import { AppState, Platform } from 'react-native';
import { Directory, File, Paths } from 'expo-file-system';
import { isAvailableAsync, shareAsync } from 'expo-sharing';
import { printToFileAsync } from 'expo-print';
import {
  exclusive,
  observeTransfers,
  processing,
  retention,
  shareFile,
  waitForCsvTap,
  step,
  TransferError,
} from './domain/transfers';

export function useTransfer() {
  const busy = useSyncExternalStore(observeTransfers, processing, () => false);
  const [message, warn] = useState('');
  function run(progress: string, operation: () => Promise<string | void>) {
    return exclusive(async () => {
      warn(progress);
      try {
        warn((await operation()) || '');
      } catch (error) {
        warn(
          error instanceof TransferError
            ? error.message
            : 'Operação interrompida. Tente novamente.',
        );
      }
    });
  }
  return { busy, message, warn, run };
}

function remove(file: File) {
  try {
    if (file.exists) file.delete();
  } catch {
    if (__DEV__) console.warn('[arquivos] limpeza do cache pendente');
  }
}

export async function exportFile(type: 'csv' | 'pdf', content: string) {
  const pdf = type === 'pdf';
  const started = Date.now();
  await shareFile(
    () =>
      step(type, async () => {
        const dir = new Directory(Paths.cache, 'meubolso-exports');
        dir.create({ idempotent: true });
        // Recover leftovers after process termination. Only sweep our own files.
        for (const old of dir.list()) {
          if (
            old instanceof File &&
            /^extrato-\d+\.(csv|pdf)$/.test(old.name) &&
            Number(old.name.slice(8, -4)) < Date.now() - retention
          )
            remove(old);
        }
        const file = new File(dir, 'extrato-' + Date.now() + '.' + type);
        let original: File | undefined;
        try {
          if (pdf) {
            // Expo Go on Android renders into the host cache, outside Paths.cache.
            const android = Platform.OS === 'android';
            const result = await printToFileAsync({
              html: content,
              base64: android,
            });
            if (result.uri.startsWith(Paths.cache.uri))
              original = new File(result.uri);
            if (!result.numberOfPages) throw Error();
            if (android) {
              if (!result.base64?.startsWith('JVBER')) throw Error();
              await file.write(result.base64, { encoding: 'base64' });
            } else {
              await new File(result.uri).copy(file);
            }
          } else {
            await file.write(content);
          }
          if (!file.exists || !file.size) throw Error();
          return { uri: file.uri, remove: () => remove(file) };
        } catch (error) {
          remove(file);
          throw error;
        } finally {
          if (original) remove(original);
        }
      }),
    isAvailableAsync,
    async (uri) => {
      if (!pdf && Platform.OS === 'android') {
        await waitForCsvTap(started);
        if (AppState.currentState !== 'active')
          throw new TransferError('Exportação interrompida. Tente novamente.');
      }
      await shareAsync(
        uri,
        pdf
          ? { mimeType: 'application/pdf', UTI: 'com.adobe.pdf' }
          : { mimeType: 'text/csv', UTI: 'public.comma-separated-values-text' },
      );
    },
  );
  return 'Arquivo gerado. Compartilhamento encerrado.';
}
