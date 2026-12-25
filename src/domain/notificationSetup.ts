export type ExitReason = 'signOut' | 'inactivity';

// Android may emit the notification tap in the same frame as background.
// Leave the native response intact if the session locks or unmounts.
export function whenActive(isActive: () => boolean, open: () => void) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  function cancel() {
    clearTimeout(timer);
  }
  function change(state: string | null | undefined) {
    cancel();
    if (state === 'active')
      timer = setTimeout(() => {
        if (isActive()) open();
      }, 350);
  }
  return { cancel, change };
}

// Expo Go 58.0.7 crashes in LauncherActivity before JS handles the tap.
export function needsAlertPreview(
  android: boolean, expoGo: boolean, version: string | null, api: number,
) {
  return android && expoGo && (version === '58.0.7' || (!version && api === 28));
}

export function preserveLocalAlerts(reason: ExitReason, remote: boolean) {
  return reason === 'inactivity' && !remote;
}

export function belongsToOtherAccount(
  data: Record<string, unknown> | undefined,
  owner: string,
) {
  return (
    typeof data?.owner === 'string' &&
    data.owner !== owner &&
    ['bill', 'due', 'close', 'week', 'bank'].includes(String(data.kind))
  );
}

// Expo Go owns the Android channels. Its SDK 58 channel manager can reject
// both set and get on Android 9. Omit channelId to use Expo's fallback.
export function financeChannel(android: boolean, api: number, expoGo: boolean) {
  return android && api >= 26 && !expoGo ? 'finance' : undefined;
}

const failures = {
  channel:
    'Não foi possível configurar o canal de alertas do Android. Confira as configurações de notificações.',
  permission:
    'Permita as notificações do aplicativo nas configurações do aparelho.',
  remote:
    'Não foi possível atualizar os alertas remotos. Confira a conexão e a configuração do serviço.',
  schedule:
    'Não foi possível atualizar a agenda do aparelho. Tente salvar os alertas novamente.',
  preferences: 'Não foi possível acessar ou salvar as preferências de alertas.',
};

export class AlertSetupError extends Error {}
export async function alertStep<T>(
  stage: keyof typeof failures,
  task: () => Promise<T>,
) {
  try {
    return await task();
  } catch {
    if (typeof __DEV__ !== 'undefined' && __DEV__)
      console.warn('[alertas]', stage);
    throw new AlertSetupError(failures[stage]);
  }
}
