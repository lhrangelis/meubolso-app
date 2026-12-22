import 'react-native-url-polyfill/auto';
import { createClient } from '@supabase/supabase-js';
import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import * as Local from 'expo-local-authentication';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL?.trim();
const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();
// A inicialização do SDK pode consumir o fragmento antes da montagem da tela.
export const recoveryLink =
  Platform.OS === 'web' &&
  typeof window !== 'undefined' &&
  window.location.origin === 'http://localhost:3000' &&
  new URLSearchParams(window.location.hash.slice(1)).get('type') === 'recovery';
export const client =
  url &&
  /^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/.test(url) &&
  key?.startsWith('sb_publishable_')
    ? createClient(url, key, {
        auth: {
          persistSession: false,
          detectSessionInUrl:
            Platform.OS === 'web' &&
            typeof window !== 'undefined' &&
            window.location.origin === 'http://localhost:3000',
          autoRefreshToken: true,
        },
      })
    : null;
const tokenKey =
  'financas.' + (url?.split('/')[2]?.split('.')[0] ?? 'local') + '.refresh';
export const mobile = Platform.OS !== 'web';
// Android 9 e 10 não aceitam BIOMETRIC_STRONG combinado com DEVICE_CREDENTIAL.
const legacyAndroid =
  Platform.OS === 'android' && Number(Platform.Version) < 30;
export const enrolled = async () => {
  if (!mobile) return false;
  if (legacyAndroid)
    return (
      (await Local.getEnrolledLevelAsync()) ===
      Local.SecurityLevel.BIOMETRIC_STRONG
    );
  return (await Local.hasHardwareAsync()) && (await Local.isEnrolledAsync());
};
export const unlock = async () =>
  mobile &&
  (
    await Local.authenticateAsync({
      promptMessage: 'Abrir MeuBolso',
      cancelLabel: 'Cancelar',
      fallbackLabel: 'Usar código do aparelho',
      biometricsSecurityLevel: 'strong',
      disableDeviceFallback: legacyAndroid,
    })
  ).success;
export async function remember(token: string | null) {
  if (!mobile) return;
  if (token)
    await SecureStore.setItemAsync(tokenKey, token, {
      keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
    });
  else await SecureStore.deleteItemAsync(tokenKey);
}
export async function restore() {
  if (!client || !mobile || !(await enrolled())) return null;
  const refresh_token = await SecureStore.getItemAsync(tokenKey);
  if (!refresh_token) return null;
  if (!(await unlock())) throw Error('locked');
  const { data, error } = await client.auth.refreshSession({ refresh_token });
  if (error || !data.session) throw Error('expired');
  await remember(data.session.refresh_token);
  return data.session;
}
