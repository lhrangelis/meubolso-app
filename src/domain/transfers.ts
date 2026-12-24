const messages = {
  pick: 'Não foi possível selecionar o arquivo. Tente novamente.',
  read: 'Não foi possível acessar o arquivo selecionado. Escolha outro ou tente novamente.',
  format:
    'Arquivo inválido. Use de 1 a 500 lançamentos, com data, descrição de até 60 caracteres e valor diferente de zero.',
  save: 'Não foi possível importar. Confira o extrato antes de tentar novamente.',
  csv: 'Não foi possível gerar o CSV. Tente novamente.',
  pdf: 'Não foi possível gerar o relatório. Tente novamente.',
  share: 'O arquivo foi gerado, mas não foi possível compartilhá-lo.',
  unavailable:
    'Compartilhamento indisponível. Verifique se há um aplicativo compatível.',
  offline: 'Falha de conexão. Verifique sua internet e tente novamente.',
};

export class TransferError extends Error {}

export async function step<T>(
  stage: keyof typeof messages,
  run: () => T | Promise<T>,
) {
  try {
    return await run();
  } catch (error) {
    if (error instanceof TransferError) throw error;
    const reason = error instanceof Error ? error.message : '';
    const kind = /network request failed|failed to fetch|offline/i.test(reason)
      ? 'offline'
      : stage === 'share' && /no activity|ActivityNotFound|no app/i.test(reason)
        ? 'unavailable'
        : stage;
    if (typeof __DEV__ !== 'undefined' && __DEV__)
      console.warn(
        '[arquivos]',
        stage,
        kind,
        /permission|not allowed/i.test(reason) ? 'acesso negado' : 'falha',
      );
    throw new TransferError(messages[kind]);
  }
}

// The Android chooser may return before the receiving app reads the stream.
export const retention = 60 * 60 * 1000;

// Keep the first gesture inside the app until a second tap can no longer
// dismiss the Android chooser. The caller holds the transfer lock throughout.
export async function waitForCsvTap(started: number) {
  const remaining = 550 - (Date.now() - started);
  if (remaining > 0)
    await new Promise<void>((resolve) => setTimeout(resolve, remaining));
}

export async function shareFile(
  prepare: () => Promise<{ uri: string; remove: () => void }>,
  available: () => Promise<boolean>,
  send: (uri: string) => Promise<void>,
) {
  if (!(await step('share', available)))
    throw new TransferError(messages.unavailable);
  const file = await prepare();
  try {
    await step('share', () => send(file.uri));
  } catch (error) {
    file.remove();
    throw error;
  }
  setTimeout(file.remove, retention);
}

// Keep the preview in place with controls disabled through a rapid second tap.
export async function finishImport(save: () => Promise<boolean>) {
  if (!(await save())) throw new TransferError(messages.save);
  await new Promise<void>((resolve) => setTimeout(resolve, 550));
}

let active = false;
const listeners = new Set<() => void>();
export const processing = () => active;
export function observeTransfers(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
export async function exclusive(run: () => Promise<void>) {
  if (active) return;
  active = true;
  try {
    listeners.forEach((notify) => notify());
    await run();
  } finally {
    active = false;
    listeners.forEach((notify) => notify());
  }
}
